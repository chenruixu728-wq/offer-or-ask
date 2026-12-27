// The optional four-check example uses only public paraphrases.
function showHistory(r) {
  const track=$('past'), buttons=$('moments'), panel=$('archive');
  const labels=['Payment question','Author reply','Saved correction','Returning task'];
  const ids=['P13','P35','P33','P32'];
  const tours=$('caseLinks');
  if (!tours.children.length) {
    for (const [i,id] of ids.entries()) {
      const b=node('button',labels[i]);
      b.dataset.case=id;
      b.onclick=()=>openId(id,true);
      tours.append(b);
    }
  }
  for (const b of tours.children) pressed(b,b.dataset.case===r.id);
  track.hidden=false;
  buttons.replaceChildren();panel.replaceChildren();panel.hidden=true;
  const render=(button,number,item)=>{
    const close=button.getAttribute('aria-expanded')==='true';
    for (const b of buttons.children) b.setAttribute('aria-expanded',String(!close && b===button));
    panel.replaceChildren();
    panel.hidden=close;
    if (close) return;
    const heading=node('h3','Check '+number+' · '+(item?'Recorded message':'No record'));
    panel.append(heading);
    if (!item) {
      panel.append(node('p','This task was missing from the supplied list. Its status was unknown.'));
      return;
    }
    const role=item.role==='publisher'?'Marked publisher':'Other participant';
    panel.append(node('p',role+' · '+item.at.substring(0,10)+' · '+item.at.slice(11,19)+' UTC','quiet'));
    const lines=node('ol');
    for (const line of item.lines) lines.append(node('li',line));
    const warning=item.effect==='open' && (item.role!=='publisher'||!item.url) ? ' · unconfirmed' : '';
    const answer=item.effect ? status([item.effect,item.line])+warning : 'On hold';
    panel.append(lines,node('p','Spark at check '+item.readAt+' · '+answer),
      node('p','Simulated review · '+(item.choice?status(item.choice):'No choice on file')));
    if (item.url) {
      const a=node('a','Open the original message ↗');
      a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';panel.append(a);
    }
  };
  for (const {number,items} of examples.trail) {
    const item=items.find(v=>v.id===r.id);
    const b=node('button');
    const name=!item?'Missing':item.readAt===number?'Fresh':'Reused';
    b.append(node('span','Check '+number),document.createTextNode(' '),node('strong',name));
    b.setAttribute('aria-controls','archive');
    b.setAttribute('aria-expanded','false');
    b.dataset.reason=!item?'missing':item.readAt===number?'read':'reuse';
    b.onclick=()=>render(b,number,item);
    buttons.append(b);
  }
}
