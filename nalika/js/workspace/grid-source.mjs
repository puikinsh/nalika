import { assignees } from './access-model.mjs?v=4.0.0-alpha.25';
import { db } from './store.mjs?v=4.0.0-alpha.25';
import { gridSource, sampleSource, workspaceRows } from './grid-model.mjs?v=4.0.0-alpha.25';

export function connected(kind) {
  const operation = {
    orders: 'Updated fulfillment',
    tickets: 'Assigned ticket',
    customers: 'Changed account owner',
  }[kind];
  const run = gridSource(
    kind,
    () => workspaceRows(db.load().data, kind),
    (id, patch) => db.change(kind, id, patch, operation),
    kind === 'orders' ? undefined : () => assignees(db.load().data),
  );
  return { label: 'Workspace', request: run };
}

// The optional loopback server advertises the endpoint. Static sites stay browser-only.
let demo;
export async function orderDemo() {
  if (demo) return demo;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    const probe = await fetch('orders.html', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (probe.headers.get('X-Nalika-Orders') === '1') {
      let session = crypto.randomUUID();
      try {
        const key = 'nalika.grid.demo';
        session = sessionStorage.getItem(key) || session;
        sessionStorage.setItem(key, session);
      } catch {
        /* The tab still has an in-memory demo. */
      }
      demo = {
        label: 'HTTP demo',
        async request(body, signal) {
          const timeout = AbortSignal.timeout(15000);
          const response = await fetch('/__nalika/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...body, session }),
            cache: 'no-store',
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
          });
          if (!response.ok)
            throw Error(
              response.status === 400 ? await response.text() : 'The sample server is unavailable.',
            );
          return response.json();
        },
      };
      return demo;
    }
  }
  let run = sampleSource();
  demo = {
    label: 'Browser demo',
    request(body) {
      if (body.op === 'reset') {
        run = sampleSource();
        return { ok: true };
      }
      return run(body);
    },
  };
  return demo;
}
