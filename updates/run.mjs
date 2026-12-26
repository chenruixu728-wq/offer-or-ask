import { mkdir, copyFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deliver, negativeTests } from './delivery.mjs';
import { run } from './infer.mjs';

const here=fileURLToPath(new URL('./',import.meta.url));
const [command, ...args]=process.argv.slice(2);
const example=join(here,'demo');

if(command==='replay' && args.length===1){
  const out=resolve(args[0]);
  await mkdir(resolve(out,'..'),{recursive:true});
  await mkdir(out);
  for(const f of ['bulletins.json','trace.json'])await copyFile(join(example,f),join(out,f),1);
  console.log('Replaying saved labels. No local model is starting.');
  await deliver(out);
  console.log(await negativeTests(out));
}else if(command==='live' && args.length===2){
  const [input,out]=args;
  await run(input,out,'anchor');
  await deliver(out);
  console.log(await negativeTests(out));
}else if(command==='finish' && args.length===1){
  await deliver(args[0]);
  console.log(await negativeTests(args[0]));
}else {
  console.error('node updates/run.mjs replay NEW_DIR | live INPUT.json NEW_DIR | finish TRACE_DIR');
  process.exitCode=2;
}
