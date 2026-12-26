import { spawnSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { examine, reasons } from './conflicts.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const read = path => readFileSync(join(here, path), 'utf8');
const python = process.env.SPARK_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

export function checked(source) {
  const result = spawnSync(python, ['-I', '-B', '-X', 'utf8', join(here, 'proof.py'), source],
    { windowsHide: true, maxBuffer: 8 << 20, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Could not verify the original delivery.\n' + result.stderr);
  const input = JSON.parse(result.stdout);
  // All flags are fixed before the example answer key is read.
  return makeDesk(input);
}

export function makeDesk({notes, rows, sourceSha256, traceSha256, started, elapsedMs}) {
  const checks = examine(notes, rows);
  const data = rows.map((r, i) => {
    const [a, z] = r.reads;
    const read = t => [t.answer, t.effect, t.line, t.stop, t.ms];
    return {
      id:r.id, group:r.group, focus:r.focus, route:r.next_check,
      effect:r.effect, line:r.line, readings:[read(a),read(z)],
      state:checks[i].state, flags:checks[i].flags,
    };
  });
  return { notes, data, sourceSha256, traceSha256, started, elapsedMs, reasons };
}

export function measure(desk, key) {
  const result = {correct:[], wrong:[], caught:[], cost:[], held:[]};
  if (Object.keys(key).length !== desk.data.length) throw Error('Different target counts');
  for (const row of desk.data) {
    if (!Object.hasOwn(key, row.id)) throw Error('Missing target ' + row.id);
    const [effect, line] = key[row.id];
    if (row.state === 'held') result.held.push(row.id);
    else {
      const exact = row.effect === effect && row.line === line;
      const bucket = row.state === 'look' ? (exact ? 'cost' : 'caught') : (exact ? 'correct' : 'wrong');
      result[bucket].push(row.id);
    }
  }
  return result;
}

export function withKey(desk) {
  const key = JSON.parse(read('answer-key.json'));
  return { ...desk, key, evaluation:measure(desk,key) };
}

export const cell = value => {
  let s = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"','""') + '"';
};

export function csv(desk, decisions = new Map()) {
  const fields = [['item_id','focus','second_check','reasons','pair_effect','original_line',
    'cited_statement','first_reply','reverse_reply','original_route','writer','as_of_utc','source',
    'reviewer_effect','reviewer_line','reviewer_statement','trace_sha256']];
  const notes = new Map(desk.notes.map(n => [n.id,n]));
  for (const r of desk.data) {
    const b = notes.get(r.group);
    const pick = decisions.get(r.id);
    fields.push([r.id,r.focus,r.state,r.flags.join(' '),r.effect,r.line,b.lines[r.line-1],
      r.readings[0][0],r.readings[1][0],r.route,b.role,b.at,b.url,pick?.[0],pick?.[1],
      pick ? b.lines[pick[1]-1] : '',desk.traceSha256]);
  }
  return '\uFEFF' + fields.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function page(desk) {
  // Embed plain data, never markup from the input. Source buttons can only open verified GitHub links.
  const json = JSON.stringify(desk).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  const script = 'const cell = '+cell.toString()+';\n'+csv.toString()+'\n'+read('screen.js');
  return read('frame.html').replace('@@DESK@@', () => json).replace('@@SCRIPT@@', () => script);
}

export function deliver(source, folder) {
  const run = checked(source);
  const desk = source === '--example' ? withKey(run) : run;
  const html = page(desk), table = csv(desk);
  mkdirSync(folder); // A failed verification or a pre-existing destination gets no output.
  writeFileSync(join(folder,'index.html'), html, {flag:'wx'});
  writeFileSync(join(folder,'review.csv'), table, {flag:'wx'});
  return desk;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 2) throw Error('node updates/review/desk.mjs --example|RUN_DIRECTORY NEW_DIRECTORY');
  const desk = deliver(...args);
  console.log('Verified', desk.data.length, 'items in', desk.notes.length, 'notes.');
  for (const state of ['held','look','kept']) console.log(state, desk.data.filter(x=>x.state===state).length);
  console.log('Open index.html in the new directory. The review is separate from the original files.');
}
