// Append-only local folders. Never treat a generated page or CSV as a model run.
import {existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual as equal} from 'node:util';
import {tasks} from '../input.mjs';
import {checkedPlan} from '../since/compare.mjs';
import {output, readRun, selected} from '../since/desk.mjs';
import {advance, first, previousChoices} from './state.mjs';

const originals=['bulletins.json','trace.json','receipt.json','controls.json','audit.json','updates.html','queue.csv'];
const numberOf=n=>String(n).padStart(4,'0');
const format=value=>JSON.stringify(value,null,2)+'\n';
const put=(path,data)=>writeFileSync(path,data,{flag:'wx'});
const requireThat=(ok,message)=>{if (!ok) throw Error(message);};

function directory(path) {
  const st=lstatSync(path);
  requireThat(st.isDirectory() && !st.isSymbolicLink(),'Choose an ordinary local directory.');
  return realpathSync(path);
}

function bytes(path,limit=8<<20) {
  const st=lstatSync(path);
  requireThat(st.isFile() && st.size<=limit,'Missing, linked or oversized file: '+basename(path));
  const b=readFileSync(path);
  requireThat(b.length<=limit,'File changed during read.');
  return b;
}

function keepRun(source, destination) {
  const root=directory(source);
  mkdirSync(destination);
  for (const name of originals) put(join(destination,name),bytes(join(root,name)));
  return readRun(destination);
}

// Reserve a fresh staging directory. Only our private staging tree can be removed.
async function stage(parent,work) {
  const base=directory(parent);
  const temp=mkdtempSync(join(base,'.spark-check-'));
  try {
    return await work(temp);
  } finally {
    if (dirname(temp)===base && /^\.spark-check-[A-Za-z0-9]{6}$/.test(basename(temp)) && existsSync(temp) && directory(temp)===temp)
      rmSync(temp,{recursive:true});
  }
}

function publish(temp, target) {
  requireThat(!existsSync(target),'Choose a new destination. Existing checks are never replaced.');
  renameSync(temp,target);
}

function emit(state, dir) {
  if (state.report) {
    const review=join(dir,'review');
    mkdirSync(review);
    for (const [name,data] of Object.entries(output(state.report))) put(join(review,name),data);
  }
  put(join(dir,'entry.json'),format(state.record));
}

export async function start(source, destination) {
  const path=resolve(destination);
  requireThat(!existsSync(path),'Choose a new watch folder.');
  return stage(dirname(path),async temp=>{
    const log=join(temp,'watch'), dir=join(log,'0001');
    mkdirSync(log);mkdirSync(dir);
    const state=first(keepRun(source,join(dir,'delivery')));
    emit(state,dir);
    publish(log,path);
    return state;
  });
}

function numbered(root) {
  const names=readdirSync(root).filter(n=>/^\d+$/.test(n)).sort();
  requireThat(names.length && names.every((n,i)=>n===numberOf(i+1)),
    'Missing or unexpected numbered check. Use the original folder.');
  return names;
}

export function inspect(log, expected) {
  const root=directory(log);
  const names=numbered(root);
  let state;
  for (const name of names) {
    const dir=directory(join(root,name));
    const launch=join(dir,'delivery');
    const run=existsSync(launch)?readRun(directory(launch)):null;
    const snapshot=join(dir,'list.json'), saved=join(dir,'prior.json');
    if (state) {
      state=advance(state,selected(snapshot).data,run,existsSync(saved)?selected(saved).data:undefined);
    } else {
      requireThat(run && !existsSync(snapshot) && !existsSync(saved),'Unexpected first check.');
      state=first(run);
    }
    requireThat(bytes(join(dir,'entry.json')).equals(Buffer.from(format(state.record))),
      'Changed check '+name+'. Restore the original entries.');
    if (state.report) {
      const review=directory(join(dir,'review'));
      for (const [file,value] of Object.entries(output(state.report))) {
        requireThat(bytes(join(review,file)).equals(Buffer.from(value)),
          'Changed review at check '+name+' in '+file+'. Use the original files and software version.');
      }
    }
  }
  requireThat(equal(names,numbered(root)),'History changed while checking.');
  if (expected!==undefined) requireThat(expected===state.record.id,'Latest comparison ID does not match.');
  return state;
}

