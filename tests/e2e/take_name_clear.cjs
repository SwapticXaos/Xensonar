'use strict';
// NAME-CLEAR-01 (real app): the Take name field of the Live Room record rack can be emptied completely. Before, deleting the last
// character put the whole default name back at once ("xensonar-take"), so a name could never be retyped from scratch.
// An empty field shows the default as the placeholder; the file name falls back to it.
// Usage: node tests/e2e/take_name_clear.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch();const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
 const name=p.getByRole('textbox',{name:'Take name'});await name.scrollIntoViewIfNeeded();
 assert.equal(await name.inputValue(),'xensonar-take','default name');
 await name.click();await name.press('End');for(let k=0;k<'xensonar-take'.length;k++)await name.press('Backspace');
 assert.equal(await name.inputValue(),'','the field can be emptied character by character');
 assert.equal(await name.getAttribute('placeholder'),'xensonar-take','the default is shown as the placeholder');
 await name.pressSequentially('Night Set');assert.equal(await name.inputValue(),'Night Set','a new name is typed from scratch');
 await name.fill('');assert.equal(await name.inputValue(),'','select-all + delete empties it too');
 assert.deepEqual(errs,[]);console.log('PASS NAME-CLEAR-01 the Take name can be emptied and retyped');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
