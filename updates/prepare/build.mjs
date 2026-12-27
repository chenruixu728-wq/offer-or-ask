// Assemble a static file that works from disk. Use the exact planner the CLI imports.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {validate} from './model.mjs';

const source=path=>new URL(path,import.meta.url);
const read=path=>readFileSync(source(path),'utf8').replaceAll('\r\n','\n');
const standalone=(path,header)=>{
  const text=read(path);
  assert.ok(text.includes(header));
  const body=text.replace(header,'').replaceAll('export function ','function ');
  assert.doesNotMatch(body,/^(?:export|import) /m);
  return body;
};
export function page(){
  const examples=['../since/later.json','../watch/fourth.json'].map(path=>validate(JSON.parse(read(path))));
  const input=JSON.stringify(examples).replaceAll('<','\\u003c');
  const library=JSON.parse(read('practice/fixtures.json'));
  const evidence=JSON.parse(read('practice/results.json'));
  Object.values(library).forEach(validate);
  const practice=JSON.stringify({library,runs:evidence.launches.map(l=>({
    calls:l.data.calls,rows:l.results,targets:l.data.targets
  }))}).replaceAll('<','\\u003c');
  const script=[
    "'use strict';",
    '(()=>{',
    standalone('model.mjs',"import {partition} from '../since/plan.mjs';"),
    'const tasks=validate;',
    standalone('../since/plan.mjs',"import { tasks } from '../input.mjs';"),
    'const examples='+input+';',
    'const practice='+practice+';',
    read('client.js'),
    '})();'
  ].join('\n');
  assert.doesNotMatch(script,/<\/script/i);
  return read('template.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*PROGRAM*/',()=>script);
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const html=page();
  if(process.argv[2]==='--check')assert.ok(read('index.html')===html,'Rebuild the list editor');
  else writeFileSync(source('index.html'),html);
  console.log('List editor',Buffer.byteLength(html),'bytes');
}
