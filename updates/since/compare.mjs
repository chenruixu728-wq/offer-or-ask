import { isDeepStrictEqual as equal } from 'node:util';
import { digest, tasks } from '../input.mjs';
import { makeDesk } from '../review/desk.mjs';
import { resume } from '../field/export.mjs';
import { partition } from './plan.mjs';

function need(test, why) {
  if (!test) throw Error(why);
}
const keyed = xs=>new Map(xs.map(x=>[x.id,x]));
export const identify = packet=>{
  const {sourceSha256,traceSha256,receiptSha256,recipeSha256,started,startupMs,elapsedMs}=packet;
  return {sourceSha256,traceSha256,receiptSha256,recipeSha256,started,startupMs,elapsedMs,
    targets:packet.rows.length,calls:packet.rows.length*2};
};
function verified(run) {
  tasks(run.notes);
  for (const name of ['sourceSha256','traceSha256','receiptSha256','recipeSha256']) {
    need(typeof run[name]==='string' && /^[a-f0-9]{64}$/.test(run[name]),'Missing delivery digest.');
  }
  return makeDesk(run);
}
// Reject competing role labels for a single post before inference. A label
// can change between snapshots and will then invalidate the previous result.
export function checkedPlan(before, after) {
  const plan=partition(before,after);
  for (const notes of [before,after]) {
    const roles=new Map();
    for (const n of notes) {
      need(!n.at.startsWith('0000-'),'Use a UTC date from year 0001 onward.');
      if (!n.url) continue;
      need(!roles.has(n.url) || roles.get(n.url)===n.role,
        'Conflicting speaker labels for the same link in one snapshot.');
      roles.set(n.url,n.role);
    }
  }
  return plan;
}

// A watch list may draw from several real deliveries. Only the individual
// source runs have receipts. Rebuild all sibling checks on the current rows.
export function assemble(earlier, later, delta, previous) {
  const a=makeDesk(earlier);
  const plan=checkedPlan(a.notes,later);
  const old=keyed(earlier.rows);
  if (plan.delta.length) {
    need(delta && equal(delta.notes,plan.delta),'Changed delivery does not match the planned subset.');
    verified(delta);
    need(delta.recipeSha256===earlier.recipeSha256,'Use the same local recipe for both runs.');
  } else {
    need(!delta,'No changed delivery expected.');
  }
  const fresh=keyed(delta?.rows || []);
  const present=plan.rows.filter(r=>r.origin);
  // Preserve the original delivery for each row. Recheck sibling flags on the whole current message.
  const raw=present.map(r=>(r.origin==='earlier'?old:fresh).get(r.id));
  const b=makeDesk({notes:later,rows:raw});
  const previousData=keyed(a.data), now=keyed(b.data);
  const rows=plan.rows.map(entry=>{
    const before=previousData.get(entry.id)??null, after=now.get(entry.id)??null;
    const prior=previous.get(entry.id)??null;
    return {...entry,before,after,prior,carried:entry.kind==='same' ? prior : null};
  });
  return {raw,rows,reasons:b.reasons};
}

export function comparisonId(earlier,delta,later) {
  return digest(JSON.stringify(['since-v1',earlier.traceSha256,delta?.traceSha256??null,later]));
}

export function combine(earlier, later, delta, priorFile) {
  const a=verified(earlier);
  const previous=priorFile===undefined ? new Map() : resume(a,priorFile);
  const {rows,reasons}=assemble(earlier,later,delta,previous);
  const origins={earlier:identify(earlier),delta:delta?identify(delta):null};
  const signature=comparisonId(a,delta,later);
  return {version:'since-v1',signature,origins,reasons,earlier:a.notes,later,rows};
}

const pairs = r=>[r.effect,r.line,r.route,r.state,r.flags,...r.readings.map(p=>p.slice(0,4))];

export function score(entries,key) {
  const ids = entries.map(r=>r.id);
  need(Object.keys(key).length===ids.length && ids.every(id=>Object.hasOwn(key,id)),'Incomplete reference.');
  const result={exact:[],held:[],wrong:[]};
  for (const r of entries) {
    const [effect,line]=key[r.id];
    const bucket=!r.effect?'held':r.effect===effect && r.line===line?'exact':'wrong';
    result[bucket].push(r.id);
  }
  return result;
}

export function compareFull(report, complete, reference) {
  const {rows,later,origins}=report;
  const all=verified(complete);
  need(equal(all.notes,later),'Full refresh covers a different watch list.');
  need(complete.recipeSha256===(report.watch?.recipeSha256??origins.earlier.recipeSha256),'Different refresh recipe.');
  const current=rows.filter(r=>r.after);
  const earlier=rows.filter(r=>r.before).map(r=>r.before);
  const fresh=current.filter(r=>r.origin==='delta').map(r=>r.after);
  const changedKey=Object.fromEntries(fresh.map(r=>[r.id,reference.later[r.id]]));
  const differences=[];
  for (const [i,r] of current.entries()) {
    const other=all.data[i];
    need(other.id===r.id,'Unexpected refresh order.');
    if (!equal(pairs(r.after),pairs(other))) differences.push({id:r.id,origin:r.origin,refresh:other});
  }
  const carried=rows.filter(r=>r.carried).map(r=>r.id);
  const retired=rows.filter(r=>r.prior && !r.carried).map(r=>r.id);
  return {complete:identify(complete),differences,carried,retired,
    earlier:score(earlier,reference.earlier), incremental:score(current.map(r=>r.after),reference.later),
    changed:score(fresh,changedKey), refreshed:score(all.data,reference.later)};
}
