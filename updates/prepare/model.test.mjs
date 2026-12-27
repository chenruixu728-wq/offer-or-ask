import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Buffer} from 'node:buffer';
import {tasks} from '../input.mjs';
import {checkedPlan} from '../since/compare.mjs';
import {page} from './build.mjs';
import {combine,validate,readInput,writeInput,canonicalTime,nextId,summary} from './model.mjs';

const local=f=>readFileSync(new URL(f,import.meta.url));
const earlier=readInput(local('../since/earlier.json'));
const second=readInput(local('../since/later.json'));
const fourth=readInput(local('../watch/fourth.json'));
const item=(id='M01',a='T01')=>({id,at:'2026-11-02T05:40:00Z',role:'other',url:'',
  lines:['A contributor asks to try the task.','The contributor asks about payment.'],
  targets:[{id:a,focus:'A diagram for the manual'}]});
const copy=structuredClone;
const compare=(a,b)=>{
  const expected=checkedPlan(a,b);
  const s=summary(a,b);
  assert.deepEqual(s.rows,expected.rows);
  assert.equal(s.count,tasks(b).length);
  assert.equal(s.calls,expected.delta.length?tasks(expected.delta).length*2:0);
  assert.deepEqual(s.fresh,expected.delta.flatMap(n=>n.targets.map(t=>t.id)));
  assert.equal(s.removed.length+s.reuse.length+s.fresh.filter(id=>a.some(n=>n.targets.some(t=>t.id===id))).length,tasks(a).length);
};

