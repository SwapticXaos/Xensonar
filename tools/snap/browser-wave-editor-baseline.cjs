'use strict';
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

(async () => {
  const html = fs.readFileSync(process.argv[2]);
  const script = fs.readFileSync(__dirname + '/snap-wave-editor-playhead.js','utf8');
  const begin = script.indexOf('  // Exercise the real Wave Editor');
  const end = script.indexOf('  report.pass = report.audioSeconds',begin);
  if(begin<0 || end<0) throw Error('Shared fixture markers missing');
  const fixture = script.slice(begin,end);
  const server = http.createServer((req,res)=>{
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(html);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:false,args:['--autoplay-policy=no-user-gesture-required']});
    const page = await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
    page.on('console',msg=>{ if(msg.text().startsWith('WAVE_EDITOR_TRACE')) console.log(msg.text()); });
    page.on('pageerror',err=>console.error('PAGE_ERROR',String(err)));
    await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>typeof window.__XenLazyLoader?.loadChunk==='function' || !!window.__XenWaveUIW01?.attach);
    const result = await page.evaluate('(async()=>{const report={pass:false};try{'+fixture+';report.pass=true}catch(error){report.error=String(error)}return report})()');
    console.log('BROWSER_WAVE_EDITOR '+JSON.stringify(result));
    fs.writeFileSync('browser-wave-editor.json',JSON.stringify(result,null,2));
    await page.screenshot({path:'browser-wave-editor.png'});
    if(!result.pass) process.exitCode=1;
  } finally { if(browser) await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(err=>{console.error(err);process.exitCode=1});
