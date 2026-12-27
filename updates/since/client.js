const $=id=>document.getElementById(id);
const report=JSON.parse($('report').textContent);
const previous=new Map(report.earlier.map(n=>[n.id,n]));
const latest=new Map(report.later.map(n=>[n.id,n]));
const examples=report.study;
const choices=new Map();
const lineNames={open:'Inviting work',taken:'Filled or closed',wait:'Waiting',absent:'No statement'};
const node=(tag,value='',cls='')=>{
  const n=document.createElement(tag);
  n.className=cls;
  n.textContent=value;
  return n;
};
const show=(id,value)=>{ $(id).textContent=value; };
const click=(id,fn)=>{ $(id).onclick=fn; };
const visible=(id,ok)=>{ $(id).hidden=!ok; };
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
const plural=(n,s,pl=s+'s')=>n+' '+(n===1?s:pl);
const pretty=d=>new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'});
const label=r=>r.effect ? lineNames[r.effect] : 'On hold';
const position=r=>r.line ? 'Line '+r.line : r.effect==='absent' ? 'No line' : 'Check both reads';
const status=p=>lineNames[p[0]]+(p[1]?' · line '+p[1]:'');
const article=r=>r.after ? latest.get(r.after.group) : previous.get(r.before.group);
const kinds={publisher:'Publisher',participant:'Others',added:'New',same:'Unchanged',removed:'Missing',
  edited:'Edited',older:'Older',replaced:'Replaced'};
const groups=[];
for (const kind of Object.keys(kinds)) {
  const byId=new Map();
  for (const r of report.rows.filter(r=>r.kind===kind)) {
    const note=article(r);
    if (!byId.has(note.id)) byId.set(note.id,{note,kind,items:[]});
    byId.get(note.id).items.push(r);
  }
  groups.push(...byId.values());
}
const replyGroups=groups.filter(g=>['publisher','participant'].includes(g.kind));
const unique=arr=>new Set(arr.map(g=>g.note.url)).size;
const links=unique(replyGroups), marked=unique(replyGroups.filter(g=>g.kind==='publisher'));
const byItem=new Map(groups.flatMap(g=>g.items.map(r=>[r.id,g])));
let shown=groups.slice(), bucket='all', active=null;
const activeGroup=()=>byItem.get(active?.id);
const part=g=>g.note.url?new URL(g.note.url).pathname.split('/').slice(1,3).join('/'):'Local example';
const query=g=>[g.note.id,part(g),...g.note.lines,...g.items.flatMap(r=>[r.id,r.before?.focus,r.after?.focus])].join(' ').toLowerCase();

