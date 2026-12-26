import { resolve,join } from 'node:path';
import { deliver, negativeTests } from './lib/delivery.mjs';
import { save } from './lib/shared.mjs';
const dir=resolve(process.argv[2] || 'runs/live');
await deliver(dir);
if (process.argv.includes('--test')) {
  const rejects=await negativeTests(dir,join(dir,'negative'));
  await save(join(dir,'rejections.json'),rejects);
  console.log(rejects);
}
