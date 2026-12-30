import { render, match, type Request } from './experiment';
self.onmessage = ({ data }: { data: Request }) => {
  const a = render({ ...data, mode: 'network' }),
    b = render(data);
  match(a, b);
  self.postMessage([a, b], {
    transfer: [a.l.buffer, a.r.buffer, a.trace.buffer, b.l.buffer, b.r.buffer, b.trace.buffer],
  });
};