function intro() {
  show('scope',examples?'Historical exercise · English paraphrases':'Your supplied snapshots · Local comparison');
  show('totals',plural(links,'later comment link')+' · '+marked+' marked as publisher · '+
    plural(report.later.length,'current message'));
  if (report.watch) {
    const total=report.rows.filter(r=>r.after).length;
    show('totals',plural(links,'later comment')+' · '+marked+' marked as publisher · '+
      plural(total,'task')+' in '+plural(report.later.length,'message'));
  }
  const n=report.origins.delta?.targets||0;
  show('usage',n+' of '+report.rows.filter(r=>r.after).length+' current tasks read again or added.');
  if (!n) show('usage','No new model calls needed.');
  if (report.watch) {
    show('scope','Check '+report.watch.number+' · '+(examples?'Public examples':'Supplied list'));
    show('usage',plural(n*2,'new model call')+' · '+plural(report.rows.filter(r=>r.origin==='earlier').length,'retained task'));
    show('result',plural(report.rows.filter(r=>r.carried).length,'earlier choice')+' retained for reference');
  }
  if (examples) {
    const {incremental:i,complete:c}=examples.audit;
    show('usage',report.origins.delta.calls+' new calls · '+c.calls+' for a full refresh');
    show('result',i.exact.length+' exact · '+i.held.length+' held · '+i.wrong.length+' wrong agreements');
  }
}
const unconfirmed=r=>{
  if (r.after?.effect!=='open') return false;
  const note=latest.get(r.after.group);
  return note.role!=='publisher' || !note.url;
};
const belongs=(g,k)=>k==='all' || (k==='unconfirmed' ? g.items.some(unconfirmed) : g.kind===k);
const lead=g=>bucket==='unconfirmed'?g.items.find(unconfirmed):g.items[0];
function chooseFilter(next) {
  bucket=next;
  $('search').value='';
  filter();
}
function filter() {
  const q=$('search').value.trim().toLowerCase();
  shown=groups.filter(g=>belongs(g,bucket) && query(g).includes(q));
  const exact=shown.flatMap(g=>g.items).find(r=>r.id.toLowerCase()===q);
  if (exact) active=exact;
  else if (shown.length && (!shown.includes(activeGroup()) || (bucket==='unconfirmed' && !unconfirmed(active))))
    active=lead(shown[0]);
  if (shown.length) display();
  else { visible('workspace',false); visible('empty',true); list(); }
}
function filters() {
  const items=['all',...Object.keys(kinds)];
  if (report.watch) items.push('unconfirmed');
  for (const key of items) {
    const count=groups.filter(g=>belongs(g,key)).length;
    if (!count) continue;
    const text=key==='all'?'All':key==='unconfirmed'?'Unconfirmed':kinds[key];
    const button=node('button',text+' '+count);
    if (key==='unconfirmed') button.title='Apparent openings with no publisher label or no source link';
    button.id='filter-'+key;
    button.onclick=()=>chooseFilter(key);
    $('filters').append(button);
  }
  $('search').oninput=filter;
}

function list() {
  for (const b of $('filters').children) pressed(b,b.id==='filter-'+bucket);
  const index=shown.indexOf(activeGroup());
  const menu=$('list');
  menu.replaceChildren(...shown.map(g=>{
    const b=node('button','','entry');
    b.id='jump-'+g.items[0].id;
    if (g===activeGroup()) b.setAttribute('aria-current','true');
    const picked=g.items.filter(r=>choices.has(r.id)).length;
    const target=g===activeGroup()?active:lead(g);
    const task=target.after||target.before;
    let sub=(g.items.every(r=>r.returnedFrom)?'Returned to list':names[g.kind])+' · '+pretty(g.note.at);
    const author=examples?.notes[g.note.id];
    if (author?.samePoster && g.kind==='participant') sub='Same writer · '+pretty(g.note.at);
    if (g.items.length>1) sub+=' · '+g.items.length+' tasks';
    b.append(node('span',part(g)),node('b',task.focus),node('span',sub+(picked?' · '+picked+' recorded':'')));
    b.onclick=()=>select(target,true);
    return b;
  }));
  const sel=menu.querySelector('[aria-current]');
  if (sel) {
    const a=sel.getBoundingClientRect(),b=menu.getBoundingClientRect();
    if (a.top<b.top || a.bottom>b.bottom) menu.scrollTop+=a.top-b.top-5;
  }
  show('count',plural(shown.length,'message group')+(bucket==='unconfirmed'?
    ' with an apparent opening. Check the writer or missing source. Other tasks in the same message are included.':
    ' visible. Counts group tasks by message and change.'));
  show('position',index>=0?'Message '+(index+1)+' of '+shown.length:'No results');
  show('reviewed',plural(choices.size,'new decision')+' in this tab');
}
function viewList(open) {
  $('rail').classList.toggle('show',open);
  $('openList').setAttribute('aria-expanded',String(open));
  show('openList',open?'Hide messages':'Browse messages');
  if (open) { list(); $('search').focus(); }
}
click('openList',()=>viewList(!$('rail').classList.contains('show')));
click('hideList',()=>{viewList(false);$('openList').focus();});
function select(row,focus=false) {
  active=row;
  viewList(false);
  display();
  if (focus) {
    $('focus').focus({preventScroll:true});
    const pos=$('workspace').getBoundingClientRect().top;
    if (pos<0 || pos>innerHeight*.46 || matchMedia('(max-width:880px)').matches)
      $('workspace').scrollIntoView({block:'start'});
  }
}
function step(dir) {
  const i=shown.indexOf(activeGroup());
  if (i<0 || !shown.length) return;
  select(lead(shown[(i+dir+shown.length)%shown.length]));
  const top=$('workspace').getBoundingClientRect().top;
  if (top<0 || top>innerHeight*.4) $('workspace').scrollIntoView({block:'start'});
}
click('prev',()=>step(-1)); click('next',()=>step(1));

