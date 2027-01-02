(function(){
 'use strict';
 let /** @type {HTMLElement | null} */ watched=null,/** @type {ResizeObserver | null} */ observer=null,frame=0;
 const refresh=()=>{
  frame=0;
  const strip=document.querySelector('[data-xensonar-performance-strip]');
  if(!strip)return;
  if(strip!==watched){
   if(observer)observer.disconnect();
   watched=strip;
   if(typeof ResizeObserver==='function'&&strip instanceof Element){
    observer=new ResizeObserver(queue);observer.observe(strip);
   }
  }
  const rect=strip.getBoundingClientRect();
  const px=Math.ceil(Math.max(120,rect.bottom+window.scrollY+8));
  document.documentElement.style.setProperty('--xen-h1-side-rail-top',px+'px');
  const main=document.querySelector('main.flex-1');
  if(main){
   const rel=Math.round(rect.bottom-main.getBoundingClientRect().top+8);
   document.documentElement.style.setProperty('--xen-h3-relrail-top',rel+'px');
  }
 };
 const queue=()=>{if(!frame)frame=requestAnimationFrame(refresh)};
 const init=()=>{
  // Observe only initial mount; do not continuously scan audio/UI mutations.
  if(!document.querySelector('[data-xensonar-performance-strip]')){
   const mo=new MutationObserver(()=>{
    if(document.querySelector('[data-xensonar-performance-strip]')){mo.disconnect();queue()}
   });
   mo.observe(document.body,{childList:true,subtree:true});
  }
  window.addEventListener('resize',queue,{passive:true});
  document.addEventListener('click',event=>{
   if(event.target?.closest?.('.xen-h1-room-btn'))requestAnimationFrame(queue);
  },{passive:true});
  queue();
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
})();