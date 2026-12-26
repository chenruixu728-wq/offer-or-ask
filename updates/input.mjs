import {createHash} from 'node:crypto';
import { strict as assert } from 'node:assert';
const ident = /^[A-Za-z0-9_-]{1,32}$/;
const link = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull)\/[1-9]\d*(?:#(?:issuecomment|discussion_r)-?\d+)?$/;
function exact(obj, keys) {
  assert(obj && !Array.isArray(obj) && typeof obj === 'object');
  assert.deepEqual(Object.keys(obj).sort(), keys.split(' ').sort(), 'Check input fields');
}
function text(s, limit) {
  assert(typeof s === 'string' && s === s.trim() && s && Buffer.byteLength(s) <= limit &&
    !/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uD800-\uDFFF]/u.test(s), 'Use a short, single line of plain text');
}
export const digest = s => createHash('sha256').update(s).digest('hex');
export function tasks(data) {
  assert(Array.isArray(data) && data.length > 0 && data.length <= 60, 'Expected 1 to 60 bulletins');
  const ids = new Set(), bulletins = new Set(), work = [];
  for (const b of data) {
    exact(b,'id role at url lines targets');
    assert(ident.test(b.id) && typeof b.id === 'string' && !bulletins.has(b.id),'Invalid or duplicate bulletin ID');
    bulletins.add(b.id);
    assert(typeof b.url === 'string' && (b.url === '' || (b.url.length <= 350 && link.test(b.url) &&
      !b.url.endsWith('\n') && new URL(b.url).href===b.url)), 'Use an issue or pull request URL, or an empty string for practice');
    assert(['publisher','other'].includes(b.role),'Mark uncertain sources as other');
    assert(typeof b.at==='string' && /^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\dZ$/.test(b.at) &&
      !isNaN(Date.parse(b.at)) && new Date(b.at).toISOString().replace('.000Z','Z')===b.at, 'Use an actual UTC timestamp');
    assert(Array.isArray(b.lines) && b.lines.length>=2 && b.lines.length<=6 &&
      new Set(b.lines).size===b.lines.length,'Use 2 to 6 distinct statements');
    b.lines.forEach(s=>text(s,400));
    assert(Buffer.byteLength(b.lines.join(''))<=1600,'Bulletin too long');
    assert(Array.isArray(b.targets) && b.targets.length,'No work items');
    for (const t of b.targets) {
      exact(t,'id focus');
      assert(typeof t.id==='string' && ident.test(t.id) && !ids.has(t.id),'Invalid or duplicate item ID');
      ids.add(t.id); text(t.focus,180);
      work.push({id:t.id,focus:t.focus,group:b.id,lines:b.lines});
    }
  }
  assert(work.length<=120,'Use up to 120 items');
  return work;
}

export function question(focus, lines) {
  return JSON.stringify({target:focus,statements:lines.map((s,i)=>[i+1,s])});
}
export function mapAnswer(content, stop, length, reversed) {
  const m=typeof content==='string' && /^\s*(open|taken|wait|absent)\s+([0-6])\s*$/i.exec(content);
  if (stop!=='stop' || !m || +m[2]>length || (m[1].toLowerCase()==='absent') !== (m[2]==='0'))
    return {answer:null,effect:null,line:null};
  const offset=+m[2];
  return {answer:content.trim(),effect:m[1].toLowerCase(),line:offset&&reversed?length+1-offset:offset};
}
