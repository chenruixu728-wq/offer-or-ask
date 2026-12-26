import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, readFileSync, writeFileSync, rmSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { checked, deliver, csv, page, cell, withKey, measure } from '../review/desk.mjs';
import { conflicts, examine } from '../review/conflicts.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=name=>readFileSync(join(root,name),'utf8');
const sample=checked('--example');
const earlier=checked(join(root,'challenge'));
const demo=checked(join(root,'demo'));
const marked=withKey(sample);
const IDs=(set,state)=>set.data.filter(r=>r.state===state).map(r=>r.id);

test('the original desk and known mistakes stay separate from the new check',()=>{
  assert.deepEqual(IDs(demo,'look'),[]);
  assert.deepEqual(IDs(earlier,'look'),['H14','H19']);
  const states=measure(earlier,JSON.parse(file('tests/fresh-key.json')));
  assert.deepEqual([states.correct.length,states.held.length,states.caught.length,states.cost.length],[24,6,2,0]);
  for (const set of [demo,earlier]) {
    const before=JSON.parse(file((set===demo?'demo':'challenge')+'/audit.json')).rows;
    assert.deepEqual(set.data.map(r=>[r.id,r.route,r.effect,r.line]),before.map(r=>[r.id,r.next_check,r.effect,r.line]));
  }
});
test('the new record recreates the measured cost and the missed error',()=>{
  assert.equal(sample.key,undefined);
  assert.equal(sample.notes.length,12);
  assert.equal(sample.notes.filter(n=>n.url).length,2);
  assert.equal(sample.data.length,48);
  assert.deepEqual(IDs(sample,'look'),['R07','R16','R18','R37']);
  assert.deepEqual(IDs(sample,'held'),['R01','R08','R12','R13','R15','R26','R30','R32','R34','R39','R46']);
  const m=marked.evaluation;
  assert.equal(m.correct.length,32);
  assert.deepEqual(m.wrong,['R14']);
  assert.deepEqual(m.caught,IDs(sample,'look'));
  assert.deepEqual(m.cost,[]);
  assert.equal(sample.data.filter(x=>x.route==='invalid').length,7);
  assert.equal(sample.data.filter(x=>x.route==='disagree').length,4);
  assert.throws(()=>measure(sample,{}),/counts/);
});
test('the saved English desk and CSV exactly match the verified evidence',()=>{
  assert.equal(page(marked),file('review/index.html'));
  assert.equal(csv(marked),file('review/review.csv'));
  assert.doesNotMatch(page(marked),/\p{Script=Han}/u);
  assert.doesNotMatch(page(sample),/"key":\{"R01"/);
  assert.ok(!csv(marked).includes('Sample key'));
});
test('the check only raises questions, including exact-name, closure and sibling conflicts',()=>{
  const b={lines:['No more bids for the Red map.','Please send a quote for the Blue map.'],
    targets:[{id:'A',focus:'Blue map'},{id:'B',focus:'Red map'}]};
  const run=(effect,line)=>conflicts({...b.targets[0],effect,line},b);
  assert.deepEqual(run('absent',0),['named']);
  assert.deepEqual(run('open',1),['sibling','closure']);
  assert.deepEqual(run('wait',2),['invitation']);
  assert.deepEqual(run(null,null),[]);
  b.lines[1]='If the permit arrives, please send a quote for the Blue map.';
  assert.deepEqual(run('wait',2),[]);
  b.lines[1]='We cannot accept pitches until we have the permit.';
  assert.deepEqual(run('wait',2),[]);
  b.lines[1]='We invite quotes for Blue and Red map variants.';
  assert.deepEqual(run('open',2),[]);
});
test('a different speaker, work item, order or sentence invalidates a paired review',()=>{
  const notes=JSON.parse(file('challenge/bulletins.json'));
  const rows=JSON.parse(file('challenge/audit.json')).rows;
  for (const field of ['source','group','as_of_utc','focus','id','source_role']) {
    const changed=structuredClone(rows);changed[0][field]=rows[0][field]==='other'?'publisher':'other';
    assert.throws(()=>examine(notes,changed),/do not match/);
  }
  const changed=structuredClone(rows);changed.find(r=>r.line>0).source_sentence='Edited';
  assert.throws(()=>examine(notes,changed),/do not match/);
  assert.throws(()=>examine(notes,rows.slice(1)),/do not match/);
  assert.throws(()=>examine(notes,[...rows,rows[0]]),/extra/);
});
test('changed delivery, receipt, HTML or control files cannot start a review',()=>{
  const temp=mkdtempSync(join(tmpdir(),'paired-'));
  try {
    const src=join(temp,'input'), dest=join(temp,'result');
    cpSync(join(root,'challenge'),src,{recursive:true});
    for (const [name,tamper] of [
      ['bulletins.json',x=>x+' '],['trace.json',x=>x+' '],
      ['audit.json',x=>x.replace('H01','H99')],['queue.csv',x=>x.replace('H01','H99')],
      ['updates.html',x=>x+'<!--changed-->'],['receipt.json',x=>x.replace('queue.csv passed','unchecked')],
      ['controls.json',x=>x.replace('rejected','unchecked')]]) {
      const path=join(src,name),prev=readFileSync(path,'utf8');
      const altered=tamper(prev);assert.notEqual(altered,prev);
      writeFileSync(path,altered);
      assert.throws(()=>deliver(src,dest),/Could not verify/);
      assert.ok(!existsSync(dest));
      writeFileSync(path,prev);
    }
    const copy=deliver(src,dest);
    assert.equal(copy.key,undefined);
    assert.equal(copy.data.length,32);
    assert.throws(()=>deliver(src,dest),/EEXIST/);
    assert.equal(readFileSync(join(dest,'review.csv'),'utf8'),csv(copy));
  } finally {rmSync(temp,{recursive:true,force:true});}
});
test('untrusted note text does not become markup or a spreadsheet formula',()=>{
  for (const prefix of ['=','+','-','@','\uff1d','\uff0b','\uff0d','\uff20'])
    assert.ok(cell('  '+prefix+'x').startsWith('"\''));
  assert.equal(cell('a,"b"'),'"a,""b"""');
  const changed=structuredClone(sample);
  const payload='</script><img src=x onerror="bad()">';
  changed.notes[0].lines[0]=payload;
  changed.data[0].focus='=5+5';
  assert.ok(!page(changed).includes(payload));
  assert.ok(csv(changed).includes('"\'=5+5"'));
  const entry=new Map([['R14',['taken',1]]]);
  const line=csv(marked,entry).split('\r\n').find(s=>s.startsWith('"R14"'));
  assert.ok(line.includes('"open","1"')&&line.includes('"taken","1"'));
  assert.equal(csv(marked),file('review/review.csv'));
});
