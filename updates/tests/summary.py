"""Report agreement, errors and publication controls without running the model."""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from score import read,evaluate
from hashlib import sha256
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skill'))
from bulletin import make_audit,need

HERE=Path(__file__).resolve().parents[1]

def summarize(inputs,key,runs):
    notes=read(inputs)
    keys=read(key)
    out={}
    for q in runs:
        trace=read(q)
        name=trace['method']
        need(name not in out,'Duplicate method')
        need(trace['sourceSha256']==sha256(inputs.read_bytes()).hexdigest(),'Mismatched input')
        need(trace['harness']=='241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6','Unexpected Harness')
        need(trace['weights']['sha256']=='7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7','Unexpected weights')
        make_audit(notes,trace)  # also reconstruct both prompts, validate their digests and remap every index
        result=evaluate(notes,keys,trace)
        missing=sum(pair[side]['answer'] is None for pair in trace['predictions'] for side in ('forward','reverse'))
        result['missingResponses']=missing
        result['maxTokens']=trace['options']['max_tokens']
        result['reasoningEffort']=trace['options']['reasoning_effort']
        out[name]=result
    return out

def name(log):
    def ranking(k):
        v=log[k];a=v['all']
        return (-a['agreed'],a['falseFlag'],v['elapsedMs'])
    return min(log,key=ranking)

def make():
    trials=sorted((HERE/'evidence').glob('development-*.json'))
    dev=summarize(HERE/'sample.json',HERE/'tests/key.json',trials)
    selected=name(dev)
    fresh=summarize(HERE/'tests/fresh.json',HERE/'tests/fresh-key.json',[HERE/'evidence/fresh.json'])
    if list(fresh)!=[selected]:raise ValueError('Different held-out configuration')
    results=dict(choices=dev,selected=selected,fresh=fresh[selected])
    new=read(HERE/'evidence/fresh.json')
    original=read(HERE/f'evidence/development-{selected}.json')
    for k in ['prompt','options','settings','weights','backend','device','harness','method']:
        need(original[k]==new[k],'Changed inference conditions')
    return json.loads(json.dumps(results))

if __name__=='__main__':
    r=make()
    if '--write' in sys.argv:
        (HERE/'tests/results.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
    if read(HERE/'tests/results.json')!=r:raise SystemExit('Saved results differ')
    print('Recomputed each configuration. Selected:',r['selected'])
    for part,group in list(r['choices'].items())+[('fresh',r['fresh'])]:
        a=group['all']
        print(part, a['agreed'],'/',a['n'],'exact pairs;',a['covered'],'covered;',a['falseFlag'],'erroneous flags')
