import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checked, makeDesk, cell } from '../review/desk.mjs';
import { limit } from './priority.mjs';
import { orders, observed } from './score.mjs';
import { table, saveProgress, resume } from './export.mjs';

const here=fileURLToPath(new URL('.',import.meta.url));
const read=f=>readFileSync(join(here,f),'utf8');
const load=f=>JSON.parse(read(f));
const python=process.env.SPARK_PYTHON || (process.platform==='win32'?'python':'python3');

export function queue(source) {
  if (source!=='--example') return orders(checked(resolve(source)));
  const r=spawnSync(python,['-I','-B','-X','utf8',join(here,'record.py'),'--example'],
    {windowsHide:true, encoding:'utf8', maxBuffer:8<<20});
  if (r.error) throw r.error;
  if (r.status!==0) throw Error('Could not verify the field example.\n'+r.stderr);
  const input=JSON.parse(r.stdout);
  const run=orders(makeDesk(input));
  const key=load('key.json'), sources=load('sources.json');
  if (Object.keys(sources).length!==run.notes.length ||
      !run.notes.every(n=>Object.hasOwn(sources,n.id) && n.url===sources[n.id].url && sources[n.id].find)) {
    throw Error('Mismatched source list');
  }
  const explanations=load('notes.json');
  if (Object.keys(explanations).length!==run.data.length ||
      !run.data.every(r=>Object.hasOwn(explanations,r.id) && explanations[r.id])) throw Error('Missing review note');
  return {...run,sources,explanations,startupMs:input.startupMs,score:observed(run,key,input.baseline)};
}

export function html(run) {
  const data=JSON.stringify(run).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  const code='const cell = '+cell.toString()+';\n'+[saveProgress,resume,table].map(f=>f.toString()).join('\n')+'\n'+read('client.js');
  return read('frame.html')
    .replace('@@STYLE@@',()=>read('style.css'))
    .replace('@@LOGIC@@',()=>code)
    .replace('@@STUDY@@',()=>run.score?read('study.html'):'')
    .replace('@@RUN@@',()=>data);
}

export function files(run) {
  const out={'index.html':html(run), 'review.csv':table(run)};
  if (run.score) {
    const {started, elapsedMs, startupMs, sourceSha256, traceSha256}=run;
    out['results.json']=JSON.stringify({started,elapsedMs,startupMs,sourceSha256,traceSha256,
      limit,...run.score},null,2)+'\n';
  }
  return out;
}

export function deliver(source,destination) {
  const run=queue(source);
  const out=files(run);
  mkdirSync(destination);
  for(const [name,s] of Object.entries(out)) writeFileSync(join(destination,name),s,{flag:'wx'});
  return run;
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  if (args.length!==2) throw Error('Use node updates/field/queue.mjs --example|RUN_FOLDER NEW_FOLDER');
  const run=deliver(...args);
  console.log('Verified',run.data.length,'items from',run.priority.length,'sources.');
  if (run.score) {
    console.log('Exact pairs, including the original statement',run.score.tests);
    for(const mode of ['priority','newest']) console.log(mode,run.score.budgets[mode][limit-1]);
  }
  console.log('Open index.html locally. The CSV lists every item in review order.');
}
