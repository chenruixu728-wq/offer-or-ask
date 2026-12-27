import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, tasks } from '../input.mjs';
import { saveProgress } from '../field/export.mjs';
import { checkedPlan, combine, compareFull, score } from './compare.mjs';
import { progress, recover, sourceCheck, spreadsheet } from './export.mjs';
import { example, html, output, readRun, update } from './desk.mjs';

const here=fileURLToPath(new URL('./',import.meta.url));
const load=name=>JSON.parse(readFileSync(join(here,name),'utf8'));
const earlier=load('earlier.json'), later=load('later.json');
const key=load('key.json'), subset=load('delta.json');
const copy=structuredClone;
const planned=checkedPlan(earlier,later);
const report=example();
const row=id=>report.rows.find(r=>r.id===id);
const temp=realpathSync(tmpdir());
const root=mkdtempSync(join(temp,'spark-since-'));
const path=f=>join(root,f);
const py=process.env.SPARK_PYTHON || (process.platform==='win32'?'python':'python3');
after(()=>{
  assert.equal(dirname(realpathSync(root)),temp);
  assert.match(basename(root),/^spark-since-[A-Za-z0-9]+$/);
  rmSync(root,{recursive:true});
});
function restore(id){
  execFileSync(py,['-I','-B','-X','utf8',join(here,'proof_since.py'),'--restore',id,path(id)],
    {windowsHide:true,stdio:'pipe'});
  return readRun(path(id));
}
const first=restore('earlier'), delta=restore('delta'), full=restore('later');
const saved=saveProgress(first,new Map(Object.entries(key.earlier)));

test('the frozen plan chooses the recorded subset without any model scores',()=>{
  assert.deepEqual(planned.delta,subset);
  assert.deepEqual([earlier,later,subset].map(n=>[n.length,tasks(n).length]),[[17,20],[18,22],[10,12]]);
  const kinds=['same','publisher','participant','added','removed'];
  assert.deepEqual(kinds.map(k=>planned.rows.filter(r=>r.kind===k).length),[10,4,5,3,1]);
  assert.deepEqual(Object.values(report.study.notes).filter(n=>n.role==='other').map(n=>n.samePoster),
    [false,false,false,true,true]);
  assert.equal(new Set(planned.rows.map(r=>r.id)).size,23);
});

test('compare the complete later launch with the combination, including its mistakes',()=>{
  const audit=compareFull(combine(first,later,delta,saved),full,key);
  assert.deepEqual(audit,report.study.audit);
  assert.deepEqual(audit.differences,[]);
  assert.deepEqual(audit.incremental,audit.refreshed);
  assert.deepEqual(audit.incremental.wrong,['P05','P33','P31','P19']);
  const totals=s=>[s.exact.length,s.held.length,s.wrong.length];
  assert.deepEqual(totals(audit.earlier),[12,4,4]);
  assert.deepEqual(totals(audit.incremental),[13,5,4]);
  assert.deepEqual(totals(audit.changed),[6,3,3]);
  assert.deepEqual([report.origins.earlier,report.origins.delta,audit.complete].map(r=>r.calls),[40,24,44]);
  assert.throws(()=>score(report.rows.filter(r=>r.after).map(r=>r.after),key.earlier),/reference/);
});

test('detect a changed individual reading even if the final label is still on hold',()=>{
  const x=copy(report);
  const held=x.rows.find(r=>r.id==='P13').after;
  held.readings[0][0]='wait 1';
  const c=compareFull(x,full,key);
  assert.deepEqual(c.differences.map(d=>d.id),['P13']);
  assert.deepEqual(c.incremental,c.refreshed);
  const y=copy(report);
  y.rows[0].after.readings[0][4]++;
  assert.deepEqual(compareFull(y,full,key).differences,[]);
});

