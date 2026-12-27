// Shared by the local page and the Node tests. Never load model output as input.
import {partition} from '../since/plan.mjs';

const asciiId=/^[A-Za-z0-9_-]{1,32}$/;
const source=/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull)\/[1-9]\d*(?:#(?:issuecomment|discussion_r)-?\d+)?$/;
const forbidden=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u;
const bytes=s=>new TextEncoder().encode(s).byteLength;
function expect(ok,why){if (!ok) throw Error(why);}
function fields(obj,keys,where){
  expect(obj && !Array.isArray(obj) && typeof obj==='object' &&
    Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k)),
    where+' needs exactly these fields: '+keys.join(', ')+'.');
}
function plain(s,limit,where){
  expect(typeof s==='string' && s && s===s.trim() && !forbidden.test(s),
    where+' needs one line of plain text with no spaces at the ends.');
  expect(bytes(s)<=limit,where+' is too long. Limit: '+limit+' UTF-8 bytes.');
}
function identifier(s,seen,where){
  expect(typeof s==='string' && asciiId.test(s),where+' needs 1–32 letters A–Z, digits, dashes or underscores.');
  expect(!seen.has(s),where+' is already used ('+s+'). Keep each ID unique.');
  seen.add(s);
}

// UTC and numeric offsets are explicit. Never fill a missing time from this computer.
export function canonicalTime(raw) {
  const syntax='Use a real date and time with seconds and zone, e.g. 2026-10-28T07:00:00Z.';
  expect(typeof raw==='string',syntax);
  const m=/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d:\d\d)(Z|[+-]\d\d:\d\d)$/.exec(raw);
  expect(m && !m[1].startsWith('0000-'),syntax);
  const utc=m[1]+'T'+m[2]+'Z';
  const wall=new Date(utc);
  expect(Number.isFinite(+wall) && wall.toISOString().replace('.000Z','Z')===utc,syntax);
  let minute=0;
  if(m[3]!=='Z'){
    const h=Number(m[3].slice(1,3)),n=Number(m[3].slice(-2));
    expect(h<=14 && n<60 && (h<14 || n===0) && m[3]!=='-00:00',syntax);
    minute=(h*60+n)*(m[3][0]==='+'?1:-1);
  }
  const z=new Date(+wall-minute*60000);
  expect(z.getUTCFullYear()>0 && z.getUTCFullYear()<=9999,syntax);
  return z.toISOString().replace('.000Z','Z');
}

export function validate(notes) {
  expect(Array.isArray(notes) && notes.length && notes.length<=60,
    'Choose a list of 1–60 messages. Use the input list, not saved review decisions.');
  const groups=new Set(),ids=new Set(),roles=new Map();
  for(const [i,n] of notes.entries()){
    const at='Message '+(i+1);
    fields(n,['id','at','url','role','lines','targets'],at);
    identifier(n.id,groups,at+' ID');
    const name='Message '+n.id;
    expect(['other','publisher'].includes(n.role),name+' needs a speaker label.');
    expect(typeof n.url==='string' && (n.url==='' ||
      (n.url.length<=350 && source.test(n.url) && new URL(n.url).href===n.url)),
      name+' needs a GitHub issue, pull request or comment link. Leave blank for practice.');
    if(n.url){
      expect(!roles.has(n.url) || roles.get(n.url)===n.role,
        name+' gives the same source link a different speaker. Check both labels.');
      roles.set(n.url,n.role);
    }
    let ok=false;
    try{ok=canonicalTime(n.at)===n.at;}catch{}
    expect(ok,name+' needs an exact UTC timestamp such as 2026-10-28T07:00:00Z.');
    expect(Array.isArray(n.lines) && n.lines.length>=2 && n.lines.length<=6 &&
      new Set(n.lines).size===n.lines.length,name+' needs 2–6 different statements, one per line.');
    n.lines.forEach((s,j)=>plain(s,400,name+', line '+(j+1)));
    expect(bytes(n.lines.join(''))<=1600,name+' exceeds 1,600 bytes of statements.');
    expect(Array.isArray(n.targets) && n.targets.length,name+' needs at least one task.');
    for(const [j,t] of n.targets.entries()){
      const item=name+', task '+(j+1);
      fields(t,['id','focus'],item);
      identifier(t.id,ids,item+' ID');
      expect(!t.id.startsWith('-'),'Start task '+t.id+' without a dash so it can run alone in a later CSV check.');
      plain(t.focus,180,'Task '+t.id);
    }
    expect(ids.size<=120,'Use no more than 120 tasks per list.');
  }
  return notes;
}

export function readInput(data) {
  expect(data instanceof Uint8Array && data.byteLength<=1048576,'Use a list up to 1 MiB.');
  let list;
  try{list=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));}
  catch{throw Error('Could not read a UTF-8 JSON list. Your previous list is intact.');}
  return validate(list);
}

export function nextId(prefix,previous,current,extra=[]) {
  const notes=previous.concat(current);
  const used=new Set([...(prefix==='M'?notes:notes.flatMap(n=>n.targets)).map(n=>n.id),...extra]);
  for(let i=1;i<=used.size+1;i++){
    const name=prefix+String(i).padStart(2,'0');
    if(!used.has(name))return name;
  }
}

export function summary(previous,current) {
  if(previous.length)validate(previous);
  if(current.length)validate(current);
  const targets=messages=>messages.flatMap(n=>n.targets);
  let rows;
  if(previous.length && current.length){
    rows=partition(previous,current).rows;
  }else{
    rows=targets(current.length?current:previous).map(t=>({
      id:t.id,kind:current.length?'added':'removed',origin:current.length?'delta':null,fields:[]
    }));
  }
  const fresh=rows.filter(r=>r.origin==='delta').map(r=>r.id);
  const reuse=rows.filter(r=>r.origin==='earlier').map(r=>r.id);
  const removed=rows.filter(r=>r.origin===null).map(r=>r.id);
  return {rows,fresh,reuse,removed,calls:2*fresh.length,count:fresh.length+reuse.length};
}

export function writeInput(notes) {
  return JSON.stringify(validate(notes),null,2)+'\n';
}

export function combine(notes,files) {
  expect(Array.isArray(files) && files.length>0 && files.length<=60,'Choose 1–60 JSON files.');
  expect(files.reduce((sum,file)=>sum+file.byteLength,0)<=1048576,'Choose at most 1 MiB of JSON at a time.');
  const appended=files.flatMap(data=>readInput(data));
  return validate([...notes,...appended]);
}
