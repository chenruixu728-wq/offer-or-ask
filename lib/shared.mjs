import { readFile, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const HARNESS = resolve(process.env.SPARK_HARNESS || join(ROOT, '../harness'));
export const PIN = '241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6';
export const WEIGHT = {
  repo: "XHToken/Spark-X2.6-1.7B-GGUF",
  revision: "547ea7e236a6021ff027eab8e393f1bc38b6de81",
  file: "Spark-X2.6-1.7B-Q4_K_M.gguf",
  sha256: "7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7"
};
export const json = async path => JSON.parse(await readFile(path, 'utf8'));
export const save = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + '\n', {flag:'wx'});
export const core = name => import(pathToFileURL(join(HARNESS,'packages/core/src',name)).href);
export const hash = str => createHash('sha256').update(str).digest('hex');
export async function fileHash(path) {
  const h = createHash('sha256');
  for await (const piece of createReadStream(path)) h.update(piece);
  return h.digest('hex');
}
export function checkRows(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 250) throw Error('Expected 1–250 notes');
  const ids = new Set();
  for (const r of rows) {
    if (typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(r.id) || ids.has(r.id)) throw Error('Invalid or duplicate row ID');
    ids.add(r.id);
    for (const [key,max] of [['name',100],['note',1200]]) {
      if (typeof r[key] !== 'string' || !r[key].trim() || r[key].length > max) throw Error('Invalid ' + key + ' on ' + r.id);
    }
    if (!['organizer','applicant','fixture','unknown'].includes(r.author)) throw Error('Unknown author class');
    if (!['check','closed','no_access','wrong_device','already_awarded','in_review'].includes(r.gate)) throw Error('Unknown gate');
    if (typeof r.url !== 'string' || (r.url && !/^https:\/\/github\.com\/[a-z0-9._-]+\/[a-z0-9._-]+\/[a-z0-9./_#-]+$/i.test(r.url))) throw Error('Expected a public GitHub link or an empty URL');
  }
}

