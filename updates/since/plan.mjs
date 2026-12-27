// Plan from two snapshots only. No model output, reviewer choice or answer key is visible here.
import { tasks } from '../input.mjs';

const thread = url=>url.split('#', 1)[0];
const sameLines = (a,b)=>a.length===b.length && a.every((s,i)=>s===b[i]);
const changed = (a,b)=>['id','role','at','url'].filter(k=>a[k]!==b[k])
  .concat(sameLines(a.lines,b.lines)?[]:['lines']);

function state(before, after, fields) {
  if (!before) return 'added';
  if (!after) return 'removed';
  if (!fields.length) return 'same';
  if (fields.includes('id') || fields.includes('focus') ||
      thread(before.url)!==thread(after.url)) return 'replaced';
  if (after.at<before.at) return 'older';
  if (after.at>before.at && after.url.includes('#') && before.url!==after.url) {
    return after.role==='publisher' ? 'publisher' : 'participant';
  }
  return 'edited';
}

function expand(notes) {
  tasks(notes);
  return new Map(notes.flatMap(note=>note.targets.map(t=>[t.id,{note,target:t}])));
}

export function partition(earlier, later) {
  const old=expand(earlier), now=expand(later);
  const rows=[], delta=[];
  for (const note of later) {
    const targets=[];
    for (const target of note.targets) {
      const prior=old.get(target.id);
      const fields=prior ? changed(prior.note,note) : [];
      if (prior && prior.target.focus!==target.focus) fields.push('focus');
      const kind=state(prior?.note,note,fields);
      rows.push({id:target.id,kind,fields,origin:kind==='same'?'earlier':'delta'});
      if (kind!=='same') targets.push(target);
    }
    if (targets.length) delta.push({...note,targets});
  }
  for (const id of old.keys()) {
    if (!now.has(id)) rows.push({id,kind:'removed',fields:[],origin:null});
  }
  if (delta.length) tasks(delta);
  return {rows,delta};
}
