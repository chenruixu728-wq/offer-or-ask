// Only list-shaped input belongs here. No storage or fetch calls.
const by=id=>document.getElementById(id);
function tag(type,content,cls){
  const el=document.createElement(type);
  if(content!==undefined)el.textContent=content;
  if(cls)el.className=cls;
  return el;
}
function action(title,fn,cls){
  const button=tag('button',title,cls);
  button.type='button';
  button.addEventListener('click',fn);
  return button;
}
const say=(text,error=false)=>{
  by('notice').toggleAttribute('data-error',error);
  by('notice').textContent=text;
};
const fail=text=>{
  by('formError').textContent=text;
  by('formError').focus();
};
const taskLabel=n=>n.targets.map(t=>t.id).join(', ');
const plural=(n,s)=>n+' '+s+(n===1?'':'s');
const kind={added:'added',edited:'edited',older:'earlier timestamp',replaced:'different scope',
  publisher:'publisher update',participant:'participant update',same:'unchanged',removed:'removed'};
const attr={at:'time',role:'speaker',id:'message ID',lines:'statements',url:'link',focus:'task wording'};
const description=r=>kind[r.kind]+(r.fields.length?' · '+r.fields.map(k=>attr[k]).join(', '):'');
let baseline=[],list=[],selected=-1,mode='example',filter='changed',draft=false,dirty=false;
let historySteps=[],generation=0,computed;
function confirmAction(title,reason,label,done){
  const d=by('confirm');
  by('promptTitle').textContent=title;
  by('reason').textContent=reason;
  by('yes').textContent=label;
  by('no').onclick=()=>d.close();
  by('yes').onclick=()=>{d.close();done();};
  d.showModal();
}
function allowReplacement(fn){
  if(!draft && !dirty)return fn();
  confirmAction('Replace this work?', 'Unapplied edits and the undo history will be lost. Cancel to apply your draft and save a copy first.', 'Replace list',fn);
}
function ensureApplied(){
  if(!draft)return true;
  fail('Apply the changes to this message or discard the draft first. The plan still shows the last applied list.');
  return false;
}
function visitEdit(){
  const box=by('edit-panel');
  box.focus({preventScroll:true});
  if(box.getBoundingClientRect().top<0 || box.getBoundingClientRect().top>window.innerHeight*.6)
    box.scrollIntoView({block:'start'});
}
function changeDraft(value){
  draft=value;
  generation++;
  by('discard').disabled=!value && selected!==list.length;
  by('apply').disabled=!value;
  by('remove').disabled=value;
  by('formError').textContent='';
  if(value)say('Draft in progress. Apply it to update the plan before saving.');
}
function remember(){
  historySteps.push({list,selected,mode,dirty});
  if(historySteps.length>20)historySteps.shift();
}
function resetView(index,changedOnly=false){
  selected=index;
  filter=changedOnly?'changed':'all';
  by('search').value='';
  by('messages').scrollTop=0;
  draw();
}
function loadLists(old,now,name,focus=0){
  baseline=old;
  list=now;
  mode=name;
  dirty=false;
  historySteps=[];
  by('plan').open=false;
  resetView(now.length?focus:-1,name==='example');
  say(name==='previous'?'Previous list loaded. Edit a message or load the entire next list.':'');
}
function demo(){
  loadLists(examples[0],examples[1],'example',examples[1].findIndex(n=>n.targets.some(t=>t.id==='P13')));
}
function calculate(){
  computed=summary(baseline,list);
  const {fresh,reuse,removed,calls,count,rows}=computed;
  const texts={
    total:count, same:reuse.length, fresh:fresh.length, gone:removed.length, calls,
    context:mode.startsWith('library')?'Practice · '+names[Number(mode.slice(7))]:mode==='example'?'Example · Checks 3 and 4':(baseline.length?'Follow-up list':'New list'),
    info:(mode==='example'?'Public paraphrases · ':'')+plural(list.length,'message')+(dirty?' · Unsaved changes':''),
    planTitle:'Review the plan'+(fresh.length?' · '+fresh.slice(0,5).join(', ')+(fresh.length>5?' and '+(fresh.length-5)+' more':''):'')+
      (removed.length?' · '+removed.length+' removed':''),
    cost:count?('Spark reads each new or changed task in both orders. '+plural(fresh.length,'task')+' × 2 = '+plural(calls,'call')+
      '. A full run would take '+plural(count*2,'call')+'.'):'Add a message before exporting a new list.',
    pointers:'Changed and removed tasks lose their old choices. An unchanged task can retain a saved choice. '+
      plural(list.filter(n=>!n.url).length,'message')+' without a source link. Blank links are for practice.'
  };
  for(const [k,v] of Object.entries(texts))by(k).textContent=v;
  by('returnPlan').textContent='Back to totals · '+plural(calls,'planned call')+' ↑';
  const alerts=[];
  for(const row of rows){
    if(row.kind==='same')continue;
    const li=tag('li');
    if(row.kind!=='removed'){
      const k=list.findIndex(n=>n.targets.some(t=>t.id===row.id));
      const b=action(row.id,()=>show(k));
      b.setAttribute('aria-label','Open task '+row.id);
      li.append(b);
    }else li.append(tag('b',row.id+' · '));
    li.append(document.createTextNode(description(row)));
    alerts.push(li);
  }
  by('changes').replaceChildren(...alerts);
  for(const [id,disabled] of Object.entries({save:!count,compare:!baseline.length,undo:!historySteps.length,add:list.length>=60||count>=120}))
    by(id).disabled=disabled;
}
function view(){
  const search=by('search').value.trim().toLowerCase();
  const match=[];
  const fresh=new Set(computed.fresh);
  for(const item of ['all','changed'])by(item).setAttribute('aria-pressed',String(filter===item));
  list.forEach((n,i)=>{
    const changed=n.targets.filter(t=>fresh.has(t.id)).length;
    if(filter==='changed' && !changed)return;
    if(search && ![n.id,n.url,n.at,n.role,...n.lines,...n.targets.flatMap(t=>[t.id,t.focus])].join(' ').toLowerCase().includes(search))return;
    const btn=action('',()=>show(i));
    const header=tag('span',undefined,'rowTitle');
    const ids=taskLabel(n);
    header.append(tag('span',ids.length>43?n.id:ids),
      tag('span',changed?changed+' to read':'Unchanged',changed?'mark new':'mark'));
    const desc=n.targets[0].focus;
    btn.append(header,tag('span',desc.length>66?Array.from(desc).slice(0,64).join('')+'…':desc),
      tag('small',n.id+' · '+n.at.slice(0,10)+' · '+(n.role==='publisher'?'Publisher':'Other')));
    btn.setAttribute('aria-current',String(selected===i));
    btn.dataset.message=n.id;
    match.push(btn);
  });
  by('results').textContent=match.length+' of '+plural(list.length,'message');
  by('messages').replaceChildren(...(match.length?match:[tag('p',list.length?'Try All or a different search.':'Add your first message.','muted')]));
}
function show(index){
  if(!ensureApplied())return;
  selected=index;
  if(![...by('messages').children].some(b=>b.dataset.message===list[index].id)){
    filter='all';by('search').value='';
  }
  say('');
  view();
  populate();
  visitEdit();
}
function renderPrior(n){
  const prior=by('prior');
  prior.replaceChildren();
  if(!n || !baseline.length)return;
  const targets=n.targets.map(t=>t.id);
  const details=tag('details');
  const before=baseline.filter(b=>b.targets.some(t=>targets.includes(t.id)));
  if(!before.length)return;
  details.append(tag('summary','Compare with previous wording'));
  for(const b of before){
    details.append(tag('p',b.id+' · '+taskLabel(b)+' · '+b.at+' · '+(b.role==='publisher'?'Publisher':'Other')));
    const lines=tag('ol');
    for(const line of b.lines)lines.append(tag('li',line));
    details.append(lines,tag('p',b.url||'Practice · no source'));
    for(const t of b.targets)if(targets.includes(t.id))details.append(tag('p',t.id+' · '+t.focus));
  }
  prior.append(details);
}
function readTargets(){
  return [...by('targets').children].map(el=>({
    id:el.querySelector('.tid').value.trim(),focus:el.querySelector('.focus').value.trim()
  }));
}
function setTargets(targets){
  const canAdd=computed.count-(list[selected]?.targets.length||0)+targets.length<120;
  by('plus').disabled=!canAdd;
  const rows=targets.map((t,i)=>{
    const row=tag('div',undefined,'target');
    for(const [code,title,value] of [['tid','Task ID',t.id],['focus','What are you checking?',t.focus]]){
      const label=tag('label',title);
      const input=tag('input',undefined,code);
      input.type='text';input.value=value;input.required=true;
      input.setAttribute('aria-label',title+' '+(i+1));
      if(code==='tid')input.setAttribute('spellcheck','false');
      label.append(input);row.append(label);
    }
    const remove=action('Remove',()=>{
      const keep=readTargets();
      keep.splice(i,1);setTargets(keep);changeDraft(true);
      by('targets').children[Math.min(i,keep.length-1)].querySelector('input').focus();
    },'remove');
    remove.disabled=targets.length===1;
    remove.setAttribute('aria-label','Remove task '+(i+1));
    row.append(remove);
    return row;
  });
  by('targets').replaceChildren(...rows);
}
function timeHint(){
  const raw=by('at').value.trim();
  if(!raw){by('utc').textContent='The saved list uses UTC.';return;}
  try{by('utc').textContent='Saved as '+canonicalTime(raw)+' (UTC).';}
  catch(e){by('utc').textContent=e.message;}
}
function populate(){
  const active=selected>=0, existing=list[selected];
  by('editor').hidden=!active;
  by('empty').hidden=active;
  by('remove').hidden=!existing;
  by('tag').hidden=!active;
  by('editTitle').textContent=existing?'Message · '+existing.id:active?'New message':'No messages yet';
  renderPrior(existing);
  changeDraft(false);
  if(active && !existing)by('apply').disabled=false;
  if(!active){by('guide').textContent='A list needs at least one message and one task.';return;}
  const n=existing || {id:nextId('M',baseline,list),at:'',url:'',role:'other',lines:[],targets:[{id:nextId('T',baseline,list),focus:''}]};
  const codes=new Set(n.targets.map(t=>t.id));
  const rows=computed.rows.filter(r=>codes.has(r.id) && r.origin==='delta');
  by('tag').className=!existing||rows.length?'new':'';
  by('tag').textContent=existing?(rows.length?plural(rows.length*2,'planned call'):'Unchanged'):'Draft';
  const example=!dirty && mode==='example' && codes.has('P13');
  by('guide').textContent=example?'A different participant asked about payment. Compare the two messages below. Try removing this message, then undo it to restore the task and the previous counts.':
    !existing?'Use another person or unsure unless you can confirm the writer speaks for the project.':
    rows.length?rows.map(r=>r.id+' · '+description(r)).join(' / '):'These tasks match the previous list. No new readings planned.';
  for(const [k,v] of Object.entries({mid:n.id,at:n.at,role:n.role,url:n.url,lines:n.lines.join('\n')}))by(k).value=v;
  timeHint();
  setTargets(n.targets);
  by('apply').textContent=existing?'Apply changes':'Add to list';
}
function draw(){calculate();view();populate();showRecord();}