function card(n,r,now,sameDay) {
  const el=node('article','','card'+(now?' current':''));
  const cap=node('div','','caption');
  const fullTime=sameDay ? ' · '+n.at.slice(11,19)+' UTC' : '';
  const date=node('time',pretty(n.at)+fullTime);date.dateTime=n.at;date.title=n.at;
  cap.append(node('b',now?'Current message':'Earlier message'),date);
  const result=node('div','','reading');
  const uncertain=r.effect==='open' && (n.role!=='publisher' || !n.url);
  result.append(node('span',uncertain?'Reads as open · unconfirmed':label(r),
    'verdict '+(uncertain?'held':r.effect||'held')),node('span',position(r),'micro'));
  const ol=node('ol','','lines');
  n.lines.forEach((s,i)=>{
    const li=node('li','',i+1===r.line ? 'point '+(uncertain?'unconfirmed':r.effect) : '');
    const num=node('b',i+1);num.setAttribute('aria-hidden','true');
    li.append(num,node('span',s));ol.append(li);
  });
  const end=node('div','','source');
  end.append(node('span',n.role==='publisher'?'Marked publisher':'Other participant'));
  if (n.url) {
    const a=node('a',now?'Current source ↗':'Earlier source ↗');
    a.href=n.url;a.target='_blank';a.rel='noopener noreferrer';end.append(a);
  } else end.append(node('span','No link supplied'));
  el.append(cap,result,ol,end);
  return el;
}

function proof(r,title,origin) {
  const box=node('div');
  box.append(node('h4',title));
  for (const [i,[answer,effect,line,stop,ms]] of r.readings.entries()) {
    const raw=effect ? '“'+answer+'”' : 'no usable answer ('+stop+')';
    const extra=effect ? ' → '+(line?'line '+line:'no line') : '';
    box.append(node('p',(i?'Reversed':'Original')+' · '+raw+extra+' · '+ms+' ms'));
  }
  const run=report.watch ? report.origins.byCheck[r.readAt] : report.origins[origin];
  const name=report.watch ? 'check '+r.readAt : origin;
  box.append(node('p','Route · '+r.route+' · '+name+' trace '+run.traceSha256.slice(0,12),'quiet'));
  for (const key of r.flags) box.append(node('p',report.reasons[key]||key,'quiet'));
  return box;
}

