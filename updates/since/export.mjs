// Shared by the static page and the offline command. Keep carried choices separate from new ones.
export const names = {
  publisher:'Publisher comment', participant:'Other comment', same:'Unchanged',
  added:'New to list', removed:'Left the list', edited:'Edited record',
  older:'Earlier timestamp', replaced:'Different source or task'
};

export function recover(report, data) {
  if (!data || data.version!=='since-review-v1' || data.signature!==report.signature)
    throw Error('This progress file belongs to another comparison.');
  const sizes = new Map(report.later.flatMap(n=>n.targets.map(t=>[t.id,n.lines.length])));
  if (!Array.isArray(data.choices) || data.choices.length>sizes.size)
    throw Error('Unexpected decision count.');
  const choices = new Map();
  for (const row of data.choices) {
    if (!Array.isArray(row) || row.length!==3) throw Error('Expected a target, status and line.');
    const [id,status,line] = row;
    if (!sizes.has(id) || choices.has(id) || !['open','wait','taken','absent'].includes(status) ||
        !Number.isInteger(line) || line<0 || line>sizes.get(id) || (line===0)!==(status==='absent'))
      throw Error('Check the target, status and statement number.');
    choices.set(id,[status,line]);
  }
  return choices;
}

export function progress(report, choices) {
  const data={version:'since-review-v1',signature:report.signature,
    choices:[...choices].map(([id,pair])=>[id,...pair])};
  recover(report,data);
  return data;
}

export function sourceCheck(row, note) {
  if (!row.after) return 'missing, availability unknown';
  if (row.returnedFrom) return 'returned after a gap, check availability';
  if (row.kind==='older') return 'check chronology';
  if (row.kind==='replaced') return 'check identity';
  if (note.role!=='publisher') return 'participant, unconfirmed';
  if (!note.url) return 'no source link';
  if (!row.after.effect) return 'review the pair';
  if (row.after.effect==='absent') return 'no identified statement';
  return 'verify at source';
}

function csvCell(value) {
  let s=String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(s)) s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}

export function spreadsheet(report, choices=new Map()) {
  const selected=recover(report,progress(report,choices));
  const old = new Map(report.earlier.map(m=>[m.id,m])), current=new Map(report.later.map(m=>[m.id,m]));
  const out=[['item','change','changed_fields','prior_focus','focus','prior_message','prior_time_utc',
    'current_message','current_time_utc','reported_role','old_pair','old_line','source_of_reading',
    'first','first_line','reverse','reverse_line','pair','pair_line','pair_statement',
    'route','check','earlier_choice','earlier_choice_line','earlier_choice_state',
    'new_choice','new_choice_line','new_choice_statement','trace_sha256','receipt_sha256',
    'source_check','wording_flags','example_writer_match']];
  if (report.watch) out[0].push('check_number','last_seen_before_gap','prior_read_at',
    'current_read_at','earlier_choice_made_at','prior_trace_sha256','prior_receipt_sha256');
  for (const r of report.rows) {
    const m=old.get(r.before?.group), n=current.get(r.after?.group), prev=r.before, now=r.after;
    const [a,b]=now?.readings || [], decision=selected.get(r.id);
    const provenance=report.watch ? report.origins.byCheck[now?.readAt] : report.origins[r.origin];
    out.push([r.id,names[r.kind],r.fields.join(' '),prev?.focus,now?.focus,m?.url,m?.at,
      n?.url,n?.at,n?.role,prev?.effect,prev?.line,r.origin,a?.[1],a?.[2],b?.[1],b?.[2],
      now?.effect,now?.line,n?.lines[now?.line-1],now?.route,now?.state,
      r.prior?.[0],r.prior?.[1],r.prior?(r.carried?'retained':'retired'):'',
      decision?.[0],decision?.[1],n?.lines[decision?.[1]-1],
      provenance?.traceSha256,provenance?.receiptSha256,sourceCheck(r,n),now?.flags.join(' '),
      report.study?.notes[n?.id]?.samePoster]);
    if (report.watch) {
      const prior=report.origins.byCheck[prev?.readAt];
      out.at(-1).push(report.watch.number,r.returnedFrom,prev?.readAt,now?.readAt,r.decidedAt,
        prior?.traceSha256,prior?.receiptSha256);
    }
  }
  return '\uFEFF'+out.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
