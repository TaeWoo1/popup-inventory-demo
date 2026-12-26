import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createInventory } from './inventory.mjs';

export function localServer() {
  const inventory = createInventory();
  return createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data) + '\n');
    };
    if (req.method === 'GET' && req.url === '/api/stock') return send(200, inventory.snapshot());
    const route = /^\/api\/(sales|receipts)$/.exec(req.url);
    if (req.method !== 'POST' || !route) return send(404, { error: 'not found' });

    const chunks = [];
    let bytes = 0;
    let input;
    try {
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 4096) return send(413, { error: 'payload too large' });
        chunks.push(chunk);
      }
      input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return send(400, { error: 'invalid request' });
    }
    const { status, body } = inventory.submit(route[1], input);
    send(status, body);
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  localServer().listen(8787, '127.0.0.1', () => console.log('http://127.0.0.1:8787/api/stock'));
}
