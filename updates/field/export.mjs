import {cell} from '../review/desk.mjs';

export function saveProgress(run, choices) {
  return {
    version:'local-source-review-v1', sourceSha256:run.sourceSha256,
    traceSha256:run.traceSha256, decisions:[...choices].map(([id, pair])=>[id,pair[0],pair[1]])
  };
}

export function resume(run, saved) {
  if (saved?.version!=='local-source-review-v1' || saved.sourceSha256!==run.sourceSha256 ||
      saved.traceSha256!==run.traceSha256) throw Error('This file belongs to a different run.');
  const lengths=new Map(run.notes.flatMap(n=>n.targets.map(t=>[t.id,n.lines.length])));
  if (!Array.isArray(saved.decisions) || saved.decisions.length>lengths.size) throw Error('Unexpected decision list.');
  const decisions=new Map();
  for (const p of saved.decisions) {
    if (!Array.isArray(p) || p.length!==3) throw Error('Expected an item, status and line.');
    const [id,effect,line]=p;
    if (!lengths.has(id) || decisions.has(id) ||
        !['open','wait','taken','absent'].includes(effect) ||
        !Number.isInteger(line) || line<0 || line>lengths.get(id) || (line===0)!==(effect==='absent')) {
      throw Error('Unexpected item, status or line.');
    }
    decisions.set(id,[effect,line]);
  }
  return decisions;
}

// The preview is navigational. Export the complete run, including the tail.
export function table(run, decisions=new Map(), mode='priority', budget=run.limit) {
  if (!['priority','newest'].includes(mode) || !Number.isInteger(budget) || budget<1) {
    throw Error('Invalid ordering or review budget.');
  }
  const picks=resume(run,saveProgress(run,decisions));
  const rows=new Map(run.data.map(r=>[r.id,r]));
  const notes=new Map(run.notes.map(n=>[n.id,n]));
  const out=[['order','source_rank','in_budget','review_reason','item','focus','speaker','as_of_utc','source',
    'first_status','first_line','reverse_status','reverse_line','pair_status','pair_line','pair_statement',
    'route','human_status','human_line','human_statement','trace_sha256']];
  for (const [i,entry] of run[mode].entries()) for (const id of entry.ids) {
    const r=rows.get(id), n=notes.get(r.group), [a,z]=r.readings, decision=picks.get(id);
    out.push([mode,i+1,i<budget?'yes':'no',run.labels[entry.tier],id,r.focus,n.role,n.at,n.url,
      a[1],a[2],z[1],z[2],r.effect,r.line,n.lines[r.line-1],r.route,
      decision?.[0],decision?.[1],decision?n.lines[decision[1]-1]:'',run.traceSha256]);
  }
  return '\uFEFF'+out.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