function commit(next,index,message,name=mode){
  remember();
  list=next;mode=(name==='example'||name.startsWith('library'))?'modified':name;dirty=true;
  resetView(index);
  say(message+' '+plural(computed.calls,'call')+' planned. Save the whole list to keep these edits.');
}
function submit(event){
  event.preventDefault();
  if(!draft && list[selected])return;
  const value=id=>by(id).value.trim();
  try{
    const n={id:value('mid'),role:value('role'),url:value('url'),at:canonicalTime(value('at')),
      lines:value('lines').split('\n').map(s=>s.trim()),targets:readTargets()};
    const next=list.slice();
    next[selected]=n;
    validate(next);
    commit(next,selected,'Applied '+n.id+'.');
    visitEdit();
  }catch(e){fail(e.message);}
}
async function importList(file,initial){
  if(!file)return;
  if(!initial && (!baseline.length || !ensureApplied()))return;
  const turn=++generation;
  const changed=()=>turn!==generation;
  try{
    if(file.size>1048576)throw Error('Use a UTF-8 list up to 1 MiB.');
    const data=readInput(new Uint8Array(await file.arrayBuffer()));
    if(changed())return say('Work changed while reading. Choose the file again.',true);
    if(initial)return allowReplacement(()=>loadLists(data,data,'previous'));
    const preview=summary(baseline,data);
    const count=preview.removed.length;
    const message='This replaces the entire current list. '+plural(count,'task')+' from the previous list will be absent. '+
      plural(preview.calls,'new call')+' planned. Undo remains available.';
    confirmAction('Compare these two lists?',message,'Load next list',()=>{
      const index=data.findIndex(n=>n.targets.some(t=>preview.fresh.includes(t.id)));
      commit(data,Math.max(0,index),'Loaded the next list.','pair');
    });
  }catch(e){if(!changed())say(e.message,true);}
}
for(const [id,initial] of [['previousFile',true],['nextFile',false]]){
  by(id).addEventListener('change',e=>{
    const file=e.target.files[0];
    e.target.value='';
    importList(file,initial);
  });
}
by('open').onclick=()=>by('previousFile').click();
by('compare').onclick=()=>{if(ensureApplied())by('nextFile').click();};
by('example').onclick=()=>allowReplacement(demo);
by('blank').onclick=()=>allowReplacement(()=>{
  loadLists([],[],'new');
  addMessage();
});
for(const id of ['all','changed'])by(id).onclick=()=>{filter=id;view();};
by('search').oninput=view;
by('editor').addEventListener('submit',submit);
by('editor').addEventListener('input',e=>{
  changeDraft(true);
  if(e.target.id==='at')timeHint();
});
by('plus').onclick=()=>{
  const targets=readTargets();
  const id=nextId('T',baseline,list,targets.map(t=>t.id));
  setTargets([...targets,{id,focus:''}]);
  changeDraft(true);
  by('targets').lastElementChild.querySelector('.focus').focus();
};
function addMessage(){
  if(!ensureApplied())return;
  selected=list.length;
  view();
  populate();
  visitEdit();
  by('mid').focus();
}
by('add').onclick=addMessage;
by('discard').onclick=()=>{
  if(selected===list.length)selected=list.length-1;
  draw();
  say('Draft discarded. The applied list is unchanged.');
  visitEdit();
};
by('undo').onclick=()=>{
  if(!ensureApplied()||!historySteps.length)return;
  const old=historySteps.pop();
  list=old.list;mode=old.mode;dirty=old.dirty;
  resetView(Math.min(old.selected,list.length-1));
  say('Restored the preceding list. '+plural(computed.calls,'call')+' planned.');
};
by('remove').onclick=()=>{
  if(!ensureApplied() || !list[selected])return;
  const n=list[selected];
  confirmAction('Remove '+n.id+'?',plural(n.targets.length,'task')+' will leave the current list. Your original file stays on disk. You can undo this edit.','Remove message',()=>{
    const next=list.filter((_,i)=>selected!==i);
    commit(next,Math.min(selected,next.length-1),'Removed '+n.id+'.');
    visitEdit();
  });
};
by('save').onclick=()=>{
  if(!ensureApplied() || !list.length)return;
  const link=tag('a');
  const file=new Blob([writeInput(list)],{type:'application/json;charset=UTF-8'});
  const url=URL.createObjectURL(file);
  link.href=url;link.download='current.json';link.hidden=true;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  dirty=false;
  for(const step of historySteps)step.dirty=true;
  calculate();
  say('Download requested for '+plural(computed.count,'task')+'. Confirm that current.json is on disk before closing. Run instructions are below.');
  by('steps').open=true;
};
window.addEventListener('beforeunload',event=>{
  if(!dirty && !draft)return;
  event.preventDefault();
  event.returnValue=true;
});
const names=['','New practice list','A publisher replies','Two tasks removed'];
function study(step){
  const {first,next,removed}=practice.library;
  const past=[null,[],first,next][step],today=[null,first,next,removed][step];
  loadLists(past,today,'library'+step,today.length-1);
  by('exercise').open=true;
}
function showRecord(){
  const step=mode.startsWith('library')?Number(mode.slice(7)):0;
  for(const button of document.querySelectorAll('[data-case]')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.case)===step));
  }
  by('recorded').hidden=!step;
  by('caseNote').textContent=step?'Recorded result · '+names[step]:'Load a step to inspect the original list and the recorded reading. Each step replaces the editor contents.';
  if(!step)return;
  const run=practice.runs[step===1?0:1];
  const answer=run.rows.find(r=>r.id==='T03');
  const audit=[
    '',
    'A volunteer offers to design the cover, then asks if the job is still available. Both readings mark it open. The writer check flags the mistake. The two other tasks are genuine invitations in the exercise.',
    'The organizer says an illustrator has the cover job. Only T03 needs another reading. The map and checkout guide stay unchanged.',
    'The map and checkout guide leave the list. The last reading of T03 comes from step 2. Removing two tasks required no new model call.'
  ];
  by('finding').textContent=audit[step];
  by('runNote').textContent='T03 · '+answer.effect+' on original line '+answer.line+' · '+(step===3?'Reused from step 2':plural(run.calls,'call')+' across '+plural(run.targets,'task'))+'. Original example only. Edits do not change these recorded results.';
}
for(const button of document.querySelectorAll('[data-case]')){
  button.onclick=()=>allowReplacement(()=>study(Number(button.dataset.case)));
}
by('append').onclick=()=>{if(ensureApplied())by('moreFiles').click();};
by('moreFiles').addEventListener('change',async event=>{
  const files=[...event.target.files];
  event.target.value='';
  if(!files.length || !ensureApplied())return;
  const turn=++generation;
  try{
    if(files.length>60 || files.reduce((s,f)=>s+f.size,0)>1048576)throw Error('Choose up to 60 files totaling at most 1 MiB.');
    const sources=await Promise.all(files.map(async f=>new Uint8Array(await f.arrayBuffer())));
    if(turn!==generation)return say('Work changed while reading. Choose the files again.',true);
    const data=combine(list,sources);
    const label='Added '+plural(data.length-list.length,'message')+' from '+plural(files.length,'file')+'.';
    commit(data,list.length,label);
    visitEdit();
  }catch(e){
    if(turn!==generation)return;
    say('No files added. '+e.message,true);
    fail('No files added. '+e.message);
  }
});

if(location.hash==='#library')study(2);
else demo();
