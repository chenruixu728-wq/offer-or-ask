import { copyFile, lstat, mkdir, readFile, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import { basename, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HARNESS, PIN, WEIGHT, core, json, save, fileHash } from '../lib/shared.mjs';
import { tasks } from './input.mjs';
import { decodeOptions, instructions } from './infer.mjs';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const parameters = {notes:'bulletins.json',trace:'trace.json',template:'page.html',
                    board:'updates.html',queue:'queue.csv',ledger:'audit.json'};
const paths = {read:['bulletins.json','trace.json','page.html'],write:['updates.html','queue.csv','audit.json']};
const python = () => process.env.SPARK_PYTHON || execFileSync(
  process.platform==='win32'?'python':'python3',['-I','-c','import sys; print(sys.executable)'],
  {encoding:'utf8',windowsHide:true}).trim();

async function absent(filename) {
  try { await lstat(filename); throw Error('Will not replace '+basename(filename)); }
  catch(e){ if(e.code!=='ENOENT') throw e; }
}
async function execute(directory, duringApproval) {
  const { StructuredSkillExecutor }=await core('skills/structured-executor.js');
  const worker=new StructuredSkillExecutor({directory:join(HARNESS,'resources/python')});
  const calls=[];
  const {receipt,result}=await worker.execute({
    skill:{id:'check-updates',executor:'operations.json'},baseDirectory:join(HERE,'skill'),
    operation:'review',parameters:{...parameters},directory,python:python(),
    signal:AbortSignal.timeout(90000),
    authorize:async ({tool,targets})=>{
      assert(Object.hasOwn(paths,tool) && targets.length);
      for(const target of targets){
        assert(paths[tool].some(f=>resolve(directory,f)===target),'Path is outside this delivery');
        if(tool==='read')assert((await lstat(target)).isFile());
        else await absent(target);
      }
      calls.push({tool,files:targets.map(t=>basename(t))});
      if(tool==='write')await duringApproval?.();
    }
  });
  for(const q of [...receipt.inputs,...receipt.outputs,...receipt.executor]){
    assert.equal(await fileHash(q.path),q.sha256);
    q.path=basename(q.path);
  }
  assert.deepEqual(receipt.outputs.map(x=>x.path).sort(),[...paths.write].sort());
  assert.deepEqual(receipt.inputs.map(x=>x.path).sort(),[...paths.read].sort());
  return {receipt,calls,count:result.row_count,routes:result.routes};
}

async function validate(directory) {
  const x=join(directory,'bulletins.json');
  const note=tasks(await json(x));
  const t=await json(join(directory,'trace.json'));
  assert.equal(t.harness,PIN);
  assert.deepEqual(t.weights,WEIGHT);
  assert.equal(t.sourceSha256,await fileHash(x),'Source changed after the recorded inference');
  assert(Object.hasOwn(instructions,t.method));
  assert.equal(t.prompt,instructions[t.method]);
  assert.deepEqual(t.options,decodeOptions(t.method));
  assert.deepEqual(t.predictions.map(r=>r.id),note.map(r=>r.id));
  return note;
}

export async function deliver(dir) {
  const directory=resolve(dir);
  const { deliverableProblem }=await core('policy/delivery-check.js');
  const wanted=await validate(directory);
  await absent(join(directory,'receipt.json'));
  await copyFile(join(HERE,'page.html'),join(directory,'page.html'),1);
  const e=await execute(directory);
  await validate(directory);
  assert.equal(e.count,wanted.length);
  const rejected=deliverableProblem(join(directory,'queue.csv'));
  assert.equal(rejected,null,'CSV did not pass the Harness check');
  const ledger=await json(join(directory,'audit.json'));
  const html=await readFile(join(directory,'updates.html'),'utf8');
  const embedded=html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);
  assert(embedded);
  assert.deepEqual(JSON.parse(embedded[1]),ledger);
  assert.deepEqual(ledger.rows.map(r=>[r.id,r.focus,r.group]),wanted.map(r=>[r.id,r.focus,r.group]));
  // A CSV with one plausible-looking but wrong row should fail even if it is nonempty.
  execFileSync(python(),['-I','-B',join(HERE,'verify.py'),directory,'--content-only'],
    {encoding:'utf8',windowsHide:true,timeout:60000});
  await save(join(directory,'receipt.json'),{...e,deliveryCheck:'queue.csv passed',contentCheck:'page, ledger, source lines and CSV reopened'});
  console.log('Harness delivered',e.count,'items',e.routes);
}

export async function negativeTests(source) {
  const directory=resolve(source,'negative');
  await mkdir(directory);
  const { deliverableProblem }=await core('policy/delivery-check.js');
  const empty=join(directory,'empty.csv');
  await writeFile(empty,'',{flag:'wx'});
  const rejected=deliverableProblem(empty);
  assert.match(rejected,/empty/i);
  // The approval callback receives a snapshot. Change a role only in an isolated scratch copy.
  for(const f of paths.read)await copyFile(join(source,f),join(directory,f),1);
  let reason=null;
  try {
    await execute(directory,async()=>{
      const f=join(directory,'bulletins.json'),items=await json(f);
      items[0].role=items[0].role==='publisher'?'other':'publisher';
      await writeFile(f,JSON.stringify(items));
    });
  } catch(e) {
    if(!e.message.includes('input or execution contract changed'))throw e;
    reason='The input or execution contract changed while awaiting approval.';
  }
  assert(reason);
  for(const n of paths.write)await absent(join(directory,n));
  // Keep the shape and row count but change a row identity. This is a content test.
  for(const f of paths.write)await copyFile(join(source,f),join(directory,f),1);
  await copyFile(join(source,'bulletins.json'),join(directory,'bulletins.json'));
  const filename=join(directory,'queue.csv');
  const src=await readFile(filename,'utf8');
  const changed=src.replace(/\r\n([A-Za-z0-9_-]+),/, (all,id)=>'\r\n'+(id==='changed'?'changed2':'changed')+',');
  assert.notEqual(changed,src);
  await writeFile(filename,changed,'utf8');
  const structure=deliverableProblem(filename);
  let caught=false;
  try{
    execFileSync(python(),['-I','-B',join(HERE,'verify.py'),directory,'--content-only'],
      {stdio:'pipe',windowsHide:true,timeout:60000});
  }catch(e){
    if(!String(e.stderr).includes('CSV differs'))throw e;
    caught=true;
  }
  assert(caught);
  const result={emptyExport:rejected,changedInput:reason,outputsOnChangedInput:0,
    damagedCSV:{harnessStructure:structure===null?'accepted':'rejected',independentFields:'rejected'}};
  await save(join(source,'controls.json'),result);
  return result;
}
