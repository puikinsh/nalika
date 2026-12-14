// Optional, loopback-only sample. No external service or database is required.
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleOrders, sampleSource } from '../nalika/js/workspace/grid-model.mjs';

import { can, roles } from '../nalika/js/workspace/access-model.mjs?v=4.0.0-alpha.21';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.argv[2] || 54110);
const origin = 'http://127.0.0.1:' + port;
const sample = sampleOrders();
const demos = new Map();
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
  '.mp3': 'audio/mpeg',
};

function instance(key, reset) {
  if (reset) demos.delete(key);
  if (!demos.has(key)) {
    if (demos.size >= 16) demos.delete(demos.keys().next().value);
    demos.set(key, sampleSource(sample));
  }
  return demos.get(key);
}
createServer(async (req, res) => {
  function send(status, body, type = 'text/plain') {
    res.writeHead(status, {
      'content-type': type,
      'cache-control': 'no-store',
      'X-Nalika-Orders': '1',
      'X-Nalika-Access': '1',
      'x-content-type-options': 'nosniff',
    });
    res.end(body);
  }
  try {
    if (req.headers.host !== new URL(origin).host) return send(403, 'Use the loopback preview URL.');
    const path = decodeURIComponent(new URL(req.url, origin).pathname);
    if (path === '/__nalika/orders' || path === '/__nalika/invitations/check') {
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['content-type'] !== 'application/json'
      )
        return send(403, 'Only same-origin demo requests are accepted.');
      let body = '';
      for await (const chunk of req.setEncoding('utf8')) {
        body += chunk;
        if (body.length > 250000) return send(413, 'Request too large.');
      }
      const payload = JSON.parse(body);
      // A deliberately simulated role. No identity, email address or record is submitted.
      if (path === '/__nalika/invitations/check') {
        if (!roles.includes(payload.role)) return send(400, 'Unknown preview role.');
        const allowed = can(payload.role, 'admin');
        return send(
          allowed ? 200 : 403,
          JSON.stringify({ allowed, role: payload.role, action: 'invite' }),
          'application/json',
        );
      }
      if (!/^[a-f0-9-]{36}$/.test(payload.session)) return send(400, 'Missing demo ID.');
      if (payload.q && Object.values(payload.q).some((v) => typeof v !== 'string'))
        return send(400, 'Invalid filter.');
      const run = instance(payload.session, payload.op === 'reset');
      const result = payload.op === 'reset' ? { ok: true } : run(payload);
      return send(200, JSON.stringify(result), 'application/json');
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, 'Method unavailable.');
    const file = await realpath(resolve(root, '.' + path + (path.endsWith('/') ? 'index.html' : '')));
    if (
      file !== resolve(root, 'index.html') &&
      file !== resolve(root, 'LICENSE.md') &&
      !['nalika', 'vendor', 'documentation'].some((dir) => file.startsWith(resolve(root, dir) + sep))
    )
      return send(404, 'File unavailable.');
    return send(200, await readFile(file), mime[extname(file)] || 'application/octet-stream');
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'EISDIR') return send(404, 'File unavailable.');
    send(400, e.message.startsWith('This review expired') ? e.message : 'Invalid demo request.');
  }
}).listen(port, '127.0.0.1', () =>
  console.log(origin + '/nalika/returns.html', origin + '/nalika/team.html', origin + '/nalika/orders.html?source=demo'),
);
