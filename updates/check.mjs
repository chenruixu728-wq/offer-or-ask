import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const py=process.env.SPARK_PYTHON||(process.platform==='win32'?'python':'python3');
const run=(bin,...args)=>{
  const attempt=spawnSync(bin,args,{cwd,windowsHide:true,stdio:'inherit'});
  if(attempt.error)throw attempt.error;
  if(attempt.status!==0)process.exit(attempt.status||1);
};
const python=(...args)=>run(py,'-B','-X','utf8',...args);
python('tests/test_policy.py');
python('tests/test_first_delivery.py');
python('tests/verify.py');
python('updates/tests/test_delivery.py');
python('updates/verify.py','updates/demo');
python('updates/verify.py','updates/challenge');
python('updates/tests/summary.py');
python('updates/tests/history.py');
run(process.execPath,'updates/tests/traces.mjs');
run(process.execPath,'--test','updates/tests/desk.test.mjs','updates/tests/second.test.mjs','updates/tests/field.test.mjs',
  'updates/since/test.mjs','updates/watch/watch.test.mjs',
  'updates/prepare/model.test.mjs','updates/prepare/practice.test.mjs');
console.log('Local file checks complete. No model, browser, npm install or network needed.');
