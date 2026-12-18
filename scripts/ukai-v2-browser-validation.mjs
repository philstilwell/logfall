import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const out='/tmp/logfall-browser-check/evidence';
fs.mkdirSync(out,{recursive:true});
const url='http://127.0.0.1:8765/features/did-leaving-the-european-single-market-cause-britains-ai-success/';
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--no-sandbox']});
const result=[];
try {
 for (const [width,height] of [[1280,900],[390,844]]) {
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
  await context.route('https://logfall.com/',route=>route.fulfill({status:200,body:'Expected home-link destination'}));
  await context.route('https://static.cloudflareinsights.com/**',route=>route.abort());
  const page=await context.newPage();
  const errors=[]; page.on('pageerror',err=>errors.push(String(err)));
  const initial=async()=>{
   await page.goto(url);
   await page.locator('.poster-sheet img').first().evaluate(i=>i.decode());
   assert.equal(await page.locator('.case-level').count(),2);
   assert(await page.locator('.case-level').evaluateAll(els=>els.every(e=>!e.open)));
   assert(await page.locator('.poster-sheet img').first().evaluate(i=>i.complete&&i.naturalWidth===1024&&i.naturalHeight===1536));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  const geometry=async(sheet)=>{
   const b=await sheet.boundingBox(), link=sheet.locator('.poster-home'), a=await link.boundingBox();
   assert.equal(await link.getAttribute('href'),'https://logfall.com/');
   const x=(a.x+a.width/2-b.x)/b.width*1024, y=(a.y+a.height/2-b.y)/b.height*1536;
   assert(Math.abs(x-824)<1&&Math.abs(y-42)<1,JSON.stringify({x,y,b,a}));
   return {x,y,poster:b};
  };
  const screenshot=async(label)=>{
   const file=path.join(out,label+'-'+width+'.jpg');
   const buf=await page.screenshot({path:file,type:'jpeg',quality:55});
   const b64=buf.toString('base64');
   for(let i=0;i<b64.length;i+=2400) console.log('SHOT|'+label+'-'+width+'|'+i+'|'+b64.slice(i,i+2400));
  };
  await initial();
  assert.equal(await page.title(),"Did Leaving the European Single Market Cause Britain's AI Success? | LogFall");
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://logfall.com/features/did-leaving-the-european-single-market-cause-britains-ai-success/');
  assert.equal(await page.locator('.feature-suspect-claim').count(),1);
  const color=await page.locator('.feature-suspect-claim').evaluate(e=>getComputedStyle(e).color.match(/\d+/g).map(Number));
  assert(color[0]>color[1]+30&&color[0]>color[2]+30);
  const inline=await geometry(page.locator('.poster-sheet').first());
  await screenshot('initial');
  await page.locator('.poster-home').first().click();
  await page.waitForURL('https://logfall.com/');
  await initial();
  await page.locator('[data-poster-open]').first().focus(); await page.keyboard.press('Enter');
  assert(await page.locator('dialog').evaluate(d=>d.open));
  await page.locator('dialog img').evaluate(i=>i.decode());
  const zoom=await geometry(page.locator('dialog .poster-sheet'));
  await screenshot('zoom');
  await page.keyboard.press('Escape');
  assert(!(await page.locator('dialog').evaluate(d=>d.open)));
  await page.locator('[data-poster-open]').first().click();
  await page.locator('dialog .poster-home').click(); await page.waitForURL('https://logfall.com/');
  await initial();
  await page.locator('.feature-jump-links a').nth(1).focus(); await page.keyboard.press('Enter');
  assert(await page.locator('.case-level').nth(0).evaluate(d=>d.open));
  await page.locator('.feature-jump-links a').nth(2).click();
  assert(await page.locator('.case-level').nth(1).evaluate(d=>d.open));
  const quiz=page.locator('.case-test');
  for(const a of 'abc'){
   await quiz.locator('input[value="'+a+'"]').check();
   assert(await quiz.locator('[data-answer="'+a+'"]').isVisible(),'answer feedback '+a);
   assert(await quiz.locator(a==='b'?'.case-correct':'.case-incorrect').isVisible(),'verdict '+a);
   for(const other of 'abc') if(other!==a) assert(!(await quiz.locator('[data-answer="'+other+'"]').isVisible()),'other feedback '+other);
  }
  await screenshot('quiz');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(errors.length,0,JSON.stringify(errors));
  result.push({width,height,inline,zoom,color,initially_closed:true,home_links_clicked:true,keyboard_zoom_escape:true,jump_links:true,quiz_answers_feedback:true,horizontal_overflow:false,errors});
  console.log('PASS browser assertions '+width+'x'+height);
  await context.close();
 }
 console.log('BROWSER_RESULT '+JSON.stringify(result));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));
} finally {await browser.close()}
