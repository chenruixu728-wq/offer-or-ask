// Optional browser integration test. Only run this with the bundled public sample.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

(async()=>{
  const base=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../demo');
  const shots=process.argv[3]?path.resolve(process.argv[3]):null;
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const audit=JSON.parse(fs.readFileSync(path.join(base,'audit.json'),'utf8'));
  const saved=path.resolve(__dirname,'../history/choices.json');
  const url=pathToFileURL(path.join(base,'updates.html')).href;
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--no-first-run']});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1440,height:920}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',req=>{if(!/^(blob|data|file):/.test(req.url()))errors.push(req.url())});
    p.setDefaultTimeout(6000);
    const at=x=>p.locator(x);
    const snap=async name=>{
      if(shots)await p.screenshot({path:path.join(shots,name+'.png'),fullPage:true});
    };
    const download=async id=>{
      const wait=p.waitForEvent('download');
      await at(id).click();const d=await wait;
      return fs.readFileSync(await d.path(),'utf8');
    };
    const loadJSON=async data=>at('#file').setInputFiles({
      name:'choices.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
    });
    await p.goto(url);
    assert.deepEqual(errors,[]);
    assert.equal(await at('.pick').count(),25);
    await snap('01-compare');
    await at('#prepare').click();
    assert.equal(await at('#role').inputValue(),'other');
    assert.equal(await at('#noteID').inputValue(),'Collections');
    await at('#role').selectOption('publisher');
    const supplied=JSON.parse(fs.readFileSync(path.join(base,'bulletins.json'),'utf8'));
    const rebuilt=JSON.parse(await download('#build'));
    assert.deepEqual(rebuilt,[supplied[0]]);
    await at('#newNote').click();
    assert.equal(await at('#role').inputValue(),'other');
    await at('#build').click();
    assert.match(await at('#formAlert').innerText(),/statements/);
    await at('#sentences').fill('East pier needs an illustrator.\nWest pier is assigned.');
    await at('#targets').fill('A1 East pier\nA1 West pier');
    await at('#build').click();
    assert.match(await at('#formAlert').innerText(),/unique/);
    await at('#targets').fill('A1 East pier\nA2 West pier');
    const privateDraft=JSON.parse(await download('#build'));
    assert.equal(privateDraft[0].url,'');
    assert.equal(privateDraft[0].role,'other');
    assert.equal(privateDraft[0].targets.length,2);
    await at('#dismiss').click();
    await at('#prepare').click();
    await snap('06-input');
    await at('#dismiss').click();
    await at('#siblings [data-id=U02]').click();
    await at('#flipped').click();
    assert.equal(await at('.statement.current .num').textContent(),'01');
    assert.equal(await at('.statement.current').getAttribute('data-line'),'2');
    assert.match(await at('#reverse').innerText(),/open 1 → L2/);
    await at('[data-action=check]').click();
    await snap('02-reverse');
    await at('#locale').click();
    await snap('02-reverse-zh');
    assert.equal(await at('#focus').innerText(),'快手视频合集');
    await at('#locale').click();
    const myFile=JSON.parse(await download('#save'));
    assert.equal(myFile.records.length,1);
    assert.equal(myFile.records[0].id,'U02');
    assert.equal(myFile.records[0].action,'check');
    assert(!JSON.stringify(myFile).includes('github'));
    await at('#filters').selectOption('active');
    const csv=await download('#csv');
    const lines=csv.trim().split('\r\n');
    assert.equal(lines.length,4);
    assert.match(lines[1],/^"U02",.*,"check"$/);
    assert(!csv.includes('"U01"'));
    await at('#filters').selectOption('all');
    await at('#search').fill('no-existing-item-123');
    assert(await at('#desk').isHidden());
    assert(await at('#csv').isDisabled());
    await at('#reset').click();
    await p.reload();
    assert(await at('#save').isDisabled());
    await loadJSON(myFile);
    await at('#message').filter({hasText:'Applied 1 (U02)'}).waitFor();
    await at('#example').click();
    assert.match(await at('#message').innerText(),/Applied 1 \(U01\).*skipped 1 \(U05\)/);
    assert.match(await at('#focus').innerText(),/Toutiao/);
    assert.match(await at('#past').innerText(),/Two days later/);
    assert.equal(await at('#selection').innerText(),'No decision yet');
    await snap('03-change');
    await at('#close').click();
    await at('#file').setInputFiles(saved);
    await at('#banner').waitFor();
    assert.match(await at('#message').innerText(),/skipped 1 \(U05\)/);
    await at('#filters').selectOption('chosen');
    assert.equal(await at('.pick').count(),2);
    await at('#filters').selectOption('all');
    await at('#close').click();
    await loadJSON({format:myFile.format,records:[...myFile.records,...myFile.records]});
    await at('#message').filter({hasText:'unchanged'}).waitFor();
    assert.equal(JSON.parse(await download('#save')).records.length,2);
    await p.goto(url+'#id=U13');await p.reload(); // reload to read the new fragment
    assert.match(await at('#route').innerText(),/differ/);
    assert.equal(await at('.statement.current').count(),0);
    await snap('04-held');
    await at('#search').fill('T04');
    assert.match(await at('#route').innerText(),/Incomplete/);
    assert.equal(await at('.statement.current').count(),0);
    await at('#search').fill('T05');
    assert.match(await at('#route').innerText(),/writer/);
    assert.equal(await at('.actions a').count(),0);
    await p.goto(url);await p.reload();
    for(const r of audit.rows){
      await at('#queue [data-id="'+r.id+'"]').click();
      assert.equal(await at('#index').textContent(),r.id+' / '+r.group);
      for(const order of ['normal','flipped']){
        await at('#'+order).click();
        const highlighted=await at('.statement.current .sentence').allTextContents();
        assert.deepEqual(highlighted,r.line?[r.source_sentence]:[]);
        const source=await at('.actions a').all();
        assert.equal(source.length,r.source?1:0);
        if(r.source)assert.equal(await source[0].getAttribute('href'),r.source);
      }
    }
    const widths=[320,360,390,550,780,800,960,1050,1100,1280,1440,1920];
    for(const width of widths){
      await p.setViewportSize({width,height:860});
      for(const locale of ['en','zh']){
        if((await at('html').getAttribute('lang')).slice(0,2)!==locale)await at('#locale').click();
        for(const id of ['U01','U10','U13','T08','T12']){
          await at('#queue [data-id="'+id+'"]').click();
          const w=await p.evaluate(()=>document.documentElement.scrollWidth);
          assert(w<=width,'Page overflow at '+[id,locale,width,w].join(' '));
          if(shots&&width===390&&locale==='zh'&&id==='U01')await snap('05-mobile');
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Offline. All 25 items in both orders, filtered CSV, JSON round trip, old choices, invalid file and',
      widths.length*2*5,'responsive views passed.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