test('a later participant is never treated as a publisher confirmation',()=>{
  const r=row('P33');
  assert.equal(r.kind,'participant');
  assert.equal(r.after.effect,'open');
  assert.equal(r.after.route,'writer');
  assert.equal(sourceCheck(r,later.find(n=>n.id===r.after.group)),'participant, unconfirmed');
  const record=row('V01');
  assert.deepEqual([record.before.effect,record.after.effect],['open','taken']);
  assert.deepEqual(['P35','P36'].map(id=>row(id).after.effect),['absent','absent']);
  assert.equal(row('P32').after,null);
  assert.match(sourceCheck(row('P32')),/unknown/);
});

test('unchanged choices remain separate and all other earlier choices retire',()=>{
  const {carried,retired}=report.study.audit;
  assert.equal(carried.length,10);
  assert.equal(retired.length,10);
  for (const x of report.rows) {
    assert.deepEqual(x.prior,key.earlier[x.id]??null);
    assert.deepEqual(x.carried,x.kind==='same'?x.prior:null);
    if (x.after) assert.equal(x.origin,x.kind==='same'?'earlier':'delta');
  }
  const manual=combine(first,later,delta);
  assert(manual.rows.every(r=>!r.prior && !r.carried));
  assert(!manual.study);
  assert.equal(manual.signature,report.signature);
});

test('retaining a task requires every source field, the ordered lines and the exact focus',()=>{
  const one=earlier.find(n=>n.id==='Summit');
  function kind(patch) {
    const b=copy(one);
    patch(b);
    const result=checkedPlan([one],[b]);
    assert.equal(result.delta.length,1);
    return result.rows[0].kind;
  }
  assert.equal(kind(n=>n.id+='2'),'replaced');
  assert.equal(kind(n=>n.targets[0].focus+=' again'),'replaced');
  assert.equal(kind(n=>n.url='https://github.com/example/other/issues/42#issuecomment-7'),'replaced');
  assert.equal(kind(n=>n.lines.reverse()),'edited');
  assert.equal(kind(n=>n.lines[0]+=' Update.'),'edited');
  assert.equal(kind(n=>n.role='other'),'edited');
  assert.equal(kind(n=>n.at='2026-12-26T00:00:00Z'),'edited');
  assert.equal(kind(n=>n.url+='#issuecomment-100'),'edited');
  assert.equal(kind(n=>n.at='2025-01-01T00:00:00Z'),'older');
  assert.equal(kind(n=>{n.at='2026-12-22T00:00:00Z';n.url+='#issuecomment-101'}),'publisher');
  assert.equal(kind(n=>{n.at='2026-12-22T00:00:00Z';n.url+='#issuecomment-101'; n.role='other'}),'participant');
  assert.equal(kind(n=>n.targets[0].id='Different'),'added');
});

test('reordering is free, a single revised sibling is read alone',()=>{
  const shuffled=copy(earlier).reverse();
  shuffled.forEach(n=>n.targets.reverse());
  assert.deepEqual(checkedPlan(earlier,shuffled).delta,[]);
  const report=combine(first,shuffled,null,saved);
  assert.equal(report.origins.delta,null);
  assert(report.rows.every(r=>r.carried));
  const two=shuffled.find(n=>n.targets.length>1);
  two.targets[0].focus+=' revised';
  const p=checkedPlan(earlier,shuffled);
  assert.equal(p.delta.length,1);
  assert.deepEqual(p.delta[0].targets,[two.targets[0]]);
  assert.equal(p.rows.find(r=>r.id===two.targets[1].id).kind,'same');
});

