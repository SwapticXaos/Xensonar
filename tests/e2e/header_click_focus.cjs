'use strict';
// HEADER-FOCUS-01 (real app): after a mouse click on a room button in the header the keyboard plays at once in that room.
// Before: the focus stayed on the header button, Psy Lab and the Multitrack Studio ignored every key until something inside the room was clicked.
// A button activated by the keyboard keeps the focus. Usage: node tests/e2e/header_click_focus.cjs [html]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:1440,height:1000}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.__m=[];const O=window.AudioWorkletNode;window.AudioWorkletNode=class extends O{constructor(c,n,o){super(c,n,o);if(n==='xen-psylab-v1'){const pm=this.port.postMessage.bind(this.port);this.port.postMessage=(m,t)=>{if(m&&(m.t==='on'||m.t==='off'))window.__m.push(m.t);return pm(m,t)}}}}});
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(1500);
 const room=n=>p.locator('header button').filter({hasText:n}).first(),focus=()=>p.evaluate(()=>document.activeElement===document.body?'body':document.activeElement.innerText);
 await room('PSY LAB').click();await p.waitForTimeout(2500);
 await p.keyboard.down('l');await p.waitForTimeout(400);await p.keyboard.up('l');await p.waitForTimeout(400);
 assert.deepEqual(await p.evaluate(()=>window.__m),['on','off'],'Psy Lab: the first key after the click plays');
 await room('MULTITRACK').click();await p.waitForTimeout(1500);assert.equal(await focus(),'body','Multitrack Studio: the focus is free');
 await room('PSY LAB').focus();await p.keyboard.press('Enter');await p.waitForTimeout(1500);assert.match(await focus(),/PSY LAB/,'keyboard use keeps its place');
 assert.deepEqual(errors,[]);console.log('PASS HEADER-FOCUS-01');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
