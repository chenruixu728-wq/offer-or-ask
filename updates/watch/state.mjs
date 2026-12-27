// Rebuild a watch list from original, independently verified Harness deliveries.
// A combined table has no native trace or receipt of its own.
import { digest } from '../input.mjs';
import { resume } from '../field/export.mjs';
import { assemble, checkedPlan, comparisonId, identify } from '../since/compare.mjs';
import { recover } from '../since/export.mjs';

function requireThat(value, message) {
  if (!value) throw Error(message);
}

function step(number, parent, notes, choices, run) {
  const launch=run ? identify(run) : null;
  const input=digest(JSON.stringify(notes));
  const decisions=choices ? digest(JSON.stringify(choices)) : null;
  const entry={format:'watch-v1',number,parent,input,decisions,launch};
  return {...entry,id:digest(JSON.stringify(entry))};
}

export function first(run) {
  checkedPlan(run.notes,run.notes);
  const record=step(1,null,run.notes,null,run);
  return {
    record, current:run, report:null, lastLaunch:run.started,
    readers:new Map(run.rows.map(r=>[r.id,1])),
    seen:new Map(run.rows.map(r=>[r.id,1])),
    history:[{number:1,targets:run.rows.length,reread:run.rows.length,missing:0}],
    origins:{1:record.launch}, decisions:new Map()
  };
}

export function previousChoices(state, file) {
  const decisions=new Map(state.decisions);
  if (file!==undefined) {
    // A person who used the original two-list viewer can bring that first
    // decision file only when the two exact source runs and list match.
    const migrated=state.record.number===2 && state.pairId && file?.signature===state.pairId;
    const target=migrated ? {...state.report,signature:state.pairId} : state.report;
    const additional=target ? recover(target,file) : resume(state.current,file);
    for (const [id,pair] of additional) decisions.set(id,{pair,at:state.record.number});
  }
  return decisions;
}

export function advance(state, notes, batch, choices) {
  const number=state.record.number+1;
  const prior=previousChoices(state,choices);
  const pairs=new Map([...prior].map(([id,item])=>[id,item.pair]));
  const {rows,raw,reasons}=assemble(state.current,notes,batch,pairs);
  if (batch) {
    requireThat(Date.parse(batch.started)>Date.parse(state.lastLaunch),
      'A new batch must start after the last recorded launch. Do not restore a stale delivery.');
  }
  const record=step(number,state.record.id,notes,choices,batch);
  const {recipeSha256}=state.current;
  const decisions=new Map(), seen=new Map(state.seen), readers=new Map();
  const runs={};
  for (const r of rows) {
    if (r.before) {
      const readAt=state.readers.get(r.id);
      requireThat(readAt && state.origins[readAt],'Missing original reading.');
      r.before.readAt=readAt;
      runs[readAt]=state.origins[readAt];
    }
    if (r.prior) r.decidedAt=prior.get(r.id).at;
    if (r.carried) decisions.set(r.id,prior.get(r.id));
    if (!r.after) continue;
    if (!r.before && seen.has(r.id)) r.returnedFrom=seen.get(r.id);
    const readAt=r.origin==='delta' ? number : r.before.readAt;
    r.after.readAt=readAt;
    readers.set(r.id,readAt);
    runs[readAt]=readAt===number ? record.launch : state.origins[readAt];
    seen.set(r.id,number);
  }
  const count={number,targets:raw.length,reread:batch?.rows.length??0,missing:rows.length-raw.length};
  const history=[...state.history,count];
  const report={
    version:'watch-v1',signature:record.id,
    watch:{number,parent:record.parent,history,recipeSha256},
    origins:{delta:record.launch,byCheck:runs},
    earlier:state.current.notes,later:notes,rows,reasons
  };
  const pairId=number===2 ? comparisonId(state.current,batch,notes) : null;
  return {record,current:{notes,rows:raw,recipeSha256},pairId,report,decisions,readers,seen,
    origins:runs,history,lastLaunch:batch?.started??state.lastLaunch};
}
