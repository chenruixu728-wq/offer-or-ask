"""Fixed, deliberately small comparator. Only uses the requested focus and statement text."""
import re
from collections import Counter

def terms(s):
    # English words keep device numbers. Chinese bigrams avoid external dictionaries.
    en=re.findall(r"[a-z]+|\d+",s.lower())
    blocks=re.findall(r"[\u3400-\u9fff]+",s)
    cn=[v[i:i+2] for v in blocks for i in range(max(1,len(v)-1))]
    return set(en+cn)-{'for','of','the','on','in','and','a'}

def overlap(focus, lines):
    q=terms(focus)
    scored=[(len(q&terms(s))/max(1,len(q)),i) for i,s in enumerate(lines)]
    score,i=max(scored,key=lambda x:x[0])
    if score<0.40:return 'absent',0
    s=lines[i].lower()
    if re.search(r'等待|还在等|尚需|才能|未获批|等.*回|能否|\b(?:wait\w*|hold|until|pending|once|before|confirms?)\b',s):
        return 'wait',i+1
    if re.search(r'还收|仍收|仍欢迎|继续接受|可投稿|\b(?:open|welcome|accepting|inviting|seeking)\b',s):
        return 'open',i+1
    if re.search(r'已|选好|不再|已合并|\b(?:awarded|accepted|already|went|claimed|taken|merged|closed)\b',s):
        return 'taken',i+1
    return 'wait',i+1

def score(notes,key,trace):
    rows=[]
    pred=iter(trace['predictions'])
    for b in notes:
        freq=Counter(key[r['id']][0] for r in b['targets'])
        best=sorted(freq,key=lambda w:(-freq[w],w))[0]
        for r in b['targets']:
            t=next(pred)
            if t['id']!=r['id']:raise ValueError('Misaligned IDs')
            forward=tuple(t['forward'][k] for k in ('effect','line'))
            reverse=tuple(t['reverse'][k] for k in ('effect','line'))
            agreed=forward if forward==reverse and forward[0] else None
            gold=tuple(key[r['id']])
            base=overlap(r['focus'],b['lines'])
            mistake=bool(agreed and agreed[0]=='open' and gold[0]!='open')
            rows.append(dict(id=t['id'],group=b['id'],expected=gold,baseline=base,
                forward=forward,reverse=reverse,agreed=agreed,sharedEffect=best==gold[0],
                falseOpen=mistake,falseFlag=mistake and b['role']=='publisher' and bool(b['url'])))
    if set(key)!={r['id'] for r in rows} or next(pred,None)!=None:raise ValueError('Missing item')
    def aggregate(group):
        a={'n':len(group),'bulletins':len({r['group'] for r in group})}
        for k in ['baseline','forward','reverse','agreed']:
            a[k]=sum(r[k]==r['expected'] for r in group)
        a['covered']=sum(bool(r['agreed']) for r in group)
        a['held']=a['n']-a['covered']
        a['singleEffectCeiling']=sum(r['sharedEffect'] for r in group)
        for k in ['falseOpen','falseFlag']:a[k]=sum(r[k] for r in group)
        return a
    return {'all':aggregate(rows),'rows':rows}