test('recompute wording flags after reuniting earlier and fresh siblings',()=>{
  // A small structural fixture, with no claim that Spark generated these answers.
  const n={id:'Desk',role:'publisher',url:'https://github.com/example/local/issues/1',
    at:'2026-01-01T00:00:00Z',lines:['Please submit a map design.','No other requirements.'],
    targets:[{id:'A',focus:'Brochure'}]};
  const b=copy(n);
  b.targets.push({id:'B',focus:'Map design'});
  function fixture(note) {
    const target=note.targets[0];
    const reading={effect:'open',line:1,stop:'stop',ms:1};
    return {...first,notes:[note],rows:[{...target,group:note.id,source:note.url,
      source_role:note.role,as_of_utc:note.at,source_sentence:note.lines[0],effect:'open',line:1,
      next_check:'recheck',reads:[{...reading,answer:'open 1'},{...reading,answer:'open 2'}]}]};
  }
  const c=combine(fixture(n),[b],fixture(checkedPlan([n],[b]).delta[0]));
  assert.equal(c.rows[0].origin,'earlier');
  assert.deepEqual(c.rows[0].before.flags,[]);
  assert.deepEqual(c.rows[0].after.flags,['sibling']);
  assert.equal(c.rows[0].after.state,'look');
  assert.equal(c.rows[1].origin,'delta');
});

test('reject duplicate identities, conflicting source labels, bad dates and external links',()=>{
  const n=copy(later);
  n[1].role='other'; n[1].url=n[0].url;
  assert.throws(()=>checkedPlan(earlier,n),/Conflicting/);
  n[1].url='https://example.org/';
  assert.throws(()=>checkedPlan(earlier,n),/URL/);
  n[0].url=n[1].url='';
  assert.doesNotThrow(()=>checkedPlan(earlier,n));
  n[0].at='0000-01-01T00:00:00Z';
  assert.throws(()=>checkedPlan(earlier,n),/UTC/);
  assert.throws(()=>checkedPlan(earlier,[...later,later[0]]),/duplicate/);
});

test('refuse the wrong subset, changed recipe, missing source or stale prior review',()=>{
  assert.throws(()=>combine(first,later,null),/subset/);
  assert.throws(()=>combine(first,later,full),/subset/);
  assert.throws(()=>combine(first,earlier,delta),/No changed/);
  assert.throws(()=>combine(first,later,{...delta,recipeSha256:'0'.repeat(64)}),/recipe/);
  assert.throws(()=>combine({...first,receiptSha256:undefined},later,delta),/digest/);
  assert.throws(()=>combine(first,later,delta,{...saved,sourceSha256:full.sourceSha256}),/different run/);
  assert.throws(()=>combine(first,later,delta,{...saved,decisions:[['P33','absent',1]]}),/Unexpected/);
  const mislabelled=copy(delta);
  mislabelled.rows[0].source_role='other';
  assert.throws(()=>combine(first,later,mislabelled),/source bulletins/);
  assert.throws(()=>compareFull(report,first,key),/different watch/);
});

test('reopen choices only for the same comparison and valid current references',()=>{
  const picks=new Map([['P33',['wait',2]],['P35',['absent',0]]]);
  const data=progress(report,picks);
  assert.deepEqual(recover(report,data),picks);
  assert.throws(()=>recover(combine(first,earlier,null),data),/another comparison/);
  assert.throws(()=>recover(report,saved),/another comparison/);
  for(const choices of [null, [['P32','wait',1]],[['P33','wait',3]],[['P33','absent',1]],
    [['P35','wait',0]],[['P35','unknown',1]],[['P35','open','1']],[['P35','open']],
    [['P33','wait',1],['P33','open',2]]]) assert.throws(()=>recover(report,{...data,choices}));
  assert.equal(report.rows.find(r=>r.id==='P33').after.effect,'open');
});

test('CSV includes missing tasks, both raw decisions and the full reference behind each new choice',()=>{
  const csv=spreadsheet(report,new Map([['P33',['wait',2]]]));
  assert.equal(csv.split('\r\n').length,25);
  assert(csv.startsWith('\uFEFF"item"'));
  const one=csv.split('\r\n').find(line=>line.startsWith('"P33",'));
  assert(one.includes('"participant, unconfirmed"'));
  assert(one.includes(report.origins.delta.traceSha256));
  assert(one.includes(later.find(n=>n.id==='Civic').lines[1]));
  assert(csv.includes('"P32","Left the list"'));
  assert(csv.includes(report.origins.earlier.receiptSha256));
});

