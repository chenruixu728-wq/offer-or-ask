"""Verify the delivered files without Node, network, a GPU, or a model download."""
from pathlib import Path
import csv
from collections import Counter
import hashlib
import json
from statistics import median
import sys
import re

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'skill'))
from review import AMOUNT, safe_cell, COLUMNS, combine

def load(path):
    return json.loads(path.read_text(encoding="utf-8"))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def check(test, message):
    if not test:
        raise AssertionError(message)

def scores(rows, expected, trace):
    check(list(expected) == [r['id'] for r in rows], "The scoring key is not aligned with the notes")
    pred = trace["predictions"]
    check(len(pred) == len(rows), "Rows were dropped")
    for item, guess in zip(rows,pred):
        check(guess["id"] == item["id"], "Incorrect IDs or order")
        check(guess["noteSha256"] == hashlib.sha256(item["note"].encode()).hexdigest(), "Input drift")
    results = {}
    for split in dict.fromkeys(r["id"][0] for r in rows):
        pairs = [(r,g) for r,g in zip(rows,pred) if r["id"].startswith(split)]
        wrong = {g["id"]: expected[g["id"]]["label"]+"→"+g["label"] for r,g in pairs if expected[g["id"]]["label"]!=g["label"]}
        results[split] = {"n":len(pairs),"correct":len(pairs)-len(wrong),"misses":wrong}
    truth = [expected[r["id"]]["label"] for r in rows]
    predicted = [g["label"] for g in pred]
    numeric = ["F" if AMOUNT.search(r["note"]) else "N" for r in rows]
    def fee_stats(labels):
        actual = truth.count("F")
        called = labels.count("F")
        good = sum(t==g=="F" for t,g in zip(truth,labels))
        return {"tp":good,"fp":called-good,"fn":actual-good,
                "precision":None if not called else round(good/called,4),"recall":round(good/actual,4) if actual else None}
    results["fee"]={"amountDetector":fee_stats(numeric),"local":fee_stats(predicted)}
    results["confusion"]={k:dict(Counter(g for g,t in zip(predicted,truth) if t==k)) for k in sorted(set(truth))}
    results["timeMs"]={"startup":trace["startupMs"],"first":pred[0]["ms"],
                       "medianAll":median(i["ms"] for i in pred),"elapsed":trace["elapsedMs"]}
    return results

def verify(bundle):
    receipt=load(bundle/"receipt.json")
    roots={"notes.json":ROOT/"sample/notes.json","trace.json":ROOT/"evidence/native.json",
           "page.html":ROOT/"ui/page.html","review.py":ROOT/"skill/review.py",
           "operations.json":ROOT/"skill/operations.json"}
    checked=[]
    for group in ("inputs","outputs","executor"):
        for rec in receipt["receipt"][group]:
            name=rec["path"]
            check(Path(name).name==name and name not in checked,"Unexpected file name")
            if name in ("execute.py","tabular.py"):
                continue  # Pinned in the external Harness. Verified on live/replay, not vendored.
            file=roots.get(name,bundle/name)
            check(rec["sha256"]==digest(file),"Changed file: "+name)
            checked.append(name)
    check(set(checked)==set(roots)|{"review.html","queue.csv","audit.json"},"Unexpected receipt members")
    rows=load(roots["notes.json"])
    trace=load(roots["trace.json"])
    generated=combine(rows,trace)
    ledger=load(bundle/"audit.json")
    check(receipt["rowCount"]==len(rows)==len(generated)==ledger["row_count"],"Count differs")
    check(generated==ledger["rows"],"Policy replay differs from the saved ledger")
    page=(bundle/"review.html").read_text(encoding="utf8")
    payload=re.search(r'<script id="payload" type="application/json">([\s\S]*?)</script>',page)
    check(payload and json.loads(payload.group(1))==ledger,"The HTML board differs")
    with (bundle/'queue.csv').open(encoding='utf-8-sig',newline='') as f:
        all_rows=list(csv.reader(f))
    check(all_rows==[COLUMNS]+[[safe_cell(item[k]) for k in COLUMNS] for item in generated],"The CSV differs")
    check(receipt["deliveryCheck"]=="queue.csv passed" and receipt["matchedRows"]==len(rows),"Delivery check missing")
    rejects=load(bundle/"rejections.json")
    check(rejects["outputsOnChangedInput"]==0 and "empty" in rejects["emptyExport"],"Missing rejection evidence")
    check(not any(item["route"]=="paid" for item in generated),"Invalid route")
    dev=load(ROOT/"tests/expected.json")
    extra=load(ROOT/"tests/extra-expected.json")
    original={f.stem:scores(rows,dev,load(f)) for f in sorted((ROOT/"evidence").glob('*.json')) if f.stem!='extra'}
    later=scores(load(ROOT/'tests/extra-notes.json'),extra,load(ROOT/'evidence/extra.json'))
    return {"development":original,"extra":later,"checked":checked}

if __name__=='__main__':
    result=verify(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/"demo")
    for name,s in result['development'].items():
        print(name.ljust(12),str(s['R']['correct'])+'/12 field notes  ',str(s['T']['correct'])+'/20 controls')
    print('Extra       ',str(result['extra']['H']['correct'])+'/15')
    print('Files        '+str(len(result["checked"]))+" verified. CSV, HTML, ledger and source notes agree.")
    if "--report" in sys.argv:
        (ROOT/"tests/results.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8",newline="\n")
