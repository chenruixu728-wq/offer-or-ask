import { schedule, priority, labels, limit } from './priority.mjs';

export const exact = (a,b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];
export const assigned = r => r.effect ? [r.effect, r.line] : null;
export const quality = (r, key) => !r.effect ? 'held' : exact(assigned(r), key[r.id]) ? 'exact' : 'wrong';

// Keep both orders, all routes and the normalized pair unchanged when a person edits a row.
export function orders(desk) {
  const notes = new Map(desk.notes.map(n => [n.id, n]));
  const data = desk.data.map(r => ({...r, tier:priority(r,notes.get(r.group))}));
  const risky = data.filter(r => r.tier === 2 || (r.effect === 'open' &&
    (!notes.get(r.group).url || notes.get(r.group).role !== 'publisher'))).map(r => r.id);
  return {...desk, data, labels, limit, risky,
    priority:schedule(desk), newest:schedule(desk,true)};
}

export function observed(queue, key, baseline) {
  for (const table of [key,baseline]) {
    if (Object.keys(table).length !== queue.data.length) throw Error('Different row count');
    for (const note of queue.notes) for (const t of note.targets) {
      if (!Object.hasOwn(table,t.id)) throw Error('No row for '+t.id);
      const pair=table[t.id];
      if (!Array.isArray(pair) || pair.length!==2 || !['absent','wait','open','taken'].includes(pair[0]) ||
          !Number.isInteger(pair[1]) || pair[1]<0 || pair[1]>note.lines.length ||
          (pair[0]==='absent')!==(pair[1]===0)) throw Error('Bad pair for '+t.id);
    }
  }
  const groups = new Map(queue.notes.map(n=>[n.id,n]));
  const rows = queue.data.map(r => {
    const note=groups.get(r.group);
    const [a,b]=r.readings.map(x=>x[1]?[x[1],x[2]]:null);
    const pair=assigned(r);
    if (Boolean(pair)!==exact(a,b) || (pair && !exact(a,pair))) throw Error('Unexpected pair for '+r.id);
    const gold=key[r.id], falseOpen=r.effect==='open' && gold[0]!=='open';
    return {id:r.id, group:r.group, expected:gold, baseline:baseline[r.id], first:a, reversed:b,
      pair, outcome:quality(r,key), invalid:Number(!a)+Number(!b), falseOpen,
      publisherFalseOpen:Boolean(falseOpen && note.role==='publisher' && note.url)};
  });
  const sum=sample=>{
    const n=f=>sample.filter(f).length;
    const metric=name=>n(r=>exact(r[name],r.expected));
    return {n:sample.length, baseline:metric('baseline'), forward:metric('first'), reverse:metric('reversed'),
      agreedExact:metric('pair'), wrong:n(r=>r.outcome==='wrong'), held:n(r=>!r.pair),
      disagreement:n(r=>!r.pair && !r.invalid), incomplete:n(r=>r.invalid),
      invalidReplies:sample.reduce((a,r)=>a+r.invalid,0),
      falseOpen:n(r=>r.falseOpen), publisherFalseOpen:n(r=>r.publisherFalseOpen)};
  };
  const tests={all:sum(rows),mentioned:sum(rows.filter(r=>r.expected[0]!=='absent')),
    missing:sum(rows.filter(r=>r.expected[0]==='absent'))};
  const budgets=Object.create(null);
  const byId=new Map(rows.map(r=>[r.id,r]));
  for (const name of ['priority','newest']) {
    const list=queue[name];
    budgets[name]=list.map((_,i)=>{
      const chosen=list.slice(0,i+1);
      const seen=chosen.flatMap(t=>t.ids.map(id=>byId.get(id)));
      const counts=sum(seen);
      return {links:i+1, items:seen.length, exact:counts.agreedExact, held:counts.held, wrong:counts.wrong,
        needsReview:counts.held+counts.wrong,
        affectedLinks:chosen.filter(t=>t.ids.some(id=>byId.get(id).outcome!=='exact')).length};
    });
  }
  return {tests, budgets, rows};
}
