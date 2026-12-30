const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 try{
 const page=await browser.newPage({viewport:{width:1360,height:950}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 await page.route('http://localhost/study',r=>r.fulfill({contentType:'text/html',path:path.join(__dirname,'../build/Wechselspiel.html')}));
 await page.goto('http://localhost/study');
 const ready=()=>page.waitForFunction(()=>!document.querySelector('#play').disabled);
 const click=id=>page.click('#'+id),read=id=>page.locator('#'+id).innerText();
 await ready();console.log(await read('status'),errors);
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT,fullPage:true});
 await click('play');await page.waitForTimeout(410);await page.keyboard.press('2');await page.waitForTimeout(400);
 assert.match(await read('status'),/Original B/);assert.ok(parseFloat(await read('time'))>.65);
 await click('play');
 const save=async()=>{
  const d=page.waitForEvent('download');await click('save');return fs.readFileSync(await (await d).path());
 };
 await click('mode-score');const original=await save();
 const rect=await page.locator('#a').boundingBox();
 await page.mouse.move(rect.x+20,rect.y+98);await page.mouse.down();await page.mouse.move(rect.x+330,rect.y+92,{steps:10});await page.mouse.up();
 await page.waitForTimeout(100);
 assert.ok(!(await save()).equals(original));
 await click('undo');assert.ok((await save()).equals(original));
 await click('choose');await page.setInputFiles('#fileA',{name:'probe.wav',mimeType:'audio/wav',buffer:original});
 await page.fill('#seconds','6');await page.fill('#startB','7');await click('load');await ready();
 assert.match(await read('source'),/probe.wav/);await click('follow');await ready();assert.match(await read('timing'),/gleichen/);
 await page.setViewportSize({width:375,height:820});
 console.log(await page.evaluate(()=>[document.body.scrollWidth,...[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>375).map(e=>e.id||e.tagName)]));
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=375));
 assert.deepEqual(errors,[]);console.log('PASS playback, switching, automation, WAV, undo, import, static control, narrow viewport');
 }finally{await browser.close()}
})();
