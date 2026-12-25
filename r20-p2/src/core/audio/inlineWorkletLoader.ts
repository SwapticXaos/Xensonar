/** One transport policy for import-free, embedded processor bundles. Registration
 * promises remain owned by each bridge (one registration per context/module). */
export async function loadInlineWorkletModule(
  ctx: AudioContext, source: string, name: string,
  receipt: (event: string, detail: Record<string, unknown>) => void = () => {},
): Promise<void> {
  if (!ctx.audioWorklet || typeof ctx.audioWorklet.addModule !== 'function') {
    receipt('audio-worklet-unavailable', {});
    throw new Error(`${name}: AudioWorklet unavailable`);
  }
  const protocol = typeof window === 'undefined' ? '' : window.location?.protocol ?? '';
  const errors: string[] = [];
  const attempt = async (transport: 'data' | 'blob', fallback = false): Promise<boolean> => {
    const label = `${transport}-module${fallback ? '-fallback' : ''}`;
    let url: string | undefined;
    try {
      url = transport === 'data'
        ? `data:application/javascript;charset=utf-8,${encodeURIComponent(source)}`
        : URL.createObjectURL(new Blob([source], { type: 'application/javascript' }));
      receipt(`${label}-attempt`, { protocol });
      await ctx.audioWorklet.addModule(url);
      receipt(`${label}-loaded`, {});
      return true;
    } catch (error) {
      receipt(`${label}-failed`, { error });
      errors.push(`${transport}:${error instanceof Error ? error.message : String(error)}`);
      return false;
    } finally {
      if (transport === 'blob' && url) URL.revokeObjectURL(url);
    }
  };
  // This is the C11 transport order already verified by the file:// runtime.
  if (protocol === 'file:' && await attempt('data')) return;
  if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      && await attempt('blob')) return;
  if (protocol !== 'file:' && await attempt('data', true)) return;
  receipt('register-failed', { errors });
  throw new Error(`Unable to load ${name} AudioWorklet module (${errors.join(' | ')})`);
}