function explain(r) {
  const m=article(r), v=r.after;
  const author=examples?.notes[m.id];
  const attribution=$('attribution');
  attribution.replaceChildren();
  visible('attribution',!!author);
  if (author) {
    attribution.append(node('b',author.samePoster?'Same writer':'Different writer'),
      document.createTextNode(' · '+(author.role==='publisher'?'Marked publisher':'Other participant')+
      ' · Source annotation'));
  }
  let title, note;
  if (!v) {
    title='No current record';
    note='The item left the supplied list. Its availability is unknown. No earlier decision is applied.';
  } else if (r.returnedFrom) {
    title='Back on the list after a gap';
    note='Last seen at check '+r.returnedFrom+'. This reading is fresh. No old choice was restored. A return to the list does not mean the task reopened.';
  } else if (r.kind==='older' || r.kind==='replaced') {
    title='Check which source applies';
    note=r.kind==='older'?'The selected message predates the one on file. Check the timeline.':
      'The task, bulletin ID or source thread changed. This may be a different opportunity.';
  } else if (r.kind==='participant' && author?.samePoster) {
    title='The original participant followed up';
    note='The same account wrote both messages. This does not establish a response from the publisher.';
  } else if (r.kind==='same') {
    title='The supplied record is unchanged';
    note='This task uses the earlier trace. There may be messages outside these snapshots.';
  } else if (r.kind==='participant') {
    title=v.effect==='open'?'A participant cannot confirm an opening':'A comment from another participant';
    note='The supplied record does not mark this writer as the publisher. Wait for confirmation before starting work.';
  } else if (v.effect==='absent') {
    title='No statement about this task was identified';
    note='Compare the wording yourself. A message from the project owner may concern something else.';
  } else if (v.state==='held') {
    title='Read the current source';
    note='The two local readings did not produce a usable pair. Do not rely on the older status.';
  } else if (v.effect==='open') {
    title=m.url && m.role==='publisher'?'Read the conditions before you act':'Verify who can invite applicants';
    note='Both reads refer to this specific task. Check restrictions and dates before starting any new work.';
  } else if (v.effect==='taken') {
    title='Check for a closure or assignment';
    note='Both readings suggest this opportunity is no longer open. A different round may still accept people.';
  } else {
    title='The message may still need an answer';
    note='A request or offer of help can be mistaken for a decision. Check the selected line before acting.';
  }
  if (v && r.kind!=='participant' && m.role==='other') {
    note+=' The speaker is a participant. Seek confirmation from the publisher.';
  }
  if (v && !m.url) note+=' There is no source link to verify.';
  if (v?.state==='look') note+=' A separate wording check flagged this reading.';
  if (r.kind==='participant' && v.state==='held') note+=' The model did not produce a usable pair.';
  show('attention',title);show('interpret',note);
  const prior=(examples?'Example decision':'Earlier choice')+(r.decidedAt?' from check '+r.decidedAt:'');
  const task=r.prior ? prior+' · '+status(r.prior)+' · '+(r.carried?'retained for reference':'retired') : '';
  show('carried',task);visible('carried',!!task);
}

function key(r) {
  visible('key',!!examples);
  if (!examples) return;
  const {references,notes}=examples;
  const box=$('example');box.replaceChildren();
  if (r.before) box.append(node('p','Earlier · '+status(references.earlier[r.id])));
  if (r.after) box.append(node('p','Current · '+status(references.later[r.id])));
  const extra=notes[article(r).id];
  if (extra) box.append(node('p',extra.note));
  box.append(node('p','Internal labels by OpenAI Codex. No independent review.','quiet'));
}

function message(id,value,bad=false) {
  show(id,value);
  $(id).classList.toggle('bad',bad);
}
function form(r) {
  visible('judgement',!!r.after);
  show('answer','');
  if (!r.after) return;
  const note=article(r), saved=choices.get(r.id);
  $('line').replaceChildren(new Option('Choose a line',''));
  note.lines.forEach((s,i)=>$('line').append(new Option('Line '+(i+1),String(i+1))));
  $('effect').value=saved?.[0]||'';
  $('line').value=saved?.[1]?String(saved[1]):'';
  $('line').disabled=saved?.[0]==='absent';
  $('remove').disabled=!saved;
  show('chosen',saved ? 'Recorded · '+status(saved) : 'Nothing recorded for this task');
}
function display() {
  const r=active, group=activeGroup();
  visible('empty',false);
  visible('workspace',true);
  message('info','');
  show('category',r.returnedFrom?'Returned to list':names[r.kind]);show('code',r.id);
  // Only the public exercise puts target IDs in the page address.
  if (examples && location.hash!=='#'+r.id && !(location.hash==='#evidence' && !initialised)) {
    try { history.replaceState(null,'','#'+r.id); } catch { /* Local viewer with a read-only address. */ }
  }
  $('prev').disabled=$('next').disabled=shown.length<=1;
  const tabs=$('targets');
  tabs.replaceChildren();
  if (group.items.length>1) {
    for (const other of group.items) {
      const b=node('button',(other.after||other.before).focus);
      pressed(b,r===other);
      b.id='task-'+other.id;
      b.onclick=()=>select(other,true);
      tabs.append(b);
    }
  }
  show('focus',(r.after||r.before).focus);
  const notes=$('messages'), detail=$('readings');
  for (const el of [notes,detail]) {
    el.replaceChildren();
    el.classList.toggle('single',!r.before || !r.after);
  }
  $('how').open=false;
  $('key').open=false;
  const start=previous.get(r.before?.group)?.at, end=latest.get(r.after?.group)?.at;
  const sameDay=start && end && start!==end && start.slice(0,10)===end.slice(0,10);
  if (r.before) {
    notes.append(card(previous.get(r.before.group),r.before,false,sameDay));
    detail.append(proof(r.before,'Earlier message','earlier'));
  }
  if (r.after) {
    notes.append(card(latest.get(r.after.group),r.after,true,sameDay));
    detail.append(proof(r.after,r.origin==='earlier'?'Current · retained reading':'Current · fresh reading',r.origin));
  }
  if (examples?.trail) showHistory(r);
  explain(r);key(r);form(r);list();
}
$('effect').onchange=()=>{
  $('line').disabled=$('effect').value==='absent';
  if ($('line').disabled) $('line').value='';
};
click('record',()=>{
  const effect=$('effect').value, line=Number($('line').value);
  if (!active?.after || !effect || (effect!=='absent' && !line)) {
    message('answer','Select a status and a supporting statement. Use “No statement” for a missing topic.',true);
    return;
  }
  const next=new Map(choices).set(active.id,[effect,line]);
  progress(report,next);
  choices.set(active.id,next.get(active.id));
  form(active);list();
  message('answer','Recorded in this tab. Save progress to keep it after closing.');
});
click('remove',()=>{
  choices.delete(active.id);
  form(active);list();
  message('answer','Cleared this decision. The recorded Spark readings are unchanged.');
});

