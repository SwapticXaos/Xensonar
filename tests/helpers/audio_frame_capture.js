/* Browser-test-only capture. Timestamp each PCM block on the audio thread. */
(() => {
  const name = 'xen-test-frame-capture';
  const moduleUrl = 'data:application/javascript;charset=utf-8,' + encodeURIComponent(`
    class FrameCapture extends AudioWorkletProcessor {
      constructor() {
        super();
        this.chunks = null;
        this.port.onmessage = ({ data }) => {
          if (data === 'start') {
            this.chunks = [];
            this.port.postMessage({ started: currentFrame });
          } else if (data === 'stop') {
            const chunks = this.chunks || [];
            this.chunks = null;
            this.port.postMessage({ chunks, frame: currentFrame, sr: sampleRate },
              chunks.map(chunk => chunk.samples.buffer));
          }
        };
      }
      process(inputs) {
        const samples = inputs[0][0];
        if (samples && this.chunks)
          this.chunks.push({ frame: currentFrame, samples: new Float32Array(samples) });
        return true;
      }
    }
    registerProcessor('xen-test-frame-capture', FrameCapture);
  `);
  const Node = window.AudioWorkletNode;
  const connect = AudioNode.prototype.connect;
  const modules = new WeakMap();
  window.__xenFrameCapture = async (input, ports = [0]) => {
    const ctx = input.context;
    if (!modules.has(ctx)) modules.set(ctx, ctx.audioWorklet.addModule(moduleUrl));
    await modules.get(ctx);
    const tap = new Node(ctx, name, { channelCount: 1, channelCountMode: 'explicit' });
    // The test worklet outputs silence. Its pull graph never changes application gain.
    connect.call(tap, ctx.destination);
    for (const port of ports) connect.call(input, tap, port);
    const command = message => new Promise(resolve => {
      tap.port.addEventListener('message', event => resolve(event.data), { once: true });
      tap.port.postMessage(message);
    });
    tap.port.start();
    return {
      start: () => command('start'),
      stop: () => command('stop'),
    };
  };
})();
