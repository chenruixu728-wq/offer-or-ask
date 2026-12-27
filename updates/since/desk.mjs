import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as equal } from 'node:util';
import { digest, tasks } from '../input.mjs';
import { makeDesk } from '../review/desk.mjs';
import { resume, saveProgress } from '../field/export.mjs';
import { checkedPlan, combine, compareFull } from './compare.mjs';
import { spreadsheet } from './export.mjs';

const here=fileURLToPath(new URL('./',import.meta.url));
const read=name=>readFileSync(join(here,name),'utf8');
const load=name=>JSON.parse(read(name));
const python=process.env.SPARK_PYTHON || (process.platform==='win32'?'python':'python3');
const fmt=v=>JSON.stringify(v,null,2)+'\n';
const emit=(path,value)=>writeFileSync(path,value,{flag:'wx'});

function checked(...args) {
  const p=spawnSync(python,['-I','-B','-X','utf8',join(here,'proof_since.py'),...args],
    {encoding:'utf8',windowsHide:true,maxBuffer:24<<20});
  if (p.error) throw p.error;
  if (p.status!==0) throw Error('Could not verify the original local delivery.\n'+p.stderr);
  return JSON.parse(p.stdout);
}
export function readRun(name) { return checked('--delivery',resolve(name)); }

export function example() {
  const {earlier,delta,later}=checked('--example');
  const references=load('key.json');
  const plan=checkedPlan(earlier.notes,later.notes);
  if (!equal(plan.delta,delta.notes)) throw Error('Unexpected example subset.');
  const seeded=saveProgress(earlier,new Map(Object.entries(references.earlier)));
  const report=combine(earlier,later.notes,delta,seeded);
  return {...report,study:{references,notes:load('notes.json'),proof:load('plan.json'),
    audit:compareFull(report,later,references)}};
}

export function html(report) {
  const data=JSON.stringify(report).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  const trail=!!report.study?.trail;
  const code=read('export.mjs').replace(/^export /gm,'')+'\n'+read('client.js')+
    (trail?'\n'+read('../watch/trail.js'):'');
  if (/<\/script/i.test(code)) throw Error('Unexpected script boundary.');
  const fields={
    TITLE:report.watch?'Watch list':'Since the last check',
    GUIDE:read(report.watch?'../watch/guide.html':'guide.html').trimEnd(),
    LABEL:report.watch?'Check '+report.watch.number:'Two snapshots',
    PRIVACY:trail?'The four checks use public examples.':'The page compares two supplied snapshots.',
    CASES:trail?'<nav id="caseLinks" aria-label="Example tasks"></nav>\n  ':'',
    HISTORY:trail?'<div id="past" hidden><div id="moments" role="group" aria-label="Inspect checks for this task"></div><div id="archive" role="region" aria-label="Historical record" hidden></div></div>\n      ':'',
    CSS:read('style.css')+(trail?'\n'+read('../watch/trail.css'):''),
    REPORT:data,CODE:code
  };
  // Replace only tokens from the template. A message may itself contain @@CODE@@.
  return read('frame.html').replace(/@@([A-Z]+)@@/g,(_,name)=>{
    if (!Object.hasOwn(fields,name)) throw Error('Unknown page field '+name);
    return fields[name];
  });
}

export function output(report) {
  return {'index.html':html(report),'changes.csv':spreadsheet(report),
    'sources.json':fmt({version:report.version,signature:report.signature,origins:report.origins,rows:
      report.rows.map(({id,kind,origin,fields,before,after,returnedFrom,decidedAt})=>({id,kind,origin,fields,
        beforeCheck:before?.readAt,afterCheck:after?.readAt,returnedFrom,decidedAt})),watch:report.watch})};
}

function deliver(report,dir) {
  const files=output(report);
  mkdirSync(dir);
  for (const [name,data] of Object.entries(files)) emit(join(dir,name),data);
  console.log('Open index.html locally.',report.rows.length,'rows including removals.');
  console.log('New Spark calls in the changed batch',report.origins.delta?.calls??0);
}
export function selected(path) {
  const st=lstatSync(path);
  if (!st.isFile() || st.size>(2<<20)) throw Error('Choose a regular JSON file up to 2 MiB.');
  const raw=readFileSync(path);
  return {data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)),sha:digest(raw)};
}

export async function update(mode,source,input,directory,previous,prepared) {
  const earlier=readRun(source), later=selected(input), saved=previous?selected(previous):undefined;
  if (saved) resume(makeDesk(earlier),saved.data);
  const {delta}=checkedPlan(earlier.notes,later.data);
  const current=()=>{
    if (selected(input).sha!==later.sha || (saved && selected(previous).sha!==saved.sha))
      throw Error('Input or prior choices changed. Check both files before continuing.');
  };
  if (mode==='merge') {
    const changed=prepared==='-' ? null : readRun(prepared);
    current();
    return deliver(combine(earlier,later.data,changed,saved?.data),directory);
  }
  if (mode!=='plan' && mode!=='live') throw Error('Expected plan, live or merge.');
  if (delta.length && tasks(delta).every(t=>t.id.startsWith('-')))
    throw Error('Include at least one changed target ID without a leading hyphen for the Harness CSV check.');
  mkdirSync(directory);
  const ready=join(directory,'delta.json'), changedDir=join(directory,'changed');
  if (delta.length) emit(ready,fmt(delta));
  console.log('Changed targets',delta.length?tasks(delta).length:0,'of',tasks(later.data).length);
  if (mode==='plan') return;
  let changed=null;
  if (delta.length) {
    const { run }=await import('../infer.mjs');
    const { deliver:execute, negativeTests }=await import('../delivery.mjs');
    current();
    if (!equal(selected(ready).data,delta)) throw Error('Changed subset was edited.');
    await run(ready,changedDir,'anchor');
    await execute(changedDir);
    await negativeTests(changedDir);
    changed=readRun(changedDir);
  }
  current();
  const check=readRun(source);
  if (!equal(check,earlier)) throw Error('The earlier delivery changed during this run.');
  deliver(combine(earlier,later.data,changed,saved?.data),join(directory,'review'));
}

async function main(args) {
  const [op,...a]=args;
  if (op==='--example' && a.length===1) return deliver(example(),a[0]);
  if ((op==='live' || op==='plan') && [3,4].includes(a.length)) return update(op,...a);
  if (op==='merge' && [4,5].includes(a.length)) return update(op,a[0],a[1],a[3],a[4],a[2]);
  throw Error(['node updates/since/desk.mjs --example NEW_FOLDER',
    'node updates/since/desk.mjs plan|live EARLIER_FOLDER LATER.json NEW_FOLDER [FIELD_CHOICES.json]',
    'node updates/since/desk.mjs merge EARLIER_FOLDER LATER.json CHANGED_FOLDER_OR_- NEW_FOLDER [FIELD_CHOICES.json]'].join('\n'));
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
