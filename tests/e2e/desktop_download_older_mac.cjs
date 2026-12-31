'use strict';
// Download panel (real app, GitHub's answer replaced): when a release carries an older macOS file, the macOS tab says so and names no wrong commit; the
// other systems are not affected. Usage: node tests/e2e/desktop_download_older_mac.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch();
 for(const older of [true,false]){
  const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000);
  const names=['XenSonar-Desktop-macOS.dmg','XenSonar-Desktop-Windows-Setup.exe','XenSonar-Desktop-Windows-Portable.zip',...(older?['XenSonar-Desktop-macOS-from-0.3.1-r358.txt']:[])];
  await p.route('https://api.github.com/**',r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({tag_name:'desktop-v0.3.1-r400',target_commitish:'abcdef0123',published_at:'2026-12-31T00:00:00Z',assets:names.map(name=>({name,size:1e6,updated_at:''}))})}));
  await p.goto('file://'+html);await p.locator('[data-xen-desktop-download-btn]').first().click();
  const panel=p.locator('[data-xen-desktop-download]');await panel.getByText('0.3.1-r400').waitFor();
  await panel.locator('[data-xen-dl-tab=mac]').click();
  assert.equal(await panel.locator('[data-xen-dl-older]').count(),older?1:0);
  if(older)assert.match(await panel.locator('[data-xen-dl-older]').innerText(),/still version 0\.3\.1-r358/);
  assert.equal(await panel.getByText('abcdef0').count(),older?0:1,'the commit is named only for files built from it');
  assert.equal(await panel.locator('[data-xen-dl-file="XenSonar-Desktop-macOS.dmg"]').evaluate(e=>getComputedStyle(e).pointerEvents),'auto','the Mac file can be downloaded');
  await panel.locator('[data-xen-dl-tab=windows]').click();
  assert.equal(await panel.locator('[data-xen-dl-older]').count(),0);assert.equal(await panel.getByText('abcdef0').count(),1);
  assert.deepEqual(errors,[]);await p.close();
 }
 await b.close();console.log('PASS: an older macOS file in a release is named as such');
})().catch(e=>{console.error(e);process.exit(1)});
