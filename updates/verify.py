"""Verify a delivery without fetching Spark, the Harness, or any other package."""
from pathlib import Path
import csv
import json
import re
import sys
from hashlib import sha256

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE/'skill'))
from bulletin import COLUMNS,cells,make_audit,need

def check(path):
    return sha256(path.read_bytes()).hexdigest()

def load(path):
    return json.loads(path.read_text(encoding='utf8'))

def verify(directory,content_only=False):
    root=Path(directory)
    notes=root/'bulletins.json'
    trace=load(root/'trace.json')
    need(trace['sourceSha256']==check(notes),'Source digest differs')
    need(trace['harness']=='241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6','Wrong Harness')
    need(trace['weights']['sha256']=='7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7','Wrong model')
    expected=make_audit(load(notes),trace)
    actual=load(root/'audit.json')
    need(actual==expected,'Ledger differs')
    html=(root/'updates.html').read_text(encoding='utf8')
    blocks=re.findall(r'<script id="data" type="application/json">([\s\S]*?)</script>',html)
    need(len(blocks)==1 and json.loads(blocks[0])==actual,'HTML differs')
    seen={}
    for b in load(notes):
        for item in b['targets']:
            seen[item['id']]=b
    with (root/'queue.csv').open(newline='',encoding='utf-8-sig') as f:
        rows=list(csv.reader(f))
    need(rows==[list(COLUMNS)]+[cells(r) for r in actual['rows']],'CSV differs')
    for r in actual['rows']:
        b=seen[r['id']]
        if r['line']:
            need(r['source_sentence']==b['lines'][r['line']-1],'Quoted text differs')
        else:
            need(not r['source_sentence'],'Unsupported excerpt')
        if r['next_check']=='recheck':
            need(b['role']=='publisher' and b['url'] and r['effect']=='open' and r['line'],
                'Ineligible reopening')
    if not content_only:
        proof=load(root/'receipt.json')
        receipt=proof['receipt']
        need(proof['count']==len(seen)==len(actual['rows']),'Count differs')
        need(proof['routes']==actual['routes'],'Route counts differ')
        local={'operations.json':HERE/'skill/operations.json','bulletin.py':HERE/'skill/bulletin.py',
               'page.html':HERE/'page.html'}
        for f in ['bulletins.json','trace.json','updates.html','audit.json','queue.csv']:
            local[f]=root/f
        checked=[]
        for a in receipt['inputs']+receipt['outputs']+receipt['executor']:
            if a['path'] in local:
                need(a['sha256']==check(local[a['path']]),'Receipt mismatch for '+a['path'])
                checked.append(a['path'])
        need(sorted(checked)==sorted(local),'Incomplete receipt')
        need(proof['deliveryCheck']=='queue.csv passed','Missing delivery check')
        controls=load(root/'controls.json')
        need(controls['outputsOnChangedInput']==0 and controls['damagedCSV']['independentFields']=='rejected',
            'Negative controls missing')
        print(f"{len(seen)} rows, both passes, every source sentence, all CSV fields and {len(local)} file digests verified.")
    return actual

if __name__=='__main__':
    verify(Path(sys.argv[1]) if len(sys.argv)>1 else HERE/'demo','--content-only' in sys.argv)
