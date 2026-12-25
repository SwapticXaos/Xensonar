import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { NativeOwnerClient, type NativeState } from './xncClient';

function xncEnabledFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  try { return new URLSearchParams(window.location.search).get('xnc') !== '0'; }
  catch { return true; }
}

export interface NativePlayerOwnerRuntime {
  ownerRef: MutableRefObject<NativeOwnerClient | null>;
  state: NativeState | 'disabled';
}

/**
 * Patient-side lifecycle for the Smart-Merge native owner in native/r3b.
 * Connection is retried while enabled; a closed bridge hands subsequent attacks back
 * to the existing browser chain. No audio PCM crosses this socket.
 */
export function useNativePlayerOwner(): NativePlayerOwnerRuntime {
  const enabled = useRef(xncEnabledFromLocation()).current;
  const ownerRef = useRef<NativeOwnerClient | null>(null);
  const [state, setState] = useState<NativeState | 'disabled'>(enabled ? 'closed' : 'disabled');

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let connecting = false;
    let retryTimer = 0;
    let diagnosticTimer = 0;

    const expose = (client: NativeOwnerClient | null) => {
      if (typeof window === 'undefined') return;
      const w = window as typeof window & { __XENSONAR_XNC__?: NativeOwnerClient };
      if (client) w.__XENSONAR_XNC__ = client;
      else delete w.__XENSONAR_XNC__;
    };

    const schedule = (delay = 1000) => {
      if (disposed) return;
      window.clearTimeout(retryTimer);
      window.clearInterval(diagnosticTimer);
      retryTimer = window.setTimeout(() => { void connect(); }, delay);
    };

    const connect = async () => {
      if (disposed || connecting || ownerRef.current?.state === 'open') return;
      connecting = true;
      setState('connecting');
      try {
        const client = await NativeOwnerClient.connect(undefined, 900);
        if (disposed) { client.close(); return; }
        // A live bridge socket is not sufficient ownership evidence: prove that the native
        // daemon itself answers once before routing player attacks away from the browser.
        // This handshake is cold/control-plane only; no diagnostic call sits in the attack path.
        await client.requestDiagnostic(900);
        if (disposed) { client.close(); return; }
        ownerRef.current = client;
        expose(client);
        setState('open');
        // Cold/control-plane heartbeat. This is deliberately outside the attack path and lets the
        // browser observe AudioHost device/RFL ownership changes after a daemon restart without
        // tearing down the WebSocket bridge.
        diagnosticTimer = window.setInterval(() => {
          if (disposed || ownerRef.current !== client || client.state !== 'open') return;
          void client.requestDiagnostic(700).catch(() => {});
        }, 1000);
        client.onClose = () => {
          window.clearInterval(diagnosticTimer); diagnosticTimer = 0;
          if (ownerRef.current === client) ownerRef.current = null;
          expose(null);
          if (!disposed) { setState('closed'); schedule(750); }
        };
      } catch {
        if (!disposed) { setState('closed'); schedule(1250); }
      } finally {
        connecting = false;
      }
    };

    void connect();
    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      window.clearInterval(diagnosticTimer);
      const client = ownerRef.current;
      ownerRef.current = null;
      expose(null);
      client?.close();
    };
  }, [enabled]);

  return { ownerRef, state };
}
