import { useEffect, useRef, type MutableRefObject } from 'react';
import type { NativeOwnerClient, NativeState } from './xncClient';
import { connectAudioGraphNode, markAudioGraphDestinationReleased } from '../../audio/audioGraphConnectionRegistry';
import { DestinationGuard } from '../xrg/destinationGuard';

function requested(): boolean {
  if (typeof window === 'undefined') return false;
  try { return new URLSearchParams(window.location.search).get('xncFullOwner') === '1'; }
  catch { return false; }
}

function badge(): HTMLDivElement | null {
  if (typeof document === 'undefined') return null;
  const id = 'xensonar-xnc-full-owner-status';
  const old = document.getElementById(id);
  if (old instanceof HTMLDivElement) return old;
  const el = document.createElement('div'); el.id = id;
  Object.assign(el.style, { position:'fixed', right:'12px', top:'54px', zIndex:'2147483647', padding:'6px 9px',
    borderRadius:'8px', font:'600 11px/1.2 monospace', background:'rgba(5,8,12,.88)', color:'#f7d993',
    border:'1px solid rgba(247,217,147,.45)', pointerEvents:'none' });
  document.body.appendChild(el); return el;
}
function setBadge(text: string, good = false): void { const el=badge(); if(!el)return; el.textContent=text; el.style.color=good?'#93f7ba':'#f7d993'; }

/**
 * Explicit 400.9 physical-test mode. Once the daemon handshake proves BOTH a resident Foundation
 * asset and a resident RFL lane, remove the browser master edge to the hardware destination.
 * Browser UI/control/recording graphs may keep running, but they are no longer a second audible
 * PipeWire sink client. Player + Foundation + RFL are then heard only through the sovereign owner.
 *
 * This is intentionally opt-in (?xncFullOwner=1&xncRfl=1). It is not a hidden production switch.
 */
export function useNativeFullOwnerAudition(args: {
  audioCtx: AudioContext | null;
  finalOutputTrimRef: MutableRefObject<GainNode | null>;
  ownerRef: MutableRefObject<NativeOwnerClient | null>;
  ownerState: NativeState | 'disabled';
}): void {
  const enabled = useRef(requested()).current;
  useEffect(() => {
    if (!enabled) return;
    const ctx=args.audioCtx; let disconnected: GainNode | null=null; let timer=0; let disposed=false;
    const restore=()=>{
      if(disconnected && ctx && ctx.state!=='closed') {
        try { connectAudioGraphNode(disconnected, ctx.destination, { label:'master:output-trim->destination', subsystem:'master' }); } catch { /* context may be closing */ }
      }
      disconnected=null;
    };
    const attempt=()=>{
      if(disposed || !ctx) return;
      const owner=args.ownerRef.current, snap=owner?.lastDiagnostic;
      const ready = args.ownerState==='open' && !!owner && !!snap && snap.foundationReady && snap.rflOwned && snap.deviceConnected && snap.callbackCount >= 4;
      if(!ready) {
        if(disconnected) restore();
        if(args.ownerState!=='open' || !owner || !snap) setBadge('NATIVE FULL OWNER · wartet auf AudioHost');
        else if(!snap.foundationReady || !snap.rflOwned) setBadge('NATIVE FULL OWNER · lädt Foundation/RFL');
        else if(!snap.deviceConnected || snap.callbackCount < 4) setBadge('NATIVE FULL OWNER · wartet auf Audio-Gerät');
        return;
      }
      if(disconnected) { setBadge('NATIVE FULL OWNER · AKTIV', true); return; }
      const master=args.finalOutputTrimRef.current;
      if(!master) { setBadge('NATIVE FULL OWNER · wartet auf Masterbus'); return; }
      try {
        master.disconnect(ctx.destination);
        markAudioGraphDestinationReleased(master, ctx.destination, 'xnc-full-owner-audition');
        disconnected=master;
        const report = DestinationGuard.existing(ctx)?.report();
        if (report && report.audibleEdges > 0) {
          restore();
          setBadge(`NATIVE FULL OWNER · Browser-Nebenpfad ${report.audibleEdges}`);
          return;
        }
        setBadge('NATIVE FULL OWNER · AKTIV', true);
      } catch { restore(); setBadge('NATIVE FULL OWNER · Umschaltung fehlgeschlagen'); }
    };
    timer=window.setInterval(attempt,100); attempt();
    return()=>{disposed=true;window.clearInterval(timer);restore();const el=document.getElementById('xensonar-xnc-full-owner-status');el?.remove();};
  }, [args.audioCtx, args.finalOutputTrimRef, args.ownerRef, args.ownerState, enabled]);
}
