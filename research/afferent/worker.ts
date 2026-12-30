import { compare, type Request } from './experiment';
self.onmessage = ({ data }: { data: Request }) => {
  const [a, b] = compare(data);
  self.postMessage([a, b], {
    transfer: [a.l.buffer, a.r.buffer, a.trace.buffer, b.l.buffer, b.r.buffer, b.trace.buffer],
  });
};
