'use strict';
const $ = id => document.getElementById(id);
const desk = JSON.parse($('desk').textContent);
const data = desk.data, sample = !!desk.key;
const notes = new Map(desk.notes.map(n=>[n.id,n]));
const decisions = new Map();
const words = { open:'Invited', taken:'Allocated', wait:'Pending', absent:'No mention' };
const names = { held:'No agreement', look:'Second look', kept:'Unflagged pair' };
const routes = { recheck:'Check later replies and eligibility with the publisher.', recipient:'Check who received the work.', pending:'A condition may be outstanding.', unmentioned:'Look for another source.', writer:'Confirm this with the publisher.', practice:'Practice only. No job is offered here.', disagree:'The two answers differ. Review manually.', invalid:'A reply was incomplete or unusable. Review manually.' };
const put = (id, text) => { $(id).textContent = text; };
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text!==undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
const option = (value, text) => new Option(text,value);
const count = state => data.filter(r=>r.state===state).length;
const look = count('look'), held = count('held'), kept = count('kept');
const evaluation = desk.evaluation;
const filters = [
  ['all','All items',()=>true], ['look','Second look',r=>r.state==='look'],
  ['held','No agreement',r=>r.state==='held'], ['kept','Unflagged pairs',r=>r.state==='kept'],
  ['source','Linked notes',r=>!!notes.get(r.group).url],
];
let current = sample ? data.find(r=>r.id==='R14') : data.find(r=>r.state==='look') || data.find(r=>r.state==='held') || data[0];
let visible = data, revealed=false;
const selected = () => document.querySelector('input[name="effect"]:checked')?.value;
const describe = (effect,line) => effect ? words[effect]+(line?' · line '+line:'') : 'No joint answer';
function intro() {
  const score=$('score'), strip=el('div',undefined,'strip');
  strip.setAttribute('aria-hidden','true');
  for (const [n,style] of [[kept,''],[look,'flag'],[held,'muted']]) {
    if (n) { const part=el('span',undefined,style); part.style.flex=String(n); strip.append(part); }
  }
  score.append(el('strong',held+look+' of '+data.length+' to review'),strip,
    el('small',kept+' unflagged · '+look+' for a second look · '+held+' without a usable pair'));
  if (sample) {
    put('headline','Is the slot still open?');
    put('eyebrow','96 recorded local Spark replies');
    put('lead','Decide before you see the model’s answer. Try the morning tour, then the evening shift.');
    const e=evaluation;
    score.append(el('p','Internal test · '+e.caught.length+' of '+(e.caught.length+e.wrong.length)+' wrong pairs flagged. '+e.cost.length+' correct pairs flagged.'));
    for (const [id,text] of [['R14','Morning tour'],['R16','Evening shift'],['R07','Another job'],['R01','Two replies differ']]) {
      const btn=el('button',text);
      btn.onclick=()=>{ $('view').value='all'; chooseView(id); $('subject').focus(); };
      $('shortcuts').append(btn);
    }
    $('explain').append(
      el('p','The first eight items paraphrase two dated GitHub posts. The next forty are fictional. An AI assistant wrote the notes, key and checks. Items in the same note are related. The exercise measures this set only.'),
      el('p','The rule was designed after two earlier errors, then fixed with this key before this run. Both status and original sentence must match the key. Spark agreed on 37 of 48 items. Of those, 32 matched the key. Setting four aside left 32 matches among 33 pairs. The extra four checks bring manual review from 11 to 15.'),
      el('p','The sample key reflects one interpretation. It treats a volunteer already signing up for a specific shift as an allocation. It cannot tell you whether a second volunteer is needed.'));
  }
  $('explain').append(
    el('p','The same local model saw the statements twice, first as written and then in reverse. Reply numbers are mapped back to the original lines. Both the status and the line must agree. The two readings share a model and can share a mistake.'),
    el('p','The additional checks look for a named item marked absent, a different job in the citation, an invitation marked pending or closure language marked open. They never rewrite a prediction. Unflagged means no such conflict was detected. It does not verify who wrote the note.'),
    el('p','The CSV contains all items, the original routes, both replies, the review flags and any decisions you recorded. Decisions are separate from the recorded answers. No text is uploaded. Opening a linked source visits GitHub.'),
    el('p','The review uses saved readings. No model runs in your browser.'));
  $('hashes').append(el('p',desk.started+' · '+desk.elapsedMs+' ms including startup · '+desk.notes.length+' notes · '+data.length+' items'));
  for (const [label,value] of [['Bulletins',desk.sourceSha256],['Trace',desk.traceSha256]]) {
    const p=el('p',label+' · SHA-256 ');p.append(el('code',value));$('hashes').append(p);
  }
  for (const [value, name, test] of filters) {
    const n=data.filter(test).length;
    if (n) $('view').append(option(value,name+' ('+n+')'));
  }
  for (const [value, name] of Object.entries(words)) {
    const label=el('label',undefined,'radio'), r=el('input');
    r.type='radio'; r.name='effect'; r.value=value;
    r.onchange=()=>{ setLineState(); changed(); };
    label.append(r,el('span',name)); $('radios').append(label);
  }
}
function annotate(chosen) {
  Array.from($('lines').children).forEach((item,index)=>{
    item.classList.toggle('cited',revealed && current.line===index+1);
    item.classList.toggle('chosen',chosen===index+1);
  });
}
function setLineState() {
  const absent=selected()==='absent';
  $('line').disabled=absent;
  $('line').options[0].textContent=absent?'No line needed':'Pick a line';
  if (absent) $('line').value='';
}
function changed() {
  put('message',decisions.has(current.id)?'Compare again to replace your saved call.':'');
  $('result').hidden=true;revealed=false;
  annotate(Number($('line').value));
}
function updateCount() {
  put('saved',decisions.size+' of '+data.length+' recorded');
  $('reset').hidden=!decisions.has(current.id);
  for (const [i,row] of visible.entries())
    $('items').options[i].textContent=(decisions.has(row.id)?'✓ ':'')+row.id+' · '+row.focus;
}
function load(row) {
  current=row;
  const b=notes.get(row.group), i=visible.indexOf(row);
  $('items').value=row.id;
  put('position',(i+1)+' / '+visible.length);
  $('prev').disabled=$('next').disabled=visible.length===1;
  put('who',row.id+'  ·  '+(b.url?(sample?'Dated paraphrase':'Linked note'):'Practice only'));
  put('subject',row.focus);
  put('writer',(b.role==='publisher'?'Marked as publisher':'Other writer · verify authority')+'  ·  '+b.at.replace('T',' ').replace('Z',' UTC'));
  $('lines').replaceChildren();
  $('line').replaceChildren(option('','Pick a line'));
  for (const [i,s] of b.lines.entries()) {
    const li=el('li');li.append(el('span','L'+(i+1),'seq'),el('span',s));$('lines').append(li);
    $('line').append(option(i+1,'Line '+(i+1)));
  }
  const others=b.targets.filter(t=>t.id!==row.id).map(t=>t.focus);
  put('siblings',others.length?'Other items under review · '+others.join(' / '):'');
  $('links').replaceChildren();
  if (b.url) {
    const link=el('a','Check the original on GitHub ↗');
    link.href=b.url;link.target='_blank';link.rel='noreferrer noopener';$('links').append(link);
  } else put('links','No linked source. This note is for practice.');
  const pick=decisions.get(row.id);
  for (const r of document.querySelectorAll('input[name="effect"]')) r.checked=r.value===pick?.[0];
  $('line').value=pick?.[1]||'';
  setLineState();changed();put('message','');updateCount();
  $('raw').open=false;
  if (pick) reveal();
}
function chooseView(id) {
  const fn=filters.find(([value])=>value===$('view').value)[2];
  visible=data.filter(fn);
  $('items').replaceChildren(...visible.map(r=>option(r.id,r.id+' · '+r.focus)));
  load(visible.find(r=>r.id===id)||visible[0]);
}
function reveal() {
  const row=current, b=notes.get(row.group), pick=decisions.get(row.id), key=sample?desk.key[row.id]:null;
  revealed=true;
  $('result').hidden=false;
  const result=$('analysis'), note=$('comparison');
  put('verdict',names[row.state]);
  result.replaceChildren(el('p','Spark · '+describe(row.effect,row.line)));
  if (pick) result.append(el('p','Your saved call · '+describe(...pick)));
  if (key) result.append(el('p','Sample key · '+describe(...key)));
  note.className=row.state!=='kept' || (key && (row.effect!==key[0] || row.line!==key[1]))?'alert':'';
  note.replaceChildren();
  if (row.flags.length) for (const code of row.flags) note.append(el('p',desk.reasons[code]));
  else if (row.state==='kept') note.append(el('p','No conflict detected. Both readings can still be wrong.'));
  if (sample && row.id==='R14') note.append(el('p','The check missed “already signed up.” The key treats the named shift as filled. Ask whether the team needs another volunteer.'));
  if (sample && row.id==='R07') note.append(el('p','The post covers a journal speedup. It says nothing about a search latency fix.'));
  if (sample && row.id==='R16') note.append(el('p','The writer asks for an editor and wants rates today. The transcript in the next line is a separate job.'));
  note.append(el('p','Original route · '+routes[row.route]));
  if (b.role!=='publisher' && row.route!=='writer') note.append(el('p','The source is marked as another writer. Confirm with the publisher.'));
  if (!b.url && row.route!=='practice') note.append(el('p','Practice only. No linked source.'));
  $('rawInfo').replaceChildren();
  row.readings.forEach(([answer,effect,line,stop,ms],i)=>{
    const p=el('p',(i?'Reversed':'As written')+' · ');
    p.append(el('code',answer||'unusable'),document.createTextNode(' → '+describe(effect,line)+' · '+stop+' · '+ms+' ms'));
    $('rawInfo').append(p);
  });
  if (row.line) $('rawInfo').append(el('p','The green bar marks the jointly cited line. A dashed outline marks your line.'));
  annotate(pick?.[1]||Number($('line').value));
  put('message',pick ? (key ? (pick[0]===key[0] && pick[1]===key[1]?'Saved. Both fields match the sample key.':'Saved. Your call differs from the sample key.'):'Call saved in this tab.') : 'Readings shown. No decision saved.');
}
function move(step) {
  load(visible[(visible.indexOf(current)+step+visible.length)%visible.length]);
  if (matchMedia('(max-width:865px)').matches) $('subject').focus();
}
$('view').onchange=()=>chooseView();
$('items').onchange=()=>load(visible.find(r=>r.id===$('items').value));
$('next').onclick=()=>move(1);
$('prev').onclick=()=>move(-1);
$('line').onchange=changed;
$('compare').onclick=()=>{
  const effect=selected(), line=Number($('line').value);
  if (!effect){put('message','Choose a status first.');$('radios').querySelector('input').focus();return;}
  if (effect!=='absent' && !line){put('message','Choose the line supporting that status.');$('line').focus();return;}
  decisions.set(current.id,[effect,line]); updateCount();reveal();
};
$('show').onclick=reveal;
$('reset').onclick=()=>{decisions.delete(current.id);load(current);put('message','Saved call cleared.');$('compare').focus();};
$('csv').onclick=()=>{
  const blob=new Blob([csv(desk,decisions)],{type:'text/csv;charset=utf-8'});
  const link=el('a');link.href=URL.createObjectURL(blob);link.download='review.csv';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
intro();
chooseView(current.id);
