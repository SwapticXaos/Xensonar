'use strict';
// HOLD-GLISS-01 (real app): while a Keyboard-Hold is held, a mouse drag works on BOTH instruments in parallel:
//   - the Avalanche morph of the held note (X = timbre position of the lane, as before),
//   - the ball / Wave Starter (focus cursor follows the pointer, i.e. the Wave Starter glissando and the root input), as without a Hold.
// Before, the morph consumed every move and the ball froze on its line until the mouse was released.
// Also: after the drag the morph ends, a press without a held key never starts the morph.
// Usage: node tests/e2e/hold_glissando_parallel.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:1440,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await E('const __o=due;due=function(e){window.__lastE=e;return __o.apply(this,arguments)};0');
 const h=await p.evaluateHandle(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent).sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]);const bx=await h.boundingBox();
 const ball=()=>p.evaluate(()=>{const e=window.__lastE,s=e.nexusRefs.current;return {x:s.cursorX,y:s.cursorY,gh:e.gameHeight,gw:e.gameWidth}});
 await p.mouse.move(bx.x+bx.width*.4,bx.y+bx.height*.7);await p.waitForTimeout(300);
 await p.keyboard.down('KeyA');await p.waitForTimeout(500);
 const b0=await ball(),at={x:bx.x+b0.x/b0.gw*bx.width,y:bx.y+b0.y/b0.gh*bx.height};
 await p.mouse.move(at.x,at.y);await p.waitForTimeout(150);
 const u0=await E("__XenAvalanche.value('klaviatur')");
 await p.mouse.down();await p.waitForTimeout(100);
 assert.equal(await E('__XenAvalanche.dragging()'),true,'the press starts the morph of the held note');
 const ys=[];for(let i=1;i<=14;i++){await p.mouse.move(at.x+i*14,at.y-i*20);await p.waitForTimeout(40);ys.push((await ball()).y)}
 await p.waitForTimeout(120);
 const b1=await ball(),u1=await E("__XenAvalanche.value('klaviatur')"),dragging=await E('__XenAvalanche.dragging()');
 const expectY=(at.y-14*20-bx.y)/bx.height*b1.gh;
 console.log(JSON.stringify({ball0:+b0.y.toFixed(1),ball1:+b1.y.toFixed(1),expectY:+expectY.toFixed(1),timbre:[u0,u1],dragging}));
 assert.equal(dragging,true,'the morph is still running during the drag');
 assert.ok(Number.isFinite(u1)&&Math.abs(u1-(u0??0))>.05,'X drives the timbre position of the held note ('+u0+' -> '+u1+')');
 assert.ok(b0.y-b1.y>150,'the ball follows the pointer upwards during the morph ('+b0.y.toFixed(1)+' -> '+b1.y.toFixed(1)+')');
 assert.ok(Math.abs(b1.y-expectY)<40,'the ball is where the pointer is (snap tolerance)');
 assert.ok(ys.every((y,i)=>i===0||y<=ys[i-1]+.5),'the glide is monotone (no jumps back to the line)');
 await p.mouse.up();await p.waitForTimeout(120);
 assert.equal(await E('__XenAvalanche.dragging()'),false,'the morph ends on release');
 await p.keyboard.up('KeyA');await p.waitForTimeout(300);
 await p.mouse.down();await p.waitForTimeout(80);
 assert.equal(await E('__XenAvalanche.dragging()'),false,'without a held key the press never starts the morph');
 await p.mouse.up();
 assert.deepEqual(errs,[]);
 console.log('PASS HOLD-GLISS-01 keyboard hold + mouse drag: morph of the held note and ball glissando in parallel');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
