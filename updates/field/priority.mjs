// This module gets the verified readings and source metadata only. No answer key.
export const limit = 8;
export const labels = [
  'Check the cited statement',
  'Resolve two different or incomplete readings',
  'Confirm who invited applicants',
  'Check the invitation is still current',
  'Review the remaining statements'
];

export function priority(row, note) {
  if (row.state === 'look') return 0;
  if (row.state === 'held') return 1;
  if (row.effect === 'open') return note.role !== 'publisher' || !note.url ? 2 : 3;
  return 4;
}

// The source is the unit of effort. Preserve comment fragments, include repeated
// entries for the same link together and give each unlinked practice note its own slot.
export function schedule({notes, data}, newest = false) {
  const byUrl = new Map(), byGroup = new Map();
  for (const note of notes) {
    const key = note.url || 'practice/' + note.id;
    if (!byUrl.has(key)) {
      byUrl.set(key, {url:note.url, groups:[], ids:[], at:note.at, tier:4, index:byUrl.size});
    }
    const item = byUrl.get(key);
    if (item.at < note.at) item.at = note.at;
    item.groups.push(note.id);
    byGroup.set(note.id, {item, note});
  }
  for (const row of data) {
    const {item, note} = byGroup.get(row.group);
    item.tier = Math.min(item.tier, priority(row, note));
    item.ids.push(row.id);
  }
  return [...byUrl.values()].sort((a,b) =>
    (newest ? 0 : a.tier - b.tier) ||
    (a.at === b.at ? a.index - b.index : (a.at > b.at ? -1 : 1)));
}
