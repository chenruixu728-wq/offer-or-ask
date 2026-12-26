import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tasks,mapAnswer } from '../input.mjs';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const page=read('../page.html');
// Run the exact portable decision code embedded in our checked-in template.
// Do not evaluate a report supplied by someone else.
const source=page.match(/<script id="review-state">([\s\S]*?)<\/script>/)[1];
const {exportChoices,mergeChoices,csvText}=Function(source+'\nreturn {exportChoices,mergeChoices,csvText}')();
const row=(id,c)=>({id,review_key:c.repeat(64)});
const old=[row('A','a'),row('B','b'),row('C','c')];
const recent=[row('A','a'),row('B','d'),row('D','a')];
const next=new Map([['A','check'],['B','ask'],['C','skip']]);
const saved=exportChoices(old,next);
test('restore one choice and retire a changed and a removed record',()=>{
  const result=mergeChoices(recent,new Map(),JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(result.retained,['A']);
  assert.deepEqual(result.stale,['B']);
  assert.deepEqual(result.unknown,['C']);
  assert.deepEqual([...result.decisions],[['A','check']]);
});
test('save no source text or URL',()=>{
  const item={...old[0],focus:'Private text',source:'https://github.com/user/work/issues/1'};
  const result=exportChoices([item],next);
  assert.deepEqual(result.records,[{...old[0],action:'check'}]);
});
test('never overwrite a different local choice on import',()=>{
  const active=new Map([['A','wait']]);
  const result=mergeChoices(old,active,saved);
  assert.deepEqual(result.conflict,['A']);
  assert.equal(result.decisions.get('A'),'wait');
  assert.equal(active.size,1);
});
test('reject malformed, duplicate, out-of-scope and overlong decision files atomically',()=>{
  for(const event of [
    {...saved,format:'different'}, {...saved,records:[...saved.records,...saved.records]},
    {...saved,records:Array(121).fill(saved.records[0])}, {...saved,records:null}, {},
    ...[{action:'start'},{id:'shadow id'},{review_key:'unsigned'},{source:'private'}].map(change=>({
      ...saved,records:[saved.records[1],{...saved.records[0],...change}]
    }))
  ]){
    const stash=new Map([['A','wait']]);
    assert.throws(()=>mergeChoices(old,stash,event),/Invalid decision file/);
    assert.deepEqual([...stash],[['A','wait']]);
  }
});
test('spreadsheet safeguards also apply to files downloaded from the browser',()=>{
  const csv=csvText([{id:'-1',focus:'=1,"hello"',source_sentence:' ＋20',line:2}],new Map([['-1','check']]));
  assert.match(csv,/"'-1","'=1,""hello"""/);
  assert.match(csv,/"' ＋20"/);
  assert.match(csv,/"check"\r\n$/);
  assert.ok(csv.startsWith('\ufeff'));
});
test('map a reversed ordinal exactly once and require a supported citation',()=>{
  assert.equal(mapAnswer('wait 3','stop',4,true).line,2);
  assert.equal(mapAnswer('absent 0','stop',4,true).line,0);
  for(const response of ['open 0','open 5','absent 2','open 1 extra','open 1\nwait 2','open','take 1',null]){
    assert.equal(mapAnswer(response,'stop',4,false).answer,null);
  }
  assert.equal(mapAnswer('open 1','length',2,false).line,null);
});
test('check dates, source syntax, statement limits and unique IDs before inference',()=>{
  const items=JSON.parse(read('../sample.json'));
  assert.equal(tasks(items).length,25);
  const a=items[0];
  for(const change of [{id:23},{url:'http://localhost'},{url:'https://github.com/../any/issues/3'},
      {role:'official'},{at:'2026-02-30T00:00:00Z'},{lines:['x','x']},{lines:['a','b\nc']},
      {lines:['a','x'.repeat(401)]},{lines:['\ud800','b']},{lines:['a','b','c','d','e','f','g']},
      {targets:[{id:'Z',focus:'hello',extra:true}]}]){
    assert.throws(()=>tasks([{...a,...change}]));
  }
  assert.throws(()=>tasks([a,{...a,id:'X'}]));
  assert.throws(()=>tasks([a,a]));
});