test('text and quotes in custom data survive both output formats',()=>{
  const trial=copy(report);
  trial.rows[0].after.focus='=SUM(1,2) "test" </script><b>$$';
  trial.later[0].lines[0]='@example';
  const csv=spreadsheet(trial);
  assert(csv.includes('"\u0027=SUM(1,2) ""test""'));
  assert(csv.includes('"\u0027@example"'));
  const page=html(trial);
  assert.equal(page.match(/<\/script>/gi).length,2);
  assert(!page.includes('</script><b>'));
  const inside=page.match(/id="report">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(JSON.parse(inside),trial);
});

test('rebuild every file of the public exercise offline with exact bytes',()=>{
  for (const [name,text] of Object.entries(output(report))) {
    assert.equal(digest(text),digest(readFileSync(join(here,name))),name);
  }
});

test('no-op live requires no Harness or inference and never overwrites an existing folder',async()=>{
  const same=join(here,'earlier.json');
  const dst=path('no-change');
  await update('live',path('earlier'),same,dst);
  assert(!existsSync(join(dst,'changed')));
  assert(!existsSync(join(dst,'delta.json')));
  const file=join(dst,'review','sources.json');
  const bytes=readFileSync(file);
  assert.equal(JSON.parse(bytes).origins.delta,null);
  await assert.rejects(update('live',path('earlier'),same,dst),{code:'EEXIST'});
  assert.deepEqual(readFileSync(file),bytes);
});

test('plan and merge are offline, accept bound choices and reject a mismatched delivery before output',async()=>{
  const src=path('earlier'), current=join(here,'later.json');
  const prev=path('progress.json');
  writeFileSync(prev,JSON.stringify(saved));
  await update('plan',src,current,path('planned'),prev);
  assert.deepEqual(readFileSync(path('planned/delta.json')),readFileSync(join(here,'delta.json')));
  await update('merge',src,current,path('bundle'),prev,path('delta'));
  const data=readFileSync(path('bundle/index.html'),'utf8');
  assert(data.includes('"carried":["'));
  assert(!data.includes('"study":'));
  assert.equal(digest(readFileSync(path('bundle/sources.json'))),digest(readFileSync(join(here,'sources.json'))));
  await assert.rejects(update('merge',src,current,path('wrong'),prev,path('later')),/subset/);
  assert(!existsSync(path('wrong')));
});

test('reject edited inputs, records, outputs, executor metadata and rewritten receipts',()=>{
  const folder=path('delta');
  function reject(name,transform,pattern) {
    const f=join(folder,name);
    const original=readFileSync(f);
    try {
      writeFileSync(f,transform(original.toString()));
      assert.throws(()=>readRun(folder),pattern);
    } finally {writeFileSync(f,original)}
  }
  const modify=fn=>s=>{const x=JSON.parse(s);fn(x);return JSON.stringify(x)};
  reject('bulletins.json',modify(x=>x[0].role='other'),/Source digest/);
  reject('trace.json',modify(x=>x.predictions[0].forward.userSha256='bad'),/Prompt no longer/);
  reject('receipt.json',modify(x=>x.receipt.outputs.pop()),/Incomplete/);
  reject('receipt.json',modify(x=>x.calls=[]),/delivery step/);
  reject('receipt.json',modify(x=>x.receipt.executor.at(-1).sha256='bad'),/executor/);
  reject('controls.json',modify(x=>x.changedInput=''),/controls/);
  reject('queue.csv',s=>s.replace('V01','OTHER'),/CSV differs/);
  const page=join(folder,'updates.html'), original=readFileSync(page);
  try {
    writeFileSync(page,original.toString()+'<!-- edit -->');
    reject('receipt.json',modify(x=>{
      x.receipt.outputs.find(i=>i.path==='updates.html').sha256=digest(readFileSync(page));
    }),/rendered output/);
  } finally {writeFileSync(page,original)}
  assert.deepEqual(readRun(folder),delta);
});
