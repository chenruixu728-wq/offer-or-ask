"""Reconstruct the two sample decisions from the prior run and check the built-in example."""
import json
import re
import sys
from pathlib import Path
from hashlib import sha256
HERE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(HERE/'skill'))
from bulletin import make_audit,need

def read(relative):
    return json.loads((HERE/relative).read_text(encoding='utf8'))

old=read('history/earlier.json')
trace=read('history/trace.json')
need(sha256((HERE/'history/earlier.json').read_bytes()).hexdigest()==trace['sourceSha256'],'Changed input')
new=read('demo/audit.json')
then={r['id']:r for r in make_audit(old,trace)['rows']}
now={r['id']:r for r in new['rows']}
need(set(then)=={'U01','U05'},'Unexpected historical IDs')
need(then['U01']['review_key']==now['U01']['review_key'],'Immutable item no longer carries')
need(then['U05']['review_key']!=now['U05']['review_key'],'A different source must invalidate a choice')
need(then['U05']['effect']=='wait' and now['U05']['effect']=='taken','Unexpected historical result')
sample=read('history/choices.json')
need(sample=={'format':'offer-or-ask/decisions/v1','records':[
    dict(id=i,review_key=then[i]['review_key'],action=a) for i,a in [('U01','skip'),('U05','wait')]
]},'Example choices no longer align')
html=(HERE/'demo/updates.html').read_text(encoding='utf8')
example=json.loads(re.search(r'<script id="example-data" type="application/json">(.*?)</script>',html).group(1))
need(example==dict(sourceSha256=new['meta']['sourceSha256'],laterKey=now['U05']['review_key'],
    source=then['U05']['source'],line=then['U05']['source_sentence'],sample=sample),'Outdated built-in example')
print('Prior note verified. U01 retains its choice. U05 now cites a different reply and must be read again.')
