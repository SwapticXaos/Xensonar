'use strict';
// Scale Archive (real app): Grid Workbench → "Scale Archive". Search with spaces, listen, import, use; a ZIP archive is loaded (file, one click), kept after a
// reload and removed again; a broken file changes nothing. Usage: node tests/e2e/scale_archive.cjs dist/XenSonar_PROBE.html [screenshot folder] [real scales.zip]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),zlib=require('node:zlib');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),shots=process.argv[3],real=process.argv[4];
function zip(files){const parts=[],dir=[];let at=0;for(const [name,text] of files){const n=Buffer.from(name),d=Buffer.from(text,'latin1'),p=zlib.deflateRawSync(d),l=Buffer.alloc(30),c=Buffer.alloc(46);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(8,8);l.writeUInt32LE(p.length,18);l.writeUInt32LE(d.length,22);l.writeUInt16LE(n.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(p.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(at,42);parts.push(l,n,p);dir.push(c,n);at+=30+n.length+p.length}
 const d=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(at,16);return Buffer.concat([...parts,d,e])}
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}),p=await(await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:shots?2:1})).newPage(),errors=[];
 p.setDefaultTimeout(8000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const J=async c=>JSON.parse(await p.evaluate(c=>window.__xenProbe.draw.evalInBundle('JSON.stringify('+c+')'),c)??'null'),grid=()=>J('__NodalBallGrid.params().gridTuning'),own=()=>J('FJ()');
 const box=p.locator('[data-xen-scale-archive]'),search=box.getByLabel('Search name or description'),items=box.locator('.xsa-item'),press=(name,o={})=>box.getByRole('button',{name,exact:true,...o}).click(),said=async re=>{await box.getByRole('status').filter({hasText:re}).waitFor()};
 const open=async()=>{await p.goto('file://'+html);await p.waitForTimeout(2500);await p.locator('[title*="Click: Open Grid Workbench"]').first().click();await p.getByRole('tab',{name:'Scale Archive'}).click();await box.waitFor()};
 const reopen=async()=>{await p.locator('[title*="Click: Open Grid Workbench"]').first().click();await p.getByRole('tab',{name:'Scale Archive'}).click();await box.waitFor()};
 const shot=async n=>{if(shots)await p.screenshot({path:path.join(shots,n+'.png')})};
 await open();const was=await grid(),had=(await own()).length;
 // starter set: spaces can be typed, the words are found in any order
 await search.click();await p.keyboard.type('bach kellner');assert.equal(await search.inputValue(),'bach kellner');assert.equal(await items.count(),1);
 await search.fill('partch');await items.filter({hasText:'Partch 43'}).click();await box.getByRole('heading',{name:'Partch 43'}).waitFor();await shot('archive_partch');
 // listening: the tones are heard one after the other, the grid stays as it was
 await p.evaluate(()=>{window.__osc=[];const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(t){window.__osc.push(this.frequency.value);return s.call(this,t)}});
 await press('▶ Listen');await box.getByRole('button',{name:'■ Stop'}).waitFor();await press('■ Stop');const hz=await p.evaluate(()=>window.__osc);assert.ok(hz.length>=45,'44 tones and the root: '+hz.length);assert.ok(Math.abs(hz[1]/hz[0]-81/80)<1e-4);assert.equal(await grid(),was);
 // import, then use
 await press('Import');await said(/Partch 43 is in your Tuning Library/);const mine=(await own()).find(t=>t.label==='Partch 43');assert.equal(mine.stepCents.length,43);assert.equal(mine.stepRatios['701.9']??mine.stepRatios['702.0'],'3/2');assert.equal((await own()).length,had+1);assert.equal(await grid(),was,'importing does not change what is played');
 await box.getByRole('button',{name:'✓ Imported'}).waitFor();await press('Use now');await box.waitFor({state:'detached'});await p.waitForTimeout(300);assert.equal(await grid(),mine.id);await reopen();assert.equal(await search.inputValue(),'partch','the search is still there');
 assert.equal(await J('__NodalBallGrid.params().gridMode'),'chromatic','all tones are open');assert.equal(await J('__NodalBallGrid.lines().length>=43*3'),true);
 // arrow keys: from the search field and from the list, the cursor of the Live Room stays where it is
 const chosen=()=>box.locator('.xsa-item[aria-pressed=true] b').innerText();
 await search.fill('equal');await search.press('ArrowDown');const one=await chosen();await search.press('ArrowDown');const two=await chosen();assert.notEqual(one,two);await search.press('ArrowUp');assert.equal(await chosen(),one);
 await items.nth(2).click();for(let i=0;i<20;i++)await p.keyboard.press('ArrowDown');const at=await box.locator('.xsa-item[aria-pressed=true]').evaluate(e=>{const a=e.getBoundingClientRect(),l=e.closest('.xsa-list').getBoundingClientRect();return a.top>=l.top-1&&a.bottom<=l.bottom+1});assert.ok(at,'the chosen scale stays in view');
 await p.keyboard.press('Enter');await box.getByRole('button',{name:'■ Stop'}).waitFor();await p.keyboard.press('ArrowUp');await box.getByRole('button',{name:'▶ Listen'}).waitFor();
 // an archive
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-scales-')),file=path.join(dir,'scales.zip');
 if(real)fs.copyFileSync(real,file);else fs.writeFileSync(file,zip([...Array.from({length:3000},(_,i)=>[`scl/test_${i}.scl`,`! t\n!\nTest scale ${i}\n 3\n!\n ${(100+i/10).toFixed(4)}\n 3/2\n 2/1\n`]),['scl/rameau.scl','! r\n!\nTemp\xe9rament of Rameau\n 2\n!\n 5/4\n 2/1\n'],['scl/solar.scl','! solar.scl\n!\nSolar system scale: 0=Pluto, 8=Mercury. 1/1=248.54 years period\n 8\n!\n 711.0\n 1878.0\n 3692.0\n 5267.0\n 8455.0\n 9549.0\n 10390.0\n 12013.0\n'],['scl/noise.scl','not a scale']]));
 const t0=Date.now();await box.getByLabel('Scale files').setInputFiles(file);await box.getByRole('status').filter({hasText:/scales loaded/}).waitFor({timeout:30000});console.log('loaded in',Date.now()-t0,'ms:',await box.getByRole('status').first().innerText());
 if(!real)await said(/3002 scales loaded.*Not readable: noise\.scl/);
 await box.getByLabel('Collection').selectOption('archive');await search.fill('temperament rameau');assert.ok(await items.count()>=1,'accents do not matter');await search.fill('');
 // a list of pitches over ten octaves: all tones are audible and on the grid
 await search.fill('solar system');await items.filter({hasText:/^9 tonessolar/}).click();await p.evaluate(()=>{window.__osc=[]});await press('▶ Listen');await p.waitForTimeout(300);let f=await p.evaluate(()=>window.__osc);assert.equal(f.length,11);assert.ok(Math.max(...f)<700);
 await press('As written');await box.getByText(/Spans 10\.0 octaves/).waitFor();await p.evaluate(()=>{window.__osc=[]});await press('▶ Listen');await p.waitForTimeout(300);f=await p.evaluate(()=>window.__osc);assert.ok(f.length===9&&Math.min(...f)<60,f.join());
 await press('In one octave');await shot('archive_solar');await press('Use now');await box.waitFor({state:'detached'});await p.waitForTimeout(400);assert.equal((await own()).filter(t=>/^solar/.test(t.label)).length,1,'Use now imports by itself');await reopen();assert.equal(await J('new Set(__NodalBallGrid.lines().map(r=>Math.round(1200*(Math.log2(r.freq/__NodalBallGrid.params().gridBase)+9))%1200)).size'),9,'nine tones in every octave');
 await search.fill('');
 // the long list: only what is visible is in the page, its end can be reached
 assert.ok(await items.count()<40);await box.locator('.xsa-list').evaluate(l=>{l.scrollTop=l.scrollHeight});await p.waitForTimeout(150);assert.ok(await items.count()>3);await shot('archive_loaded');
 // after a reload it is still there; a broken file changes nothing
 await open();await box.getByText(/scales loaded$/).waitFor();const n=await box.getByText(/scales loaded$/).innerText();
 const bad=path.join(dir,'bad.zip');fs.writeFileSync(bad,'no zip');await box.getByLabel('Scale files').setInputFiles(bad);await said(/not a complete ZIP/);assert.equal(await box.getByText(/scales loaded$/).innerText(),n);
 assert.equal((await own()).filter(t=>t.label==='Partch 43').length,1);await search.fill('partch 43');await items.filter({hasText:'Partch 43'}).first().click();await box.getByRole('button',{name:'Use now'}).waitFor();
 p.once('dialog',d=>d.accept());await press('Remove');await said(/Archive removed/);await box.getByRole('button',{name:'Load archive'}).waitFor();
 // one click: first nobody answers, then the file next to the web version
 const url='https://swapticxaos.github.io/Xensonar/scales/scales.zip';let online=false;await p.route(url,r=>online?r.fulfill({path:file,headers:{'access-control-allow-origin':'*'},contentType:'application/zip'}):r.fulfill({status:200,body:'<html>',headers:{'access-control-allow-origin':'*'}}));
 await press('Load archive');await said(/could not be fetched/);online=true;await press('Load archive');await box.getByRole('status').filter({hasText:/scales loaded/}).waitFor({timeout:30000});await box.getByText(n,{exact:true}).waitFor();
 // the window is closed while the archive is on its way: the next window waits for it and shows all of it
 p.once('dialog',d=>d.accept());await press('Remove');await said(/Archive removed/);await p.unroute(url);let send=()=>{};const sent=new Promise(r=>{send=r});
 await p.route(url,async r=>{await sent;await r.fulfill({path:file,headers:{'access-control-allow-origin':'*'},contentType:'application/zip'})});
 await press('Load archive');await p.getByRole('tab',{name:'Tunings'}).click();await box.waitFor({state:'detached'});await p.getByRole('tab',{name:'Scale Archive'}).click();await said(/Loading the archive/);send();await box.getByText(n,{exact:true}).waitFor({timeout:30000});
 // after a reload the saved archive takes a moment to read: the window says so and does not offer to load it again
 await p.addInitScript(()=>{const open=IDBFactory.prototype.open;IDBFactory.prototype.open=function(name,...v){const q=open.call(this,name,...v);if(name==='xensonar-scale-archive-v1')Object.defineProperty(q,'onsuccess',{set(f){q.addEventListener('success',e=>setTimeout(()=>f.call(q,e),2000))}});return q}});
 await open();await said(/reading the loaded archive/);assert.equal(await box.getByRole('button',{name:'Load archive'}).count(),0);await box.getByText(n,{exact:true}).waitFor();assert.equal(await box.getByText(/reading the loaded archive/).count(),0);
 // the other tabs still work, and their text fields take spaces
 await p.getByRole('tab',{name:'Tunings'}).click();await p.locator('[data-xen-scala-import]').waitFor();
 assert.deepEqual(errors,[]);console.log('PASS scale archive');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
