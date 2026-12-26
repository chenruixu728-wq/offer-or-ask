"""Verify the delivered files without Node, network, a GPU, or a model download."""
from pathlib import Path
import argparse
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

def verify_delivery(bundle):
    # Published files live in three different subdirectories. Private and
    # replayed runs carry the exact notes, trace and template beside the CSV.
    bundle=Path(bundle)
    sample=bundle.resolve()==(ROOT/"demo").resolve()
    receipt=load(bundle/"receipt.json")
    original={"notes.json":ROOT/"sample/notes.json","trace.json":ROOT/"evidence/native.json",
              "page.html":ROOT/"ui/page.html"}
    inputs=original if sample else {name:bundle/name for name in original}
    outputs={name:bundle/name for name in ("review.html","queue.csv","audit.json")}
    executor={"review.py":ROOT/"skill/review.py","operations.json":ROOT/"skill/operations.json"}
    external={"execute.py","tabular.py"}  # Checked by the Harness host when delivering.
    checked=[]
    proof=receipt["receipt"]
    check(proof["operation"]=="review" and proof["version"]==1, "Expected a review receipt")
    for group,paths in (("inputs",inputs),("outputs",outputs),("executor",executor)):
        members=proof[group]
        wanted=set(paths)|(external if group=="executor" else set())
        check(len(members)==len(wanted) and {x["path"] for x in members}==wanted,
              "Wrong members in "+group)
        for rec in members:
            name=rec["path"]
            if name in external:
                continue
            check(rec["sha256"]==digest(paths[name]),"Changed file: "+name)
            checked.append(name)
    check(digest(inputs["page.html"])==digest(original["page.html"]),"Unexpected template")
    rows=load(inputs["notes.json"])
    trace=load(inputs["trace.json"])
    fixed=load(ROOT/"evidence/native.json")
    check(trace["harness"]==fixed["harness"] and trace["weights"]==fixed["weights"],
          "Unexpected Harness or weights")
    check(len({r["id"] for r in rows})==len(rows),"Duplicate note ID")
    generated=combine(rows,trace)
    ledger=load(bundle/"audit.json")
    check(receipt["rowCount"]==len(rows)==len(generated)==ledger["row_count"],"Count differs")
    routes=dict(Counter(r["route"] for r in generated))
    check(ledger["routes"]==receipt["routes"]==routes,"Route counts differ")
    check(generated==ledger["rows"],"Policy replay differs from the saved ledger")
    for key in ("weights","harness","platform","device","elapsedMs","startupMs","started"):
        check(trace[key]==ledger[key],"Trace metadata differs: "+key)
    page=(bundle/"review.html").read_text(encoding="utf8")
    payloads=re.findall(r'<script id="payload" type="application/json">([\s\S]*?)</script>',page)
    check(len(payloads)==1 and json.loads(payloads[0])==ledger,"The HTML board differs")
    with (bundle/'queue.csv').open(encoding='utf-8-sig',newline='') as f:
        all_rows=list(csv.reader(f,strict=True))
    check(all_rows==[COLUMNS]+[[safe_cell(item[k]) for k in COLUMNS] for item in generated],"The CSV differs")
    check(receipt["deliveryCheck"]=="queue.csv passed" and receipt["matchedRows"]==len(rows),"Delivery check missing")
    rejects=load(bundle/"rejections.json")
    check(rejects["outputsOnChangedInput"]==0 and "empty" in rejects["emptyExport"],"Missing rejection evidence")
    check(not any(item["route"]=="paid" for item in generated),"Invalid route")
    return {"checked":checked,"count":len(rows),"routes":routes,
            "inspect":[r["id"] for r in generated if r["route"]=="inspect"]}


def reference_scores():
    rows=load(ROOT/"sample/notes.json")
    dev=load(ROOT/"tests/expected.json")
    extra=load(ROOT/"tests/extra-expected.json")
    original={f.stem:scores(rows,dev,load(f)) for f in sorted((ROOT/"evidence").glob('*.json')) if f.stem!='extra'}
    later=scores(load(ROOT/'tests/extra-notes.json'),extra,load(ROOT/'evidence/extra.json'))
    return {"development":original,"extra":later}


def verify(bundle):
    delivery=verify_delivery(bundle)
    if Path(bundle).resolve()!=(ROOT/"demo").resolve():
        return delivery
    return {**reference_scores(),"checked":delivery["checked"]}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("bundle",nargs="?",type=Path,default=ROOT/"demo",
                     help="First-desk folder from replay.mjs or render.mjs --test")
    cli.add_argument("--report",action="store_true",help="Rebuild the published sample scores")
    args=cli.parse_args()
    example=args.bundle.resolve()==(ROOT/"demo").resolve()
    if args.report and not example:
        cli.error("--report is only available for the published example")
    try:
        evidence=verify_delivery(args.bundle)
    except (AssertionError,ValueError,KeyError,TypeError,OSError,csv.Error) as exc:
        cli.exit(1,"Could not verify delivery: "+str(exc)+"\n")
    print(len(evidence["checked"]),"files verified.",evidence["count"],"rows agree across the CSV, HTML, ledger and source notes.")
    print("Check terms (IDs only):",", ".join(evidence["inspect"]) or "none")
    if not example:
        return
    result={**reference_scores(),"checked":evidence["checked"]}
    for name,s in result['development'].items():
        print(name.ljust(12),str(s['R']['correct'])+'/12 field notes  ',str(s['T']['correct'])+'/20 controls')
    print('Extra       ',str(result['extra']['H']['correct'])+'/15')
    if args.report:
        (ROOT/"tests/results.json").write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8",newline="\n")


if __name__=="__main__":
    main()
