// Second check on an existing pair. It only asks for review. Never infer a new status here.
const splitWords = value => value.normalize('NFKC').toLowerCase()
  .replace(/(\p{Script=Han})/gu,' $1 ').match(/[\p{L}\p{N}]+/gu) || [];
const invites = /\b(?:please\s+(?:also\s+)?(?:send|submit|share|email|post|file)|(?:we\s+)?(?:welcome|invite|accept|are accepting))\s+(?:(?:us|your|a|an|new|more|fresh|short|another)\s+){0,3}(?:quotes?|estimates?|proposals?|pitches|bids?|samples?|submissions?|applications?|patches|pull requests?|entries|offers?)\b|\b(?:applications?|new submissions?|new bids?)\s+(?:are|remain)\s+(?:welcome|open)\b|\b(?:we\s+)?(?:still\s+)?need\s+(?:a|an)\s+(?:designer|editor|writer|artist|developer|translator|volunteer)\b|(?:\u4ecd|\u4f9d\u7136|\u7ee7\u7eed)?\u6b22\u8fce(?:\u5927\u5bb6)?(?:\u63d0\u4ea4|\u7533\u8bf7|\u62a5\u540d|\u6295\u7a3f|\u62a5\u4ef7)|\u8bf7(?:\u76f4\u63a5)?(?:\u53d1\u6765|\u63d0\u4ea4|\u53d1\u9001)(?:\u4e00\u4efd|\u4f60\u7684)?(?:\u6837\u7a3f|\u62a5\u4ef7|\u7533\u8bf7|\u65b9\u6848)/iu;
const closed = /\b(?:not accepting|no longer (?:open|taking|accepting)|do not (?:send|submit|apply)|no (?:more|new|further) (?:bids|pitches|applications|submissions)|closed to new|already (?:filled|awarded|hired|assigned))\b|\u5df2(?:\u7ecf)?(?:\u622a\u6b62|\u9009\u5b9a|\u62db\u6ee1|\u5408\u5e76)|\u4e0d\u518d(?:\u63a5\u53d7|\u62db\u52df|\u5f81\u96c6)/iu;
const cond = /\b(?:if|once|would|might|unless|after approval|do not|don't|cannot|not yet|can't|could|did not|whether)\b|\u5982\u679c|\u5047\u5982|\u9664\u975e|\u6682\u4e0d|\u4e0d\u8981/iu;
function span(haystack,needle) {
  if (!needle.length) return false;
  return haystack.some((_,i)=>needle.every((word,k)=>haystack[i+k]===word));
}
export function conflicts(row, bulletin) {
  const focus=splitWords(row.focus);
  if (!row.effect || !focus.length) return [];
  if (row.effect==='absent') {
    return bulletin.lines.some(line=>span(splitWords(line),focus)) ? ['named'] : [];
  }
  const text=bulletin.lines[row.line-1], words=splitWords(text);
  const flags=[];
  if (!span(words,focus)) {
    // Do not reject "X and Y manuals" for X simply because only Y has the suffix.
    for (const other of bulletin.targets) {
      if (other.id===row.id) continue;
      const rival=splitWords(other.focus);
      const diff=focus.filter(w=>!rival.includes(w));
      if (diff.length && span(words,rival) && diff.every(w=>!words.includes(w))) {
        flags.push('sibling');
        break;
      }
    }
  }
  if (row.effect==='wait' && invites.test(text) && !closed.test(text) && !cond.test(text)) {
    flags.push('invitation');
  }
  if (row.effect==='open' && closed.test(text)) flags.push('closure');
  return flags;
}
export const reasons=Object.freeze({
  named:'Both reads said absent, but the exact item appears in a statement.',
  sibling:'The citation names a different item. None of the words that distinguish this one appear.',
  invitation:'The citation invites work. Both reads said to wait.',
  closure:'The citation includes wording that may close the opportunity.'
});
export function examine(bulletins,rows) {
  const out=[];
  let index=0;
  for (const b of bulletins) {
    for (const target of b.targets) {
      const row=rows[index++];
      if (!row || row.group!==b.id || row.id!==target.id || row.focus!==target.focus ||
          row.source!==b.url || row.source_role!==b.role || row.as_of_utc!==b.at ||
          (row.line>0 && row.source_sentence!==b.lines[row.line-1])) {
        throw Error('The delivered rows do not match the source bulletins. Check this run first.');
      }
      const flags=conflicts(row,b);
      const state=!row.effect?'held':flags.length?'look':'kept';
      out.push({id:row.id,flags,state});
    }
  }
  if(index!==rows.length) throw Error('Unexpected extra row.');
  return out;
}