function file(name,value,type) {
  const a=node('a');
  a.download=name;
  a.href=URL.createObjectURL(new Blob([value],{type}));
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
click('csv',()=>{
  file('follow-ups.csv',spreadsheet(report,choices),'text/csv;charset=utf-8');
  message('info','The CSV includes all '+report.rows.length+' tasks, including any that left the list. Keep it private.');
});
click('save',()=>{
  file('progress-'+report.signature.slice(0,8)+'.json',
    JSON.stringify(progress(report,choices),null,2)+'\n','application/json;charset=utf-8');
  message('info','Saved '+plural(choices.size,'new decision')+' for this comparison. Existing decisions are separate.');
});
click('load',()=>{ $('inbox').value='';$('inbox').click(); });
let serial=0;
$('inbox').onchange=async()=>{
  const ticket=++serial;
  const source=$('inbox').files[0];if(!source) return;
  try {
    if (source.size>65536) throw Error('Choose a progress file up to 64 KiB.');
    const data=JSON.parse(await source.text());
    if (ticket!==serial) return;
    const all=recover(report,data);
    let added=0;
    for (const [id,value] of all) if (!choices.has(id)) { choices.set(id,value); added++; }
    form(active);list();
    message('info','Loaded '+plural(added,'decision')+'. Kept all decisions already in this tab.');
  } catch (e) {
    if (ticket===serial) message('info',e instanceof SyntaxError?'Choose the original JSON progress file.':e.message,true);
  }
};

function runCard(title,run) {
  const box=node('div','','auditCard');
  box.append(node('h4',title),node('p',run.targets+' tasks · '+run.calls+' calls'),
    node('p',(run.elapsedMs/1000).toFixed(3)+' s including '+(run.startupMs/1000).toFixed(3)+' s startup'),
    node('p',run.started,'quiet'));
  for (const [label,hash] of [['Input',run.sourceSha256],['Trace',run.traceSha256],['Receipt',run.receiptSha256]]) {
    box.append(node('p',label+' SHA-256','quiet'),node('code',hash));
  }
  return box;
}
function audit() {
  const box=$('auditBody'), cards=node('div','','audits');
  const {earlier,delta}=report.origins;
  if (report.watch) {
    box.append(node('h3','Checks in this watch list'));
    const steps=node('ol','','checklist');
    for (const h of report.watch.history) {
      steps.append(node('li','Check '+h.number+' · '+plural(h.targets,'task')+' · '+
        plural(h.reread*2,'new call')+' · '+(h.targets-h.reread)+' retained · '+h.missing+' missing'));
    }
    box.append(steps);
    box.append(node('p','Each card identifies an original run used in these two lists. A check with no new readings has no new trace.'));
    for (const [n,src] of Object.entries(report.origins.byCheck))
      cards.append(runCard('Check '+n+(n==='1'?' · first list':' · changed tasks'),src));
  } else {
    cards.append(runCard('Earlier delivery',earlier));
    if (delta) cards.append(runCard('Only changes and additions',delta));
  }
  if (examples) {
    const {audit:a}=examples;
    cards.append(runCard('Full refresh for comparison',a.complete));
    const inc=a.incremental, full=a.refreshed;
    box.append(node('h3','Same current list, two ways to read it'));
    box.append(node('p','Using the earlier delivery required '+delta.calls+' new model calls. The complete run used '+a.complete.calls+
      (report.watch?'. The three previous checks used '+report.watch.history.slice(0,-1).map(h=>2*h.reread).join(', ')+
        ' calls respectively.':'. Earlier setup cost '+earlier.calls+' separate calls.')+
      ' The comparison found '+plural(a.differences.length,'difference')+
      ' across '+a.complete.targets+' tasks in the paired readings, routes and review flags. Timings and trace IDs are separate.'));
    box.append(node('p','With reuse · '+inc.exact.length+' exact status and line, '+inc.held.length+' held, '+
      inc.wrong.length+' wrong agreements. Full run · '+full.exact.length+' exact, '+full.held.length+' held, '+
      full.wrong.length+' wrong agreements.'));
    box.append(node('p','Of the '+delta.targets+' freshly computed tasks, '+a.changed.exact.length+' exact, '+
      a.changed.held.length+' held and '+a.changed.wrong.length+' wrong. The test retained '+a.carried.length+
      ' simulated choices and retired '+a.retired.length+' others.'));
    const demo=node('div','','pager');
    for (const id of inc.wrong) {
      const b=node('button','Check '+id,'outline');
      b.onclick=()=>{ openId(id,true); $('key').open=true; };
      demo.append(b);
    }
    box.append(demo);
    for (const diff of a.differences)
      box.append(node('p',diff.id+' · full refresh · '+label(diff.refresh)+' · '+position(diff.refresh)));
    box.append(node('p','The supplied lists revisit selected public GitHub conversations from different dates. They are English paraphrases. The examples and labels were prepared by OpenAI Codex. No independent annotator checked them. Each launch ran once. Results describe these messages and this machine only.','quiet'));
    box.append(node('p','Windows x64 · RTX 5060 Ti · Spark-X2.6-1.7B Q4_K_M · SparkACEHarness · Vulkan0. The recorded inference intervals exclude file checks and human review.','quiet'));
  }
  if (!examples && !report.watch) box.append(node('h3','Local delivery records'));
  box.append(cards);
  box.append(node('p','The local Harness starts Spark and runs a declared delivery check. Spark sees the target and the numbered statements in both orders. The source label, URL, timestamps and comparison key stay outside the prompt.'));
  box.append(node('p','Only identical task details, source, role, time and ordered statements can reuse a reading. Human choices remain separate. A repeated model answer can still be wrong.'));
  box.append(node('p','Comparison ID'),node('code',report.signature));
}
click('showAudit',event=>{
  event.preventDefault();
  $('evidence').open=true;
  $('evidence').querySelector('summary').focus({preventScroll:true});
  $('evidence').scrollIntoView({block:'start'});
});
function openId(id,move) {
  const g=byItem.get(id);
  if (!g) return false;
  bucket='all';shown=groups.slice();$('search').value='';
  select(g.items.find(r=>r.id===id),move);
  return true;
}
let initialised=false;
viewList(false);
intro();filters();audit();
if (!openId(location.hash.slice(1),false) && !(examples?.trail && openId('P13',false))) select(groups[0].items[0]);
initialised=true;
if (location.hash==='#evidence') $('showAudit').click();
addEventListener('hashchange',()=>openId(location.hash.slice(1),true));
