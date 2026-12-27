import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checked } from '../review/desk.mjs';
import { priority, schedule } from '../field/priority.mjs';
import { orders, observed } from '../field/score.mjs';
import { saveProgress, resume, table } from '../field/export.mjs';
import { queue, deliver, files, html } from '../field/queue.mjs';

const folder=fileURLToPath(new URL('../field/',import.meta.url));
const read=f=>readFileSync(join(folder,f),'utf8');
const data=f=>JSON.parse(read(f));
const run=queue('--example');
const gold=data('key.json');
const baseline=Object.fromEntries(run.score.rows.map(r=>[r.id,r.baseline]));

test('the anchored run reproduces every published file and joins the source hints',()=>{
  assert.equal(run.data.length,40);
  assert.equal(run.notes.length,24);
  assert.equal(new Set(run.notes.map(t=>t.url)).size,24);
  assert.equal(run.sourceSha256,data('before.json').manifest['notices.json']);
  assert.equal(run.traceSha256,'6fa0dd1aa2c991ae6fefd1546304f2423fa8bfa9181537a9f7ef93b16d55c8d8');
  assert.equal(run.elapsedMs,272817);
  for (const [f,s] of Object.entries(files(run))) assert(read(f)===s,f);
  for (const n of run.notes) {
    assert.equal(run.sources[n.id].url,n.url);
    assert(run.sources[n.id].find);
  }
});

test('hold disagreements, count incorrect agreements and isolate missing topics',()=>{
  const {all,mentioned,missing}=run.score.tests;
  assert.deepEqual(all,{n:40,baseline:21,forward:26,reverse:26,agreedExact:23,wrong:7,held:10,
    disagreement:3,incomplete:7,invalidReplies:9,falseOpen:4,publisherFalseOpen:0});
  assert.deepEqual([mentioned.n,mentioned.agreedExact,mentioned.baseline],[32,19,14]);
  assert.deepEqual([missing.n,missing.agreedExact,missing.baseline],[8,4,7]);
  for (const key of Object.keys(all)) assert.equal(mentioned[key]+missing[key],all[key],key);
  const wrong=run.score.rows.filter(r=>r.outcome==='wrong');
  assert.deepEqual(wrong.map(r=>r.id),['P05','P14','P19','P22','P23','P27','P31']);
  assert.deepEqual(wrong.filter(r=>r.falseOpen).map(r=>r.id),run.risky);
  assert(run.data.every(r=>!run.risky.includes(r.id) || r.route==='writer'));
});

test('the two fixed orders expose different errors under the same source budget',()=>{
  const {priority:p,newest:n}=run.score.budgets;
  assert.deepEqual(p[7],{links:8,items:15,exact:5,held:10,wrong:0,needsReview:10,affectedLinks:8});
  assert.deepEqual(n[7],{links:8,items:13,exact:7,held:5,wrong:1,needsReview:6,affectedLinks:4});
  assert.deepEqual(p.at(-1),n.at(-1));
  assert.deepEqual(p.at(-1),{links:24,items:40,exact:23,held:10,wrong:7,needsReview:17,affectedLinks:14});
  for (const mode of ['priority','newest']) {
    const list=run[mode], key=r=>r.effect===gold[r.id][0] && r.line===gold[r.id][1];
    assert.equal(new Set(list.flatMap(t=>t.ids)).size,40);
    for (const [i,b] of run.score.budgets[mode].entries()) {
      const ids=new Set(list.slice(0,i+1).flatMap(t=>t.ids));
      const rows=run.data.filter(r=>ids.has(r.id));
      assert.equal(b.items,rows.length);
      assert.equal(b.exact,rows.filter(key).length);
      assert.equal(b.needsReview,rows.filter(r=>!key(r)).length);
    }
  }
});

test('the post-run ambiguity check changes one single-pass answer and no queue positions',()=>{
  const copy={...gold,P12:['wait',1]};
  const revised=observed(run,copy,baseline);
  assert.deepEqual([revised.tests.all.forward,revised.tests.all.baseline,revised.tests.all.agreedExact],[27,20,23]);
  assert.deepEqual(revised.budgets,run.score.budgets);
  assert.deepEqual(schedule({...run,key:copy}),run.priority);
  assert.throws(()=>observed(run,{...copy,P12:['absent',1]},baseline),/Bad pair/);
  assert.throws(()=>observed(run,{...copy,P12:['taken',8]},baseline),/Bad pair/);
  assert.throws(()=>observed(run,{},baseline),/Different row count/);
});

