// Optional. Run with an installed playwright-core and a local browser.
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const sample=require('./practice/fixtures.json');
const file=pathToFileURL(join(__dirname,'index.html')).href;
const channel=process.argv[2]||'chrome';
assert(['chrome','msedge'].includes(channel));
const data=notes=>Buffer.from(JSON.stringify(notes,null,2)+'\n');
const note=(n,i)=>({name:'note'+i+'.json',mimeType:'application/json',buffer:data([n])});

async function check(){
  const browser=await chromium.launch({channel,headless:true});
  try{
    const context=await browser.newContext({offline:true,acceptDownloads:true});
    const p=await context.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',req=>{if(!/^(file|about|data|blob):/.test(req.url()))errors.push(req.url());});
    p.setDefaultTimeout(6000);
    const get=s=>p.locator(s);
    const click=s=>get(s).click();
    const counts=async expected=>{
      const totals=await get('.metrics strong').allTextContents();
      assert.deepEqual(totals.map(Number),expected);
    };
    async function save(wanted){
      const [download]=await Promise.all([p.waitForEvent('download'),click('#save')]);
      assert.equal(download.suggestedFilename(),'current.json');
      const bytes=readFileSync(await download.path());
      assert.deepEqual(bytes,data(wanted));
      await download.delete();
      return {name:'current.json',mimeType:'application/json',buffer:bytes};
    }
    async function open(input){
      await get('#previousFile').setInputFiles(input);
      await get('#notice').filter({hasText:'Previous list loaded'}).waitFor();
      await counts([3,3,0,0,0]);
    }

    await p.goto(file);
    await counts([23,19,4,0,8]);
    await save(require('../watch/fourth.json'));
    await click('#blank');
    const files=sample.first.map(note);
    await get('#moreFiles').setInputFiles(files);
    await get('#notice').filter({hasText:'Added 2 messages'}).waitFor();
    await counts([3,0,3,0,6]);
    await get('#moreFiles').setInputFiles(files);
    await get('#formError').filter({hasText:'No files added'}).waitFor();
    await open(await save(sample.first));

    await click('[data-message="Cover"]');
    await get('#at').fill('2026-10-16 17:15:27+08:00');
    await get('#role').selectOption('publisher');
    await get('#lines').fill(sample.next[1].lines.join('\n'));
    await click('#apply');
    await counts([3,2,1,0,2]);
    await open(await save(sample.next));

    await click('[data-message="Guide"]');
    await click('#remove');await click('#yes');
    await counts([1,1,0,2,0]);
    await save(sample.removed);
    await click('#undo');
    await counts([3,3,0,0,0]);
    await save(sample.next);
    for(const width of [320,390,768,1024,1440]){
      await p.setViewportSize({width,height:850});
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    assert.deepEqual(errors,[]);
    console.log(channel,'checked input files, two reopens, an edit, a removal, undo and five widths offline.');
  }finally{await browser.close();}
}

check().catch(error=>{console.error(error);process.exitCode=1;});
