import {test, after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,realpathSync,rmSync,readFileSync,writeFileSync,existsSync,
  renameSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {progress,spreadsheet} from '../since/export.mjs';
import {combine,checkedPlan,compareFull} from '../since/compare.mjs';
import {html,output} from '../since/desk.mjs';
import {advance} from './state.mjs';
import {restore,scenario} from './demo.mjs';
import {append,inspect,preview,start} from './watch.mjs';

const here=fileURLToPath(new URL('.',import.meta.url));
const home=realpathSync(tmpdir());
const folder=mkdtempSync(join(home,'watch-test-'));
const file=(...args)=>join(folder,...args);
after(()=>{
  assert.equal(dirname(realpathSync(folder)),home);
  assert.match(basename(folder),/^watch-test-[a-zA-Z0-9]{6}$/);
  rmSync(folder,{recursive:true});
});
const json=(name,data)=>writeFileSync(file(name),JSON.stringify(data),{flag:'wx'});
const runs=restore(file('originals'));
const {states,report,firstChoices,nextChoices}=scenario(runs);
const [a,b,c,d]=states;
const current=name=>report.rows.find(r=>r.id===name);
const second=join(here,'../since/later.json');
const fourth=join(here,'fourth.json');
const controls=report.study.audit;

test('replay four checks, retaining the first two original sources through a zero-call check',()=>{
  assert.deepEqual(states.map(x=>x.record.launch?.calls??0),[40,24,0,8]);
  assert.deepEqual(states.map(x=>x.current.rows.length),[20,22,22,23]);
  assert.deepEqual([...states[2].readers],[...states[1].readers]);
  assert.deepEqual(Object.keys(report.origins.byCheck),['1','2','4']);
  assert.deepEqual(checkedPlan(c.current.notes,d.current.notes).delta,runs.batch.notes);
  assert.deepEqual(report.rows.filter(r=>r.origin==='delta').map(r=>r.id),['P35','P36','P13','P32']);
  for (const [n,step] of states.entries()) {
    assert.equal(step.record.parent,n?states[n-1].record.id:null);
    if (step.report) assert.equal(step.report.signature,step.record.id);
  }
});

test('retain the simulated correction separately, retire edits and do not restore a removed decision',()=>{
  assert.deepEqual(current('P33').carried,['wait',2]);
  assert.equal(current('P33').decidedAt,2);
  assert.equal(current('P33').after.effect,'open');
  assert.equal(current('P33').after.readAt,2);
  assert.deepEqual(controls.retired,['P35','P36','P13']);
  assert.equal(controls.carried.length,11);
  const item=current('P32');
  assert.equal(item.kind,'added');
  assert.equal(item.prior,null);
  assert.equal(item.returnedFrom,1);
  assert.equal(item.after.readAt,4);
  assert(!b.decisions.has(item.id));
  assert(!c.decisions.has(item.id));
  assert(!d.decisions.has(item.id));
});

test('bring in the first pair of exact legacy decisions once, reject a different pair or stale progress',()=>{
  const pair=combine(runs.earlier,b.current.notes,runs.delta);
  const saved=progress(pair,new Map([['P33',['wait',2]]]));
  assert.equal(b.pairId,saved.signature);
  const migrated=advance(b,b.current.notes,null,saved);
  assert.deepEqual(migrated.decisions.get('P33'),{pair:['wait',2],at:2});
  assert.throws(()=>advance(c,c.current.notes,null,saved),/another comparison/);
  assert.throws(()=>advance(b,b.current.notes,null,{...saved,signature:'old'}),/another comparison/);
  assert.throws(()=>advance(c,c.current.notes,null,nextChoices),/another comparison/);
  const override=progress(c.report,new Map([['P33',['absent',0]]]));
  const result=advance(c,c.current.notes,null,override);
  assert.deepEqual(result.decisions.get('P33'),{pair:['absent',0],at:3});
  assert.deepEqual(c.decisions.get('P33'),{pair:['wait',2],at:2});
});

test('refuse stale, missing and mismatched deliveries before assembling a current view',()=>{
  assert.throws(()=>advance(c,d.current.notes,null),/subset/);
  assert.throws(()=>advance(c,d.current.notes,runs.fourth),/subset/);
  assert.throws(()=>advance(c,c.current.notes,runs.batch),/No changed delivery/);
  assert.throws(()=>advance(c,d.current.notes,{...runs.batch,started:runs.delta.started}),/must start after/);
  assert.throws(()=>advance(c,d.current.notes,{...runs.batch,recipeSha256:'f'.repeat(64)}),/same local recipe/);
  const readded=advance(a,a.current.notes.slice(1),null);
  assert.throws(()=>advance(readded,a.current.notes,null),/subset/);
  assert.throws(()=>advance(a,b.current.notes,runs.delta,nextChoices),/different run/);
});

test('cross-check both answers against the complete run, including every incorrect agreement',()=>{
  assert.deepEqual(controls.differences,[]);
  assert.deepEqual(controls.incremental,controls.refreshed);
  assert.deepEqual(controls.incremental.wrong,['P05','P33','P13','P31','P19']);
  assert.equal(controls.incremental.exact.length,12);
  assert.equal(controls.incremental.held.length,6);
  assert.deepEqual(controls.changed,{exact:['P32'],held:['P35','P36'],wrong:['P13']});
  const full=structuredClone(runs.fourth);
  full.rows.find(r=>r.id==='P13').reads[0].answer='wait 2';
  const other=compareFull(report,full,report.study.references);
  assert.deepEqual(other.differences.map(r=>r.id),['P13']);
});

test('the CSV traces carried work to the original receipt for each row, even on a quiet check',()=>{
  for (const step of [b,c,d]) {
    const rows=spreadsheet(step.report).trim().split('\r\n').slice(1);
    assert.equal(rows.length,step.report.rows.length);
    for (const [i,row] of step.report.rows.entries()) {
      for (const item of [row.before,row.after].filter(Boolean)) {
        const actual=states[item.readAt-1].record.launch;
        assert(rows[i].includes(actual.traceSha256));
        assert(rows[i].includes(actual.receiptSha256));
      }
    }
  }
  assert(spreadsheet(report).includes('returned after a gap'));
});

test('a message containing template tokens stays literal in the viewer',()=>{
  const sample=structuredClone(report);
  sample.later[0].lines[0]='@@CODE@@ @@CSS@@ @@TITLE@@ </script><button>$&';
  const page=html(sample);
  assert.equal(page.match(/<\/script>/gi).length,2);
  assert.deepEqual(JSON.parse(page.match(/id="report">([\s\S]*?)<\/script>/)[1]),sample);
  assert(!page.includes('</script><button>'));
});

test('rebuild the historical page, table, sources and audit with exact bytes',()=>{
  for (const [name,data] of Object.entries({...output(report),'comparison.json':JSON.stringify(controls,null,2)+'\n'})) {
    assert(Buffer.from(data).equals(readFileSync(join(here,name))),name);
  }
  assert.equal(report.study.trail.length,4);
  const fallback=report.study.trail.map(s=>s.items.find(t=>t.id==='P32')?.readAt??null);
  assert.deepEqual(fallback,[1,null,null,4]);
  assert(!html(d.report).includes('Simulated review'));
  assert(!html(d.report).includes('id="caseLinks"'));
});

test('use the saved files on disk, move them together and rebuild without the Harness',async()=>{
  const original=file('originals','earlier');
  const log=file('watch');
  await start(original,log);
  await assert.rejects(start(original,log),/new watch folder/);
  json('old.json',firstChoices);
  json('new.json',nextChoices);
  const next=await append('merge',log,second,file('originals','delta'),file('old.json'));
  assert.equal(next.record.id,b.record.id);
  const quiet=await append('live',log,second,null,file('new.json'));
  assert.equal(quiet.record.id,c.record.id);
  assert(!existsSync(file('watch','0003','delivery')));
  assert.equal(preview(log,fourth).summary.calls,8);
  await assert.rejects(append('merge',log,fourth,file('originals','delta')),/subset/);
  await assert.rejects(append('merge',log,fourth,'-'),/matching changed/);
  await assert.rejects(append('merge',log,fourth,file('originals','batch'),file('new.json')),/another comparison/);
  assert.deepEqual(readdirSync(log).sort(),['0001','0002','0003']);
  await append('merge',log,fourth,file('originals','batch'));
  renameSync(log,file('moved'));
  assert.deepEqual(inspect(file('moved'),d.record.id).report,d.report);
  assert.throws(()=>inspect(file('moved'),c.record.id),/does not match/);
  assert(!readFileSync(file('moved','0004','review','index.html'),'utf8').includes(folder));
});

test('reject local changes to the history, including a removed middle step or a truncated tail',async()=>{
  const log=file('archive');
  await start(file('originals','earlier'),log);
  json('seed.json',firstChoices);
  await append('merge',log,second,file('originals','delta'),file('seed.json'));
  const check=await append('merge',log,second,'-');
  function damage(path,change) {
    const name=join(log,...path);
    const original=readFileSync(name);
    try {
      writeFileSync(name,change(original.toString()));
      assert.throws(()=>inspect(log));
    } finally {writeFileSync(name,original)}
  }
  damage(['0001','delivery','queue.csv'],s=>s+'edited');
  damage(['0002','entry.json'],s=>s+' ');
  damage(['0002','prior.json'],s=>{const x=JSON.parse(s);x.decisions.pop();return JSON.stringify(x)});
  damage(['0003','list.json'],s=>{const x=JSON.parse(s);x[0].role='other';return JSON.stringify(x)});
  damage(['0002','review','index.html'],s=>s+' ');
  damage(['0003','review','changes.csv'],s=>s+' ');
  damage(['0003','review','sources.json'],s=>s+' ');
  renameSync(join(log,'0002'),file('missing'));
  assert.throws(()=>inspect(log),/Missing or unexpected/);
  renameSync(file('missing'),join(log,'0002'));
  renameSync(join(log,'0003'),file('tail'));
  assert.throws(()=>inspect(log,check.record.id),/does not match/);
  renameSync(file('tail'),join(log,'0003'));
  assert.deepEqual(inspect(log).record,check.record);
});
