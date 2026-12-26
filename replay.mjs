// Replay the fixed, recorded predictions with the actual Harness skill. This never runs a model.
import { copyFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { ROOT, save } from './lib/shared.mjs';
import { deliver, negativeTests } from './lib/delivery.mjs';
const dir=resolve(process.argv[2] || 'runs/replay');
await mkdir(resolve(dir,'..'),{recursive:true});
await mkdir(dir);
await copyFile(join(ROOT,'sample/notes.json'),join(dir,'notes.json'));
await copyFile(join(ROOT,'evidence/native.json'),join(dir,'trace.json'));
console.log('Recorded model decisions. Re-running the delivery step only.');
await deliver(dir);
const rejects=await negativeTests(dir,join(dir,'negative'));
await save(join(dir,'rejections.json'),rejects);
console.log(rejects);
