import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ddux-http-')), PORT = 5239; Object.assign(process.env, { DDUX_DATA_DIR: tmp, DDUX_PORT: String(PORT) });
const { server } = await import('../server/index.ts'), { db } = await import('../server/db.ts');
interface R { status: number; headers: http.IncomingHttpHeaders; body: string }
const call = (p: string, o: { method?: string; headers?: Record<string, string>; body?: unknown } = {}) => new Promise<R>((ok, no) => { const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method: o.method || 'GET', headers: { Host: `localhost:${PORT}`, ...o.headers } }, (res) => { let b = ''; res.setEncoding('utf8'); res.on('data', (d) => { b += d; }); res.on('end', () => ok({ status: res.statusCode!, headers: res.headers, body: b })); }); r.on('error', no); if (o.body !== undefined) r.write(JSON.stringify(o.body)); r.end(); });
const post = (p: string, body: unknown, headers: Record<string, string> = { 'x-dduxui': '1' }) => call(p, { method: 'POST', body, headers });
before(() => new Promise<void>((ok) => { if (server.listening) ok(); else server.once('listening', ok); }));
after(() => { server.closeAllConnections(); server.close(); db.close(); fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 100).unref(); });

test('listens on this computer only', () => assert.equal((server.address() as any).address, '127.0.0.1'));
test('refuses other host names and writes without the app header', async () => {
  assert.equal((await call('/api/boot', { headers: { Host: 'evil.example' } })).status, 403); assert.equal((await post('/api/settings', { effort: 'low' }, {})).status, 403); assert.equal((await call('/api/projects/x', { method: 'DELETE' })).status, 403); assert.equal((await post('/api/settings', { effort: 'low' })).status, 200);
});
test('MCP needs the token of a run', async () => { assert.equal((await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' })).status, 401); assert.equal((await post('/mcp', {}, { Authorization: 'Bearer undefined' })).status, 401); });
test('previews run in an origin of their own with the bridge in place', async () => { const r = await call('/t/dashboard/example.html'); assert.equal(r.status, 200); assert.match(String(r.headers['content-security-policy']), /^sandbox (?!.*allow-same-origin)/); assert.match(r.body, /dduxui/); });
test('no path leads outside a template, the thumbnails or the app', async () => { for (const p of ['/t/dashboard/../../../package.json', '/t/dashboard/%2e%2e/%2e%2e/package.json', '/t/dashboard/..%5c..%5cpackage.json', '/thumbs/..%2f..%2fpackage.json', '/%2e%2e/package.json', '/..%5cpackage.json', '/t/nope/x']) { const r = await call(p); assert.ok(r.status >= 400 && !r.body.includes('"name"'), p); } });
test('app pages carry a strict content policy', async () => { const r = await call('/thumbs/dashboard.webp'); assert.match(String(r.headers['content-security-policy']), /default-src 'self'/); });
test('standards, export and errors answer as the app expects', async () => {
  const boot = JSON.parse((await call('/api/boot')).body), opts = { formats: ['css'], templates: true }; assert.ok(!('dir' in boot.templates[0])); const plan = JSON.parse((await post('/api/export/preview', { standard: boot.active, options: opts })).body); assert.ok(plan.files.length > 5);
  const z = await post('/api/export/zip', { standard: boot.active, options: opts }); assert.equal(z.headers['content-type'], 'application/zip'); assert.equal((await post('/api/export/zip', { standard: 'x', options: opts })).status, 400); assert.equal((await post('/api/standards', { name: '' })).status, 400); assert.equal((await call('/api/nope')).status, 404); assert.equal(JSON.parse((await call('/api/exports')).body).length, 1);
});
