import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
import { PIN, WEIGHT, fileHash, json } from '../../lib/shared.mjs';
import { instructions, settingsFor, decodeOptions } from '../infer.mjs';
import { tasks, question, mapAnswer, digest } from '../input.mjs';

const path=p=>fileURLToPath(new URL(p,import.meta.url));
const results=await json(path('results.json'));
async function verify(input,trace,name) {
  const work=tasks(await json(path(input)));
  const run=await json(path(trace));
  assert.equal(run.method,name);
  assert.equal(run.sourceSha256,await fileHash(path(input)));
  assert.equal(run.harness,PIN);
  assert.deepEqual(run.weights,WEIGHT);
  assert.equal(run.prompt,instructions[name]);
  assert.deepEqual(run.settings,settingsFor(run.device,name));
  assert.deepEqual(run.options,decodeOptions(name));
  assert.equal(run.predictions.length,work.length);
  for(const [i,t] of work.entries()){
    const report=run.predictions[i];
    assert.equal(report.id,t.id);
    for(const rev of [false,true]){
      const observed=rev?report.reverse:report.forward;
      const ls=rev?[...t.lines].reverse():t.lines;
      assert.equal(observed.userSha256,digest(question(t.focus,ls)));
      const {answer,effect,line,stop}=observed;
      assert.deepEqual(mapAnswer(answer,stop,ls.length,rev),{answer,effect,line});
    }
  }
  return work.length*2;
}
let n=0;
assert.deepEqual(Object.keys(results.choices).sort(),Object.keys(instructions).sort());
for(const trial of Object.keys(results.choices)){
  n+=await verify('../sample.json','../evidence/development-'+trial+'.json',trial);
}
n+=await verify('fresh.json','../evidence/fresh.json',results.selected);
n+=await verify('../history/earlier.json','../history/trace.json',results.selected);
const selected=await readFile(path('../evidence/development-'+results.selected+'.json'));
assert.deepEqual(await readFile(path('../demo/trace.json')),selected);
console.log(n,'recorded prompts and responses match the inputs and recipes. The demo uses',results.selected);
