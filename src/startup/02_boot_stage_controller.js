// @ts-check
/* P9 M2: passive, budget-aware startup lane; no audio starts and no code imports. */
(function(){
 const start=performance.now(),steps=[{name:'shell',ms:0}];let finished=false;
 let lastLongTaskEnd=performance.now(),longTaskCount=0;
 try{if(typeof PerformanceObserver==='function'){
   const taskObserver=new PerformanceObserver(list=>{for(const task of list.getEntries()){
     lastLongTaskEnd=Math.max(lastLongTaskEnd,task.startTime+task.duration);longTaskCount++;
   }});
   taskObserver.observe({type:'longtask',buffered:true});
   setTimeout(()=>taskObserver.disconnect(),12000);
 }}catch{}
 /** @param {string} name */
 const mark=name=>{steps.push({name,ms:Math.round(performance.now()-start)})};
 let firstPaintDone=false,firstPaintAt=Infinity,lastColdFinishAt=-Infinity,lastHoldReleaseAt=-Infinity;
 let coldPending=0,coldDone=0,coldCancelled=0;
 /** @type {Set<()=>void>} */ const afterPaint=new Set();
 /** @type {Set<{label:string,at:number}>} */ const activeHolds=new Set();
 // Bounded startup stage hold: keeps the boot mandala smoothly in place while heavy workspace
 // restoration (e.g. reloading into Spectral Forge with persisted audio + open Wave Editor)
 // finishes sequentially instead of firing a simultaneous memory/CPU thundering herd.
 function hold(label='stage',maxMs=9000){
   if(finished)return ()=>{};
   const cap=Math.max(400,Math.min(12000,Number(maxMs)||9000));
   const entry={label:String(label||'stage'),at:performance.now()};
   let released=false;
   /** @type {ReturnType<typeof setTimeout>|null} */ let timer=null;
   const release=()=>{
     if(released)return;
     released=true;
     if(timer!=null){clearTimeout(timer);timer=null}
     if(activeHolds.delete(entry)){
       lastHoldReleaseAt=performance.now();
       mark('hold-release:'+entry.label);
     }
   };
   activeHolds.add(entry);
   mark('hold-start:'+entry.label);
   timer=setTimeout(()=>{timer=null;if(!released){mark('hold-timeout:'+entry.label);release()}},cap);
   return release;
 }
 // Ω1-A: lightweight admission gate for NON-CRITICAL cold tasks only.
 // No audio nodes, no scheduled notes, no queues, and no interference with
 // the existing direct path when the AudioContext is running.
 /** @param {()=>number} now @param {Document} doc */
 function createXenInputGate(now,doc){
   let blockedUntil=0,events=0;
   /** @type {string|null} */ let lastType=null;
   /** @param {string} type */ const protect=type=>{events++;lastType=type;blockedUntil=Math.max(blockedUntil,now()+220)};
   /** @param {any} event */ const key=event=>{if(!event.repeat)protect('key')};
   const down=()=>protect('pointer');
   /** @param {any} event */ const move=event=>{if(event.buttons)protect('drag')};
   const wheel=()=>protect('wheel');
   /** @type {Array<[string,EventListener]>} */
   const handlers=[['keydown',key],['pointerdown',down],['pointermove',move],['wheel',wheel]];
   for(const [type,handler] of handlers)doc.addEventListener(type,handler,{passive:true,capture:true});
   return Object.freeze({
     quietDelay:()=>Math.max(0,Math.ceil(blockedUntil-now())),
     state:()=>({events,lastType,quietDelayMs:Math.max(0,Math.ceil(blockedUntil-now()))}),
     dispose:()=>{for(const [type,handler] of handlers)doc.removeEventListener(type,handler,{capture:true})}
   });
 }
 const liveGate=createXenInputGate(()=>performance.now(),document);
 window.__XenOmegaLiveGate=Object.freeze({state:()=>liveGate.state()});
 // Control-side preparation only. A running AudioContext still takes its
 // existing direct selection path; this lane cannot touch realtime DSP.
 /** @param {Array<[string,any]>} jobs @param {(lane:string,id:any)=>any} run */
 function scheduleCold(jobs,run){
   if(!Array.isArray(jobs)||!jobs.length)return ()=>{};
   let cancelled=false,complete=false,index=0;
   /** @type {number|null} */ let idleId=null;
   /** @type {number|null} */ let frameId=null;
   /** @type {ReturnType<typeof setTimeout>|null} */ let timerId=null;
   coldPending++;
   const clearScheduled=()=>{
     if(idleId!=null&&typeof cancelIdleCallback==='function')cancelIdleCallback(idleId);
     if(timerId!=null)clearTimeout(timerId);
     if(frameId!=null)cancelAnimationFrame(frameId);
     idleId=timerId=frameId=null;
   };
   const release=(isCancelled=false)=>{
     if(complete)return;
     complete=true;coldPending=Math.max(0,coldPending-1);
     if(isCancelled){coldCancelled++;mark('cold-cancelled');}
     else{coldDone++;mark('cold-complete');}
     document.removeEventListener('visibilitychange',onVisibility);
   };
   /** @param {number} delay */
   const wait=delay=>{timerId=setTimeout(()=>{timerId=null;advance()},delay)};
   const onVisibility=()=>{if(!document.hidden&&firstPaintDone&&!cancelled){
     clearScheduled();advance();
   }};
   function advance(){
     if(cancelled||complete)return;
     // Never prepare inactive/background tabs: restore immediately on focus.
     if(document.hidden){document.addEventListener('visibilitychange',onVisibility);return;}
     // Never compete with active workspace restoration holds (e.g. Forge audio decode + Wave Editor mount).
     if(activeHolds.size>0){wait(160);return;}
     // One quiet period after each completed task, even if its Promise settled
     // before the browser could run the next animation frame.
     const cooldown=performance.now()-lastColdFinishAt;
     if(cooldown<120){wait(Math.max(35,Math.ceil(125-cooldown)));return;}
     const liveWait=liveGate.quietDelay();
     if(liveWait>0){wait(Math.max(35,liveWait));return;}
     const quiet=performance.now()-lastLongTaskEnd;
     if(quiet<100){wait(Math.max(35,Math.ceil(110-quiet)));return;}
     try{if(navigator.scheduling?.isInputPending?.()){wait(125);return;}}catch{}
     /** @param {IdleDeadline} [deadline] */
     const execute=deadline=>{
       idleId=timerId=null;
       if(cancelled||complete)return;
       if(document.hidden||activeHolds.size>0){advance();return;}
       const inputWait=liveGate.quietDelay();
       if(inputWait>0){wait(Math.max(35,inputWait));return;}
       if(deadline&&!deadline.didTimeout&&deadline.timeRemaining()<5){wait(60);return;}
       const [lane,id]=jobs[index++];mark('cold-start:'+lane);
       Promise.resolve().then(()=>run(lane,id)).catch(()=>{}).finally(()=>{
         lastColdFinishAt=performance.now();
         if(cancelled||complete)return;
         if(index>=jobs.length){release();return;}
         frameId=requestAnimationFrame(()=>{frameId=null;advance()});
       });
     };
     if(typeof requestIdleCallback==='function')idleId=requestIdleCallback(execute,{timeout:1200});
     else timerId=setTimeout(()=>execute(),70);
   }
   if(firstPaintDone)advance();else afterPaint.add(advance);
   return ()=>{if(cancelled||complete)return;
     cancelled=true;clearScheduled();afterPaint.delete(advance);release(true);
   };
 }
 window.__XenBoot={mark,scheduleCold,hold,isHolding:()=>activeHolds.size>0,isBooting:()=>!finished,
   state:()=>({ready:finished,painted:firstPaintDone,steps:steps.slice(),longTaskCount,
     lastLongTaskEndMs:Math.round(lastLongTaskEnd-start),coldPending,coldDone,coldCancelled,activeHolds:activeHolds.size,liveInputWaitMs:liveGate.quietDelay()}),whenReady:null};
 /** @type {(value?: any)=>void} */ let resolveReady=()=>{};
 window.__XenBoot.whenReady=new Promise(ok=>{resolveReady=ok});
 const observer=new MutationObserver(()=>{
   const root=document.getElementById('root');
   if(!root||!root.querySelector('main'))return;
   observer.disconnect();mark('main-mounted');
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     mark('main-painted');firstPaintDone=true;firstPaintAt=performance.now();
     for(const startCold of afterPaint)startCold();afterPaint.clear();
     const finishIfQuiet=()=>{
       if(finished)return;
       // Retain the boot mandala while staged workspace restoration holds are active (hard-capped at 12 s).
       if(activeHolds.size>0&&performance.now()-firstPaintAt<12000){
         setTimeout(finishIfQuiet,90);return;
       }
       if(lastHoldReleaseAt>-Infinity){
         const sinceHold=performance.now()-lastHoldReleaseAt;
         if(sinceHold<320){setTimeout(finishIfQuiet,Math.max(50,335-sinceHold));return;}
       }
       // Briefly retain the mandala while cold jobs are actively staging.
       // Bounded: an AudioContext awaiting user gesture can never trap UI.
       if(coldPending>0&&performance.now()-firstPaintAt<2400){
         setTimeout(finishIfQuiet,90);return;
       }
       const since=performance.now()-lastLongTaskEnd;
       if(since<480){setTimeout(finishIfQuiet,Math.max(65,495-since));return;}
       const splash=document.getElementById('xen-boot-mandala');
       if(!splash||!document.querySelector('#root main'))return;
       if(activeHolds.size>0)mark('hold-fade-budget-reached');
       if(coldPending>0)mark('cold-fade-budget-reached');
       mark('startup-quiet');finished=true;resolveReady();
       splash.classList.add('xen-boot-leaving');
       splash.addEventListener('transitionend',()=>splash.remove(),{once:true});
       if(matchMedia('(prefers-reduced-motion: reduce)').matches)splash.remove();
     };
     finishIfQuiet();
   }));
 });
 document.addEventListener('DOMContentLoaded',()=>{
   mark('document-parsed');const root=document.getElementById('root');
   if(root instanceof Node)observer.observe(root,{childList:true,subtree:true});
   if(root?.querySelector('main')){const n=document.createElement('span');root.append(n);n.remove();}
 },{once:true});
 setTimeout(()=>{if(!finished)document.getElementById('xen-boot-mandala')?.classList.add('xen-boot-stalled')},22000);
})();
