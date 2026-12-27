import {spawnSync} from 'node:child_process';
import {readFileSync, mkdtempSync, rmSync, mkdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, basename, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {saveProgress} from '../field/export.mjs';
import {compareFull} from '../since/compare.mjs';
import {progress} from '../since/export.mjs';
import {output} from '../since/desk.mjs';
import {advance,first} from './state.mjs';

const here=fileURLToPath(new URL('.',import.meta.url));
const read=name=>JSON.parse(readFileSync(join(here,name),'utf8'));
const python=process.env.SPARK_PYTHON || (process.platform==='win32'?'python':'python3');

export function restore(newFolder) {
  const child=spawnSync(python,['-B','-I','-X','utf8',join(here,'record.py'),'--replay',newFolder],
    {encoding:'utf8',maxBuffer:24<<20,windowsHide:true});
  if (child.error) throw child.error;
  if (child.status!==0) throw Error('Could not replay the original runs.\n'+child.stderr);
  return JSON.parse(child.stdout);
}

export function scenario({earlier,delta,batch,fourth}) {
  const original=read('../since/key.json');
  const secondList=read('../since/later.json');
  const a=first(earlier);
  const firstChoices=saveProgress(earlier,new Map(Object.entries(original.earlier)));
  const b=advance(a,secondList,delta,firstChoices);
  const nextChoices=progress(b.report,new Map(
    ['P33','P35','P36','P13'].map(id=>[id,original.later[id]])));
  const c=advance(b,secondList,null,nextChoices);
  const d=advance(c,fourth.notes,batch);
  const references={earlier:original.later,later:read('expected.json').reference};
  const audit=compareFull(d.report,fourth,references);
  // Only the historical example includes old messages beyond the last pair.
  const trail=[a,b,c,d].map(({record,current,readers,decisions},i)=>{
    const byId=new Map(current.notes.map(n=>[n.id,n]));
    const override=i===0?firstChoices.decisions:i===1?nextChoices.choices:[];
    const choices=new Map([...decisions].map(([id,v])=>[id,v.pair]));
    for (const [id,status,line] of override) choices.set(id,[status,line]);
    return {number:record.number,items:current.rows.map(row=>{
      const {id,group,effect,line}=row;
      const {at,url,lines,role}=byId.get(group);
      return {id,at,url,lines,role,effect,line,readAt:readers.get(id),choice:choices.get(id)??null};
    })};
  });
  const notes={
    Desktop:{samePoster:true,role:'publisher',note:'The project author requests credit for an idea. Neither of the two volunteer tasks is discussed.'},
    Tutorial:{samePoster:false,role:'other',note:'A different participant asks how a payout would work. The new comment does not offer or award the task.'}
  };
  const report={...d.report,study:{references,notes,trail,audit}};
  return {states:[a,b,c,d],report,firstChoices,nextChoices};
}

export function example() {
  const parent=resolve(tmpdir()), temp=mkdtempSync(join(parent,'spark-history-'));
  try {
    return scenario(restore(join(temp,'verified'))).report;
  } finally {
    if (dirname(temp)===parent && basename(temp).startsWith('spark-history-')) rmSync(temp,{recursive:true});
  }
}

export function files() {
  const report=example();
  return {...output(report),'comparison.json':JSON.stringify(report.study.audit,null,2)+'\n'};
}

function run([verb,dir,...rest]) {
  if (rest.length || (verb!=='--write' && verb!=='--check') || (verb==='--write' && !dir))
    throw Error('Use --check [FOLDER] or --write NEW_FOLDER');
  const out=dir?resolve(dir):here;
  const all=files();
  if (verb==='--write') mkdirSync(out);
  for (const [name,data] of Object.entries(all)) {
    if (verb==='--write') writeFileSync(join(out,name),data,{flag:'wx'});
    else if (!readFileSync(join(out,name)).equals(Buffer.from(data))) throw Error('Output differs: '+name);
  }
  const result=JSON.parse(all['comparison.json']);
  console.log(Object.keys(all).length,'files ·',result.differences.length,'differences with a full refresh');
  console.log('Exact',result.incremental.exact.length,'· held',result.incremental.held.length,
    '· wrong agreements',result.incremental.wrong.length);
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) run(process.argv.slice(2));
