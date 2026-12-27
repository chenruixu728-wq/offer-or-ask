import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {first,advance} from '../watch/state.mjs';
import {summary,writeInput} from './model.mjs';
const file=f=>fileURLToPath(new URL('./practice/'+f,import.meta.url));
const read=f=>JSON.parse(readFileSync(file(f),'utf8'));
const python=process.env.SPARK_PYTHON || (process.platform==='win32'?'python':'python3');

test('three browser lists lead to two verified Harness deliveries and one offline removal',t=>{
  const work=mkdtempSync(join(tmpdir(),'offer-editor-'));
  t.after(()=>rmSync(work,{recursive:true,force:true}));
  const result=spawnSync(python,['-B','-I','-X','utf8',file('replay.py'),join(work,'review')],
    {encoding:'utf8',windowsHide:true});
  if(result.error)throw result.error;
  assert.equal(result.status,0,result.stderr);
  const records=JSON.parse(result.stdout);
  const fixtures=read('fixtures.json'), expected=read('results.json');
  const a=first(records.first);
  const b=advance(a,fixtures.next,records.change);
  const c=advance(b,fixtures.removed,null);
  const states=[a,b,c];
  const files=[fixtures.first,fixtures.next,fixtures.removed];
  assert.equal(c.record.id,expected.last);
  assert.equal(c.record.launch,null);
  assert.equal(c.readers.get('T03'),2);
  assert.equal(c.readers.size,1);
  for(const [i,state] of states.entries()){
    const s=summary(files[i-1]||[],files[i]);
    assert.equal(s.calls,[6,2,0][i]);
    assert.deepEqual(state.current.notes,files[i]);
    if(i>0) assert.deepEqual({
      check:i+1,targets:s.count,changed:s.fresh,calls:s.calls,removed:s.removed
    },expected.plans[i-1]);
    if(i===2)continue;
    assert.deepEqual(state.record.launch,expected.launches[i].data);
    const path=join(work,'review',i?'change':'first');
    const audit=JSON.parse(readFileSync(join(path,'audit.json'),'utf8'));
    assert.deepEqual(audit.rows.map(({id,effect,line,forward,reverse,next_check})=>
      ({id,effect,line,forward,reverse,next_check})),expected.launches[i].results);
    assert.ok(audit.rows.every(r=>r.practice));
    assert.equal(readFileSync(join(path,'bulletins.json'),'utf8'),writeInput(i?[fixtures.next[1]]:fixtures.first));
  }
  const prior=expected.launches[0].results;
  assert.deepEqual(prior.map(r=>[r.effect,r.line,r.next_check]),[
    ['open',1,'practice'],['open',2,'practice'],['open',1,'writer']
  ]);
  assert.equal(expected.launches[1].results[0].effect,'taken');
});