test('a repeated URL costs one slot, two comment fragments cost two, blank URLs stay distinct',()=>{
  const link='https://github.com/public/example/issues/21#issuecomment-';
  const notes=['1','1','2','',''].map((s,i)=>({id:'g'+i,role:'publisher',url:s?link+s:'',
    at:'2026-12-0'+(i+1)+'T00:00:00Z'}));
  const data=notes.map((n,i)=>({group:n.id,id:'r'+i,effect:'wait',state:i===1?'held':'kept'}));
  data[1].effect=null;
  const q=orders({notes,data});
  assert.deepEqual(q.priority.map(n=>n.ids),[['r0','r1'],['r4'],['r3'],['r2']]);
  assert.deepEqual(q.newest[3].groups,['g0','g1']);
  assert.equal(q.priority[0].at,notes[1].at);
  notes.forEach(n=>n.at=notes[0].at);
  assert.deepEqual(schedule({notes,data},true).map(r=>r.index),[0,1,2,3]);
  const row={effect:'open',state:'kept'};
  assert.equal(priority(row,notes[0]),3);
  assert.equal(priority(row,notes[4]),2);
  assert.equal(priority(row,{...notes[0],role:'other'}),2);
  assert.equal(priority({...row,state:'look'},notes[3]),0);
});

test('review files bind to both digests, reject duplicates and enforce a valid citation',()=>{
  const choices=new Map([['P40',['absent',0]],['P03',['taken',3]]]);
  const accepted=saveProgress(run,choices);
  assert.deepEqual(resume(run,JSON.parse(JSON.stringify(accepted))),choices);
  for (const f of ['traceSha256','sourceSha256','version']) assert.throws(()=>resume(run,{...accepted,[f]:'x'}));
  for (const decisions of [[['P03','open',0]],[['P03','open',-1]],[['P40','absent',1]],[['P40','absent','0']],
      [['P03','pending',1]],[['P03','taken',1.5]],[['missing','taken',2]],[['P03','open',1],['P03','wait',2]]]) {
    assert.throws(()=>resume(run,{...accepted,decisions}));
  }
  const csv=table(run,choices,'newest',1);
  assert.equal(csv.split('\r\n').length,42);
  assert.equal(csv.split('\r\n').filter(l=>l.includes(',"yes",')).length,2);
  assert(csv.includes('"taken","3","AIFoxx has closed'));
  assert(csv.includes('"absent","0","","'+run.traceSha256+'"'));
  assert.equal(table(run),read('review.csv'));
  assert.throws(()=>table(run,choices,'unknown',8));
  assert.throws(()=>table(run,choices,'priority',0));
});

test('unlabelled local runs never inherit example scores, notes or source hints',()=>{
  const raw=orders(checked(join(folder,'../demo')));
  assert.equal(raw.score,undefined);
  const built=files(raw);
  assert.deepEqual(Object.keys(built),['index.html','review.csv']);
  assert(!built['index.html'].includes('Recorded field test'));
  assert(!built['index.html'].includes(run.traceSha256));
  assert(!built['index.html'].includes(run.explanations.P23));
  raw.data[0].focus='=SUM(1,2)</script><b>local</b>';
  assert(!html(raw).includes('</script><b>local</b>'));
  assert(table(raw).includes('"\'=SUM(1,2)'));
});

test('a modified run gets no review directory and an existing destination is never replaced',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'source-check-'));
  try {
    const from=join(tmp,'input'),out=join(tmp,'review');
    cpSync(join(folder,'../demo'),from,{recursive:true});
    deliver(from,out);
    const first=readFileSync(join(out,'review.csv'));
    assert.throws(()=>deliver(from,out),/EEXIST/);
    assert.deepEqual(readFileSync(join(out,'review.csv')),first);
    writeFileSync(join(from,'queue.csv'),'stale\n');
    const bad=join(tmp,'bad');
    assert.throws(()=>deliver(from,bad),/Could not verify/);
    assert.equal(existsSync(bad),false);
  } finally {rmSync(tmp,{recursive:true,force:true});}
});
