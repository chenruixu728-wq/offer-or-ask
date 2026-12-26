import { copyFile, mkdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { resolve, join, basename } from 'node:path';
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { ROOT, HARNESS, PIN, WEIGHT, core, json, fileHash, save, checkRows } from './shared.mjs';

const parameters = {
  "notes": "notes.json",
  "trace": "trace.json",
  "template": "page.html",
  "board": "review.html",
  "queue": "queue.csv",
  "ledger": "audit.json"
};
const allowed = {read:['notes.json','trace.json','page.html'],write:['review.html','queue.csv','audit.json']};
const executable = () => process.env.SPARK_PYTHON || execFileSync(
  process.platform==='win32'?'python':'python3', ['-I','-c','import sys;print(sys.executable)'],
  {encoding:'utf8',windowsHide:true}).trim();

export async function execute(directory, beforeWrite) {
  const { StructuredSkillExecutor } = await core('skills/structured-executor.js');
  const executor = new StructuredSkillExecutor({directory:join(HARNESS,'resources/python')});
  const calls = [];
  const info = await executor.execute({
    skill:{id:'offer-or-ask',executor:'operations.json'},baseDirectory:join(ROOT,'skill'),
    operation:'review',parameters:{...parameters},directory,python:executable(),
    signal:AbortSignal.timeout(90000),
    authorize:async ({tool,targets})=>{
      const list = allowed[tool];
      assert(list && targets.length);
      for (const target of targets) {
        assert(list.some(f=>resolve(directory,f)===target),'Blocked a path outside the fixed contract');
        if (tool==='read') assert((await lstat(target)).isFile());
        if (tool==='write') {
          try { await lstat(target); throw Error('Refusing to overwrite a file'); }
          catch(err) { if(err.code!=='ENOENT') throw err; }
        }
      }
      calls.push({tool,files:targets.map(p=>basename(p))});
      if(tool==='write') await beforeWrite?.();
    }
  });
  const {receipt,result} = info;
  for(const entry of [...receipt.inputs,...receipt.outputs,...receipt.executor]){
    assert.equal(await fileHash(entry.path),entry.sha256);
    entry.path=basename(entry.path);
  }
  assert.deepEqual(receipt.outputs.map(x=>x.path).sort(),[...allowed.write].sort());
  return {receipt,calls,rowCount:result.row_count,routes:result.routes};
}

export async function deliver(directory) {
  const { deliverableProblem } = await core('policy/delivery-check.js');
  const rows = await json(join(directory,'notes.json'));
  checkRows(rows);
  const trace = await json(join(directory,'trace.json'));
  assert.equal(trace.harness,PIN);
  assert.equal(trace.weights.sha256,WEIGHT.sha256);
  assert.equal(trace.predictions.length,rows.length);
  await copyFile(join(ROOT,'ui/page.html'),join(directory,'page.html'),1);
  const evidence = await execute(directory);
  const issue = deliverableProblem(join(directory,'queue.csv'));
  assert.equal(issue,null,'The Harness rejected the export: '+issue);
  const checked = await json(join(directory,'audit.json'));
  assert.equal(evidence.rowCount,rows.length);
  assert.deepEqual(checked.rows.map(i=>[i.id,i.url,i.note]),rows.map(i=>[i.id,i.url,i.note]));
  const page = await readFile(join(directory,'review.html'),'utf8');
  const embedded = page.match(/<script id="payload" type="application\/json">([\s\S]*?)<\/script>/);
  assert(embedded);
  assert.deepEqual(JSON.parse(embedded[1]),checked);
  await save(join(directory,'receipt.json'),{...evidence,deliveryCheck:'queue.csv passed',matchedRows:rows.length});
  console.log('StructuredSkillExecutor',evidence.rowCount,'rows',evidence.routes);
  console.log('Harness delivery check passed. Verified hashes for all 3 inputs and 3 outputs.');
}

export async function negativeTests(source, temp) {
  const { deliverableProblem } = await core('policy/delivery-check.js');
  await mkdir(temp,{recursive:false});
  const empty = join(temp,'empty.csv');
  await writeFile(empty,'',{flag:'wx'});
  const problem = deliverableProblem(empty);
  assert.match(problem,/empty/i);
  for (const name of allowed.read) await copyFile(join(source,name),join(temp,name),1);
  let changed = false, reason = '';
  try {
    await execute(temp, async ()=>{
      const copy = join(temp,'notes.json');
      const notes = await json(copy);
      notes[0].author=notes[0].author==='organizer'?'applicant':'organizer';
      await writeFile(copy,JSON.stringify(notes));
      changed = true;
    });
  } catch (e) {
    if (!changed || !e.message.includes('input or execution contract changed')) throw e;
    reason='The input or execution contract changed while awaiting approval.';
  }
  assert(reason);
  for (const n of allowed.write) await assert.rejects(lstat(join(temp,n)),{code:'ENOENT'});
  return {emptyExport:problem,afterApprovalChange:reason,outputsOnChangedInput:0};
}
