'use strict';
const $=id=>document.getElementById(id);
const run=JSON.parse($('run').textContent);
const study=run.score;
const sources=new Map(run.notes.map(n=>[n.id,n]));
const rows=new Map(run.data.map(r=>[r.id,r]));
const scores=new Map((study?.rows || []).map(r=>[r.id,r]));
const labels={open:'Open to new work',taken:'Assigned or closed',wait:'Question or pending',absent:'Not mentioned'};
const tags=['Check wording','Held for review','Check writer','Recheck the invitation','Matched pair'];
const word=(n,s)=>n+' '+s+(n===1?'':'s');
const stamp=(s)=>s.slice(0,10);
const total=run.priority.length;
let mode='priority', list='budget', budget=Math.min(total,run.limit), active, expanded=false;
const choices=new Map();
const el=(type,text,cls)=>{
  const t=document.createElement(type);
  if (text!==undefined) t.textContent=text;
  if (cls) t.className=cls;
  return t;
};
function button(text,cls,event) {
  const b=el('button',text,cls);
  b.type='button';
  b.onclick=event;
  return b;
}
function download(text,name,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function describe(pair) {
  if (!pair?.[0]) return 'No usable pair';
  return labels[pair[0]]+(pair[1]?' · line '+pair[1]:'');
}
function orderData(name) {
  const ids=run[name].slice(0,budget).flatMap(t=>t.ids);
  const a=study?.budgets[name][budget-1];
  const held=ids.filter(id=>!rows.get(id).effect).length;
  return {ids,a,held};
}
function orderButton(name,title) {
  const {ids,a,held}=orderData(name);
  const node=button(undefined,'order',()=>{
    mode=name;list='budget';active=undefined;expanded=false;render();
    $('order-'+mode).focus({preventScroll:true});
  });
  node.id='order-'+name;
  node.setAttribute('aria-pressed',name===mode);
  const line=el('span',undefined,'orderTitle');
  const label=el('span',title);
  label.prepend(el('i',undefined,'radio'));
  const count=a ? (a.needsReview+' of '+(study.tests.all.held+study.tests.all.wrong)+' in view') : (held+' held');
  line.append(label,el('span',count,'scoreVal'));
  const rail=el('span',undefined,'rail');rail.setAttribute('aria-hidden','true');
  const denom=a ? (study.tests.all.held+study.tests.all.wrong) : run.data.length;
  for(const [cls,n] of [['hold',held],['err',a?.wrong||0]]) {
    const part=el('i',undefined,cls);
    part.style.width=(100*n/Math.max(1,denom))+'%';rail.append(part);
  }
  const detail=el('span',undefined,'detail');
  detail.append(el('span',a?held+' held · '+word(a.wrong,'wrong pair'):word(ids.filter(id=>rows.get(id).effect==='open').length,'invitation')),
    el('span',word(ids.length,'check')+' on '+word(budget,'source')));
  node.append(line,rail,detail);
  return node;
}
function renderOrders() {
  $('budget').max=total;
  $('budget').disabled=total===1;
  $('budget').value=budget;
  $('amount').textContent=budget+' of '+total;
  $('budget').setAttribute('aria-valuetext',budget+' of '+word(total,'source'));
  $('all').textContent=budget===total && total>run.limit?'Reset to '+run.limit:'Show all';
  $('all').hidden=total===1;
  $('orders').replaceChildren(orderButton('priority','Priority'),orderButton('newest','Newest first'));
  const {a,ids}=orderData(mode);
  const label=mode==='priority'?'Priority':'Newest first';
  $('comparison').textContent=a
    ? (budget===total?'All items are in view.':'Outside this budget · '+(study.tests.all.held-a.held)+' held · '+word(study.tests.all.wrong-a.wrong,'wrong pair')+'.')
    : label+' puts '+word(ids.length,'check')+' inside this budget. Each source counts once.';
  $('attention').hidden=run.risky.length===0;
  $('attention').textContent=list==='risk'?'Back to budget':'Inspect possible false invitations ('+run.risky.length+') →';
}
function selectedIds() {
  const order=run[mode];
  if(list==='budget')return order.slice(0,budget).flatMap(t=>t.ids);
  if(list==='tail')return order.slice(budget).flatMap(t=>t.ids);
  return order.flatMap(s=>s.ids).filter(id=>list==='risk'?run.risky.includes(id):scores.get(id)?.outcome==='wrong');
}
function listView() {
  let ids=selectedIds();
  if (!ids.length) {list='budget';ids=selectedIds();}
  if (!ids.includes(active)) active=ids[0];
  $('listLabel').textContent={risk:'Check the writer',budget:'First sources',tail:'Remaining sources',wrong:'Wrong agreements'}[list];
  $('toggle').hidden=list==='budget' && budget===total;
  $('toggle').textContent=list==='budget'?'See remaining':'Back to budget';
  const set=new Set(ids);
  const entries=run[mode].filter(s=>s.ids.some(id=>set.has(id)));
  const count=ids.filter(id=>choices.has(id)).length;
  $('listInfo').textContent=word(entries.length,'source')+' · '+count+' of '+ids.length+' recorded'+
     (['wrong','risk'].includes(list)?' · all ranks':'');
  const pane=$('queue'), previous=pane.scrollTop;
  pane.replaceChildren();
  for(const x of entries) {
    const relevant=x.ids.filter(id=>set.has(id));
    const idx=run[mode].indexOf(x)+1;
    const first=rows.get(relevant[0]);
    const done=relevant.every(id=>choices.has(id));
    const slot=el('li');
    const item=button(undefined,'entry',()=>{
      active=relevant.find(id=>!choices.has(id))||relevant[0];
      expanded=false;render(true);
    });
    if(relevant.includes(active))item.setAttribute('aria-current','true');
    const host=x.url?x.url.split('/').slice(3,5).join('/'):first.group;
    item.append(el('span',String(idx).padStart(2,'0'),'rank'),el('strong',host),
      el('span',(done?'Recorded':tags[x.tier])+' · '+word(relevant.length,'item'),'tiny'));
    slot.append(item);pane.append(slot);
  }
  pane.scrollTop=previous;
  const current=pane.querySelector('[aria-current]');
  if(current) {
    const a=current.getBoundingClientRect(),b=pane.getBoundingClientRect();
    if(a.top<b.top || a.bottom>b.bottom) pane.scrollTop+=a.top-b.top-8;
  }
  return ids;
}

function explain(r,n) {
  if (r.state==='look') return r.flags.map(f=>run.reasons[f]).join(' ');
  if (r.route==='invalid') return 'At least one reply could not be used. Read the statements and choose the line that best supports your answer.';
  if (r.route==='disagree') return 'The two readings disagree. Which statement supports your answer?';
  if (run.risky.includes(r.id)) return n.role!=='publisher'
    ? 'The writer is listed as another contributor. Check whether they can speak for the publisher.'
    : 'This invitation has no source link. Treat it as practice.';
  if (r.route==='recheck') return 'Check the publisher, scope and current deadline before taking any action.';
  return 'The two readings agree. Look for the exact subject and check who is speaking.';
}

function detail(r,n,ids) {
  const slot=run[mode].findIndex(t=>t.ids.includes(r.id));
  const place=ids.indexOf(r.id);
  $('number').textContent='Source '+(slot+1)+' / '+total+' · '+r.id+(slot>=budget?' · Outside budget':'');
  $('badge').textContent=tags[r.tier];$('badge').className=r.tier<=2?'warn':'';
  $('focus').textContent=r.focus;
  const source=$('source');source.replaceChildren(el('span',stamp(n.at)+' UTC'));
  if (n.url) {
    const a=el('a',n.url.split('/').slice(3,5).join('/')+' ↗');
    a.href=n.url; a.target='_blank';a.rel='noreferrer';source.append(a);
  } else source.append(el('span','Practice · no link'));
  const group=run[mode][slot].ids.filter(id=>ids.includes(id));
  const picks=$('items');picks.hidden=group.length===1;picks.replaceChildren();
  if(group.length>1)for(const id of group) {
    const choose=button((choices.has(id)?'✓ ':'')+rows.get(id).focus,'',()=>{active=id;expanded=false;render(true);});
    choose.setAttribute('aria-pressed',r.id===id);
    picks.append(choose);
  }
  $('why').textContent=explain(r,n);
  $('statementsTitle').textContent=study?'Historical rewrite':'Numbered statements';
  $('writer').textContent=n.role==='publisher'?'Publisher label':'Other contributor';
  $('lines').replaceChildren(...n.lines.map(line=>el('li',line)));
  const hint=run.sources?.[n.id]?.find;
  $('locator').hidden=!hint;
  $('locator').textContent=hint?'Find “'+hint+'” in the original message.':'';
  $('reads').replaceChildren();
  for (const [i,x] of r.readings.entries()) {
    const box=el('div',undefined,'reading');
    const status=x[1]?describe([x[1],x[2]]):x[3]==='length'?'Token limit reached':'Unusable reply';
    box.append(el('span',i?'Reverse order':'Original order','kicker'),
      el('strong',status),el('span',(x[0]?'Reply “'+x[0]+'”':'No accepted label')+' · '+x[4]+' ms','tiny'));
    $('reads').append(box);
  }
  $('route').textContent='Original line numbers shown above. Route “'+r.route+'”. '+
    (!r.effect?'No pair was delivered.':r.route==='writer'?'This writer is listed as another contributor.':'Verify the original source before acting.');
  const choice=choices.get(active);
  $('effect').value=choice?.[0]||'';
  $('statement').replaceChildren(new Option('Choose a line',''),...n.lines.map((_,i)=>new Option('Line '+(i+1),i+1)),new Option('No mention',0));
  $('statement').value=choice?String(choice[1]):'';
  sync();
  $('forget').hidden=!choice;
  $('reveal').hidden=!study;
  $('reveal').textContent=expanded?'Hide expected reading':'Show expected reading';
  answer();
  $('prev').disabled=place===0;$('next').disabled=place===ids.length-1;
  $('position').textContent='Item '+(place+1)+' of '+ids.length;
}
function sync() {
  const line=$('statement'), missing=$('effect').value==='absent';
  line.disabled=missing;
  line.lastElementChild.hidden=!missing;
  line.lastElementChild.disabled=!missing;
  if(missing)line.value='0';else if(line.value==='0')line.value='';
  for(const [i,node] of [...$('lines').children].entries()) node.classList.toggle('selected',Number(line.value)===i+1);
  const prior=choices.get(active);
  $('record').textContent=prior?'Update':'Record';
  $('record').disabled=Boolean(prior && prior[0]===$('effect').value && prior[1]===Number(line.value) && line.value!=='');
}
function answer() {
  const area=$('answer'), item=scores.get(active), pick=choices.get(active);
  area.replaceChildren();area.hidden=!pick && !expanded;
  if(pick)area.append(el('strong','Recorded · '+describe(pick)));
  if(expanded && item){
    area.append(el('p','Expected · '+describe(item.expected)));
    area.append(el('p','Spark · '+(item.pair?describe(item.pair)+(item.outcome==='exact'?' (matched)':' (wrong agreement)'):'held for review')));
    area.append(el('p','Keywords · '+describe(item.baseline)));
    area.append(el('p',run.explanations[active]));
    if(pick)area.append(el('p',pick[0]===item.expected[0] && pick[1]===item.expected[1]
       ? 'Your status and line match the prepared key.' : 'Your choice differs from the key. Check the original message if the distinction matters.'));
  }
}
function render(focus=false) {
  const ids=listView();
  renderOrders();
  const r=rows.get(active);detail(r,sources.get(r.group),ids);
  $('progress').textContent=choices.size+' of '+run.data.length+' recorded';
  $('save').disabled=choices.size===0;
  if(focus) {
    $('focus').focus({preventScroll:true});
    const rect=$('reader').getBoundingClientRect();
    if(rect.top<0 || rect.top>innerHeight*.45)$('reader').scrollIntoView({block:'start'});
  }
}
function enter(view,id) {
  list=view;active=id;expanded=false;
  render(true);
}
function step(n) {
  const ids=selectedIds(),id=ids[ids.indexOf(active)+n];
  if(id) enter(list,id);
}
function results() {
  const t=el('table');
  t.append(el('caption','Exact answers by method'));
  const head=t.createTHead().insertRow();
  for (const x of ['Method','Named','Missing','Total']) {
    const h=el('th',x);h.scope='col';head.append(h);
  }
  const b=t.createTBody();
  for (const [label,key] of [['Keywords','baseline'],['First pass','forward'],['Reverse pass','reverse'],['Both agree','agreedExact']]) {
    const row=b.insertRow(),name=el('th',label);name.scope='row';row.append(name);
    for (const part of ['mentioned','missing','all']){
      const x=study.tests[part];row.append(el('td',x[key]+' / '+x.n));
    }
  }
  $('metrics').append(t);
  $('mistakes').onclick=()=>enter('wrong');
  $('example').onclick=()=>enter('risk','P23');
  $('ambiguous').onclick=()=>{list='budget';mode='priority';budget=Math.max(3,budget);active='P12';expanded=true;render(true);};
  $('report').onclick=()=>download(JSON.stringify({started:run.started,elapsedMs:run.elapsedMs,startupMs:run.startupMs,
    sourceSha256:run.sourceSha256,traceSha256:run.traceSha256,limit:run.limit,...study},null,2)+'\n','results.json','application/json');
}
function adjust(n) {
  const prev=active;
  budget=n;list='budget';
  if(!selectedIds().includes(prev))expanded=false;
  render();
}
$('budget').oninput=e=>adjust(Number(e.target.value));
$('all').onclick=()=>adjust(budget===total?Math.min(run.limit,total):total);
$('toggle').onclick=()=>{list=list==='budget'?'tail':'budget';active=undefined;expanded=false;render();};
$('attention').onclick=()=>enter(list==='risk'?'budget':'risk');
$('effect').onchange=$('statement').onchange=sync;
$('decision').onsubmit=e=>{
  e.preventDefault();
  const pair=[$('effect').value,Number($('statement').value)];
  const pick=new Map([[active,pair]]);
  resume(run,saveProgress(run,pick));
  choices.set(active,pair);
  render();$('next').disabled?$('focus').focus():$('next').focus({preventScroll:true});
};
$('forget').onclick=()=>{choices.delete(active);render();$('effect').focus();};
$('reveal').onclick=()=>{if(!study)return;expanded=!expanded;answer();$('reveal').textContent=expanded?'Hide expected reading':'Show expected reading';};
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('save').onclick=()=>download(JSON.stringify(saveProgress(run,choices),null,2)+'\n','decisions.json','application/json');
$('csv').onclick=$('full').onclick=()=>download(table(run,choices,mode,budget),'review.csv','text/csv;charset=utf-8');
$('resume').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>65536)throw Error('Use a review file of at most 64 KiB.');
    let raw;
    try{raw=JSON.parse(await file.text());}catch{throw Error('This is not a readable JSON file.');}
    const incoming=resume(run,raw);
    let added=0;
    for(const [id,pair] of incoming)if(!choices.has(id)){choices.set(id,pair);added++;}
    render();$('message').textContent='Added '+word(added,'decision')+'. Kept '+word(incoming.size-added,'existing decision')+'.';
  }catch(err){$('message').textContent=err.message;}
};
$('meta').textContent=word(total,'source')+' · '+word(run.data.length,'check')+' · Local Spark';
$('intro').textContent=study
    ? 'A contributor asks about paid work. Spark reads it twice as an offer. See which of 10 unanswered items and 7 wrong answers make it into your review.'
    : 'Review one source at a time. The budget counts links. Set your own status and supporting line for each item.';
for(const [label,value] of [['Started',run.started],['Inference',run.elapsedMs+' ms elapsed'],['Input SHA-256',run.sourceSha256],['Trace SHA-256',run.traceSha256]]) {
  $('digests').append(el('dt',label),el('dd',value));
}
if(study)results();
render();
