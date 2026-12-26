// Offline evidence viewer for the published sample. The model is never started here.
import { readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT,json } from './lib/shared.mjs';
const files = {
  notes:'sample/notes.json', live:'evidence/native.json', repeat:'evidence/repeat.json',
  score:'tests/results.json', audit:'demo/audit.json',receipt:'demo/receipt.json',reject:'demo/rejections.json'
};
const proof = {};
for(const [key,file] of Object.entries(files))proof[key]=await json(join(ROOT,file));
const tpl=await readFile(join(ROOT,'ui/story.html'),'utf8');
const payload=JSON.stringify(proof).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
await writeFile(join(ROOT,'demo/walkthrough.html'),tpl.replace('__PROOF__',()=>payload));