export function preview(log, file, decisions) {
  const state=inspect(log);
  const current=selected(file), chosen=decisions?selected(decisions):undefined;
  previousChoices(state,chosen?.data);
  const {delta,rows}=checkedPlan(state.current.notes,current.data);
  const changed=rows.filter(r=>r.origin==='delta').map(r=>r.id);
  const summary={check:state.record.number+1,targets:tasks(current.data).length,
    changed,calls:changed.length*2,removed:rows.filter(r=>!r.origin).map(r=>r.id)};
  return {state,current,chosen,delta,summary};
}

async function launch(delta, out) {
  requireThat(tasks(delta).some(t=>!t.id.startsWith('-')),
    'At least one changed target ID should start with a letter for the CSV test.');
  const {run}=await import('../infer.mjs');
  const {deliver,negativeTests}=await import('../delivery.mjs');
  const file=join(out,'batch.json'), folder=join(out,'fresh');
  put(file,format(delta));
  await run(file,folder,'anchor');
  await deliver(folder);
  await negativeTests(folder);
  return folder;
}

export async function append(mode, log, file, source, decisions) {
  requireThat(mode==='merge'||mode==='live','Use merge or live.');
  const root=directory(log);
  const {state,current,chosen,delta,summary}=preview(root,file,decisions);
  const target=join(root,numberOf(summary.check));
  requireThat(summary.check<=9999,'Start a new watch folder after 9,999 checks.');
  if (mode==='merge') requireThat(delta.length ? source && source!=='-' : source==='-',
    'Supply a matching changed delivery, or a dash only for a check with no changes.');
  const unchanged=()=>{
    requireThat(selected(file).sha===current.sha && (!chosen || selected(decisions).sha===chosen.sha),
      'Input or choices changed. Check the files before trying again.');
  };
  return stage(root,async temp=>{
    const dir=join(temp,'new');
    mkdirSync(dir);
    put(join(dir,'list.json'),format(current.data));
    if (chosen) put(join(dir,'prior.json'),format(chosen.data));
    let batch=null;
    if (delta.length) {
      unchanged();
      const src=mode==='live'?await launch(delta,temp):source;
      batch=keepRun(src,join(dir,'delivery'));
    }
    const next=advance(state,current.data,batch,chosen?.data);
    emit(next,dir);
    inspect(root,state.record.id);
    unchanged();
    publish(dir,target);
    return next;
  });
}

async function main([op,...args]) {
  let state;
  if (op==='start' && args.length===2) state=await start(...args);
  else if (op==='check' && [1,2].includes(args.length)) state=inspect(...args);
  else if (op==='plan' && [2,3].includes(args.length)) {
    console.log(format(preview(...args).summary));return;
  } else if (op==='live' && [2,3].includes(args.length)) {
    state=await append('live',args[0],args[1],null,args[2]);
  } else if (op==='merge' && [3,4].includes(args.length)) {
    state=await append('merge',...args);
  } else throw Error([
    'node updates/watch/watch.mjs start ORIGINAL_DELIVERY NEW_WATCH_FOLDER',
    'node updates/watch/watch.mjs check WATCH_FOLDER [EXPECTED_LATEST_ID]',
    'node updates/watch/watch.mjs plan|live WATCH_FOLDER CURRENT.json [PREVIOUS_CHOICES.json]',
    'node updates/watch/watch.mjs merge WATCH_FOLDER CURRENT.json BATCH_OR_- [PREVIOUS_CHOICES.json]'
  ].join('\n'));
  const n=state.record.number;
  console.log('Check',n,'| current targets',state.current.rows.length,'| calls in this check',state.record.launch?.calls??0);
  console.log('Latest ID',state.record.id);
  if (n>1) console.log('Open',numberOf(n)+'/review/index.html');
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