test('offline page includes the same planner and the two saved lists',()=>{
  const html=page();
  assert.equal(local('index.html').toString('utf8').replaceAll('\r\n','\n')===html,true);
  assert.doesNotMatch(html,/(?:\bfetch\(|\blocalStorage\b|\bsessionStorage\b|<script\s+src|<form\s+action)/);
  assert.match(html,/connect-src 'none'/);
  assert.equal(html.match(/<script>/g).length,1);
  assert.deepEqual(readInput(Buffer.from(writeInput(fourth))),fourth);
  assert.equal(writeInput(fourth),local('../watch/fourth.json').toString('utf8').replaceAll('\r\n','\n'));
});

test('estimated calls match the recorded checks and the actual CLI partition',()=>{
  const checks=[[[],earlier,40],[earlier,second,24],[second,second,0],[second,fourth,8]];
  for(const [a,b,calls] of checks){
    if(a.length)compare(a,b);
    assert.equal(summary(a,b).calls,calls);
  }
  const s=summary(second,fourth);
  assert.deepEqual(s.fresh,['P35','P36','P13','P32']);
  assert.equal(s.reuse.length,19);
  assert.equal(s.removed.length,0);
  assert.deepEqual(s.rows.filter(r=>r.kind==='participant').map(r=>r.id),['P13']);
});

test('unchanged task IDs survive reordering, shared messages and partial removal',()=>{
  const n=item();
  n.targets.push({id:'T02',focus:'A photograph'});
  const m=item('M02','T03');
  const p=[n,m];
  const q=[m,{...n,targets:[n.targets[1],n.targets[0]]}];
  compare(p,q);
  assert.equal(summary(p,q).calls,0);
  const a=[m,{...n,targets:[n.targets[1]]}];
  compare(p,a);
  assert.deepEqual(summary(p,a).removed,['T01']);
  assert.equal(summary(p,a).calls,0);
  assert.equal(summary(a,p).calls,2);
  assert.deepEqual(summary(p,[]).removed,['T01','T02','T03']);
  assert.throws(()=>writeInput([]));
});

test('changing each field on the full sample gives the CLI plan',()=>{
  let count=0;
  for(const [i,n] of fourth.entries()){
    for(const edit of [
      b=>b.id='Moved_'+i,
      b=>b.url='',
      b=>b.at='2001-01-01T00:00:00Z',
      b=>b.lines.reverse(),
      b=>b.targets[0].focus='A revised question',
      b=>b.targets[0].id='Different_'+i,
      (b,notes)=>notes.filter(q=>q.url===b.url).forEach(q=>q.role=n.role==='other'?'publisher':'other')
    ]){
      const after=copy(fourth);
      edit(after[i],after);
      compare(fourth,after);
      count++;
    }
    compare(fourth,fourth.filter((_,j)=>i!==j));
    count++;
  }
  assert.equal(count,152);
});

test('input needs valid UTC seconds and the editor normalizes explicit offsets',()=>{
  assert.equal(canonicalTime('2026-11-02 13:40:00+08:00'),item().at);
  assert.equal(canonicalTime('2024-02-29T23:00:00-04:00'),'2024-03-01T03:00:00Z');
  assert.equal(canonicalTime('2026-01-01T00:15:00+05:30'),'2025-12-31T18:45:00Z');
  for(const v of ['2023-02-29T12:00:00Z','2026-10-28T24:00:00Z','0000-01-01T01:00:00Z',
    '2026-01-01 15:00:00-00:00','2026-01-01T01:00:00+03:72','2026-01-01T10:00:00',
    '2026-01-01T10:00Z','9999-12-31T23:59:59-01:00','2026-01-01T11:00:00+14:10'])
    assert.throws(()=>canonicalTime(v));
  assert.throws(()=>validate([{...item(),at:'2026-11-02 13:40:00+08:00'}]));
});

test('a malformed, ambiguous or oversized file never becomes a task list',()=>{
  for(const payload of [Buffer.from([255,255]),Buffer.from('{}'),Buffer.from('invalid'),Buffer.alloc(1048577),
    Buffer.from('{"choices":[]}'),Buffer.from('null')])assert.throws(()=>readInput(payload));
  for(const edit of [
    n=>n.id='task 1', n=>n.id=4,n=>n.id='x'.repeat(33),n=>n.at=null,
    n=>n.role='maybe',n=>n.url='https://github.com/owner/../issues/4',n=>n.url='https://github.com/a/b/issues/55?x=1',
    n=>n.url='http://github.com/a/b/issues/4',n=>n.lines=['A'],n=>n.lines=['A','A'],
    n=>n.lines=['A','B','C','D','E','F','G'],n=>n.lines[0]='Read\u202eforward',n=>n.lines[0]=' A',
    n=>n.lines[0]='😄'.repeat(101),n=>n.lines=Array.from({length:5},(_,i)=>'x'.repeat(340)+i),
    n=>n.targets=[],n=>n.targets[0].id='-x',n=>n.targets[0].focus='x'.repeat(181),
    n=>n.targets[0].focus='\ud801',n=>n.extra=true,n=>n.targets[0].extra=true
  ]){
    const n=item();edit(n);
    assert.throws(()=>writeInput([n]));
  }
  const u='https://github.com/owner/repo/issues/2#issuecomment-32';
  const first={...item(),url:u},other={...item('M02','T02'),url:u,role:'publisher'};
  assert.throws(()=>validate([first,other]),/speaker/);
  assert.throws(()=>validate([item(),item('M02')]),/already used/);
  assert.throws(()=>validate([item(),item('M01','T02')]),/already used/);
});

test('maximum list, byte limits, plain text, stable next IDs and exact export',()=>{
  const notes=Array.from({length:60},(_,i)=>{
    const n=item('m'+i,'t'+i);
    n.targets.push({id:'task'+i,focus:'🧭'.repeat(45)});
    n.lines=['🧭'.repeat(100),'<button>Try me</button>','This is literal text.'];
    return n;
  });
  compare(notes,copy(notes));
  assert.deepEqual(readInput(Buffer.from(writeInput(notes))),notes);
  assert.equal(summary([],notes).calls,240);
  assert.throws(()=>validate([...notes,item()]));
  notes[0].targets.push({id:'last',focus:'A different task'});
  assert.throws(()=>validate(notes));
  assert.equal(nextId('T',[item()],[item('M02','T02')],['T03']),'T04');
  assert.equal(nextId('M',[item('M02')],[]),'M01');
});

test('combining old one-message downloads is atomic and preserves all IDs',()=>{
  const old=[item()],before=copy(old);
  const piece=(a,b)=>Buffer.from(writeInput([item(a,b)]));
  const first=piece('M02','T02'),last=piece('M03','T03');
  const after=combine(old,[first,last]);
  assert.deepEqual(after,[...old,item('M02','T02'),item('M03','T03')]);
  compare(old,after);
  assert.deepEqual(summary(old,after).fresh,['T02','T03']);
  for(const group of [[first,first],[first,Buffer.from('{}')],[first,piece('M03','T01')],
    [first,Buffer.alloc(1048576)],Array(61).fill(first),[]]){
    assert.throws(()=>combine(old,group));
    assert.deepEqual(old,before);
  }
});
