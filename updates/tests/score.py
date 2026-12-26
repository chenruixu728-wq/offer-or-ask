from pathlib import Path
import sys,json
from compare import score

ROOT=Path(__file__).resolve().parents[1]
def read(p):
    return json.loads(p.read_text(encoding='utf8'))

def evaluate(notes,key,trace):
    result=score(notes,key,trace)
    for kind,keep in [('public',True),('controls',False)]:
        subset=[b for b in notes if bool(b['url'])==keep]
        if not subset:continue
        ids={t['id'] for b in subset for t in b['targets']}
        outputs=[v for v in trace['predictions'] if v['id'] in ids]
        result[kind]=score(subset,{k:v for k,v in key.items() if k in ids},{'predictions':outputs})['all']
    result['elapsedMs']=trace['elapsedMs']
    result['method']=trace['method']
    return result

if __name__=='__main__':
    a=sys.argv[1:]
    if not a:
        raise SystemExit('python updates/tests/score.py RUN_DIR [answer_key.json]')
    directory=Path(a[0])
    records=read(directory/'bulletins.json')
    key=read(Path(a[1]) if len(a)>1 else ROOT/'tests/key.json')
    t=read(directory/'trace.json')
    result=evaluate(records,key,t)
    print({k:v for k,v in result.items() if k!='rows'})
    for r in result['rows']:
        if r['expected']!=r['agreed']:print(r['id'],r['expected'],r['forward'],r['reverse'])
    (directory/'score.json').write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf8',newline='\n')
