/*
 * DDUXUI server: JSON API, live events, template previews, MCP for the Claude Code engine, and the built web app.
 * It can write into project folders and there is no sign-in, so it listens on this computer only (127.0.0.1).
 * Do not put it behind a tunnel or a public address without adding authentication first.
 */
import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { withBridge } from './bridge.ts';
import { fileId, groups, pageOf, publicTemplate, publicTheme, templateOf, templates, themeGroups, themeOf, themes } from './catalog.ts';
import { crew } from './crew.ts';
import { all, get, insert, now, run, setSetting, uid, type Row } from './db.ts';
import { DATA_DIR, DESIGNS, DIST, fail, Friendly, inside, PORT, THUMBS, VERSION } from './env.ts';
import { checkClaudeCode } from './engines/claude-code.ts';
import { buildPack, cleanOptions, templateFiles } from './pack.ts';
import { addProject, listProjects, plan, project, removeProject, write } from './projects.ts';
import { bus, decide, EFFORTS, emit, engineStatus, handleMcp, liveOf, recover, running, send, stop, stopAll } from './runner.ts';
import { activeStandard, createStandard, deleteStandard, listStandards, standard, tokensOf, updateStandard } from './standards.ts';
import { zip, type PackFile } from './zip.ts';

const HOSTS = new Set([PORT, 5221].flatMap((p) => [`127.0.0.1:${p}`, `localhost:${p}`]));
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
class Download { name: string; type: string; data: Buffer; constructor(name: string, type: string, data: Buffer) { this.name = name; this.type = type; this.data = data; } }
const text = (v: unknown, max: number, message = 'กรุณาใส่ข้อความ'): string => { const s = typeof v === 'string' ? v.trim() : ''; if (!s) fail(message); if (s.length > max) fail(`ข้อความยาวเกิน ${max.toLocaleString('th-TH')} ตัวอักษร`); return s; };
const safeName = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60) || 'standard';
const drafts = () => { try { return fs.readdirSync(DESIGNS).flatMap((id) => { try { return [{ ...publicTemplate(templateOf(`draft:${id}`)), at: fs.statSync(path.join(DESIGNS, id, 'index.html')).mtimeMs }]; } catch { return []; } }).sort((a, b) => b.at - a.at); } catch { return []; } };
const viewAction = (a: Row) => { const files = JSON.parse(a.files) as { path: string; content: string }[]; let states: Row[] = []; if (a.status === 'pending') try { states = plan(project(a.project), files.map((f) => ({ path: f.path, data: Buffer.from(f.content) }))); } catch { /* the folder is gone: approval will say so */ } return { ...a, files: files.map((f, i) => ({ ...f, state: states[i]?.state })), result: a.result && JSON.parse(a.result), projectName: get('SELECT name FROM projects WHERE id = ?', a.project)?.name }; };
const log = (kind: string, standardName: string, target: string | null, files: PackFile[], bytes: number) => insert('exports', { id: uid(), kind, standard: standardName, target, files: files.length, bytes, created: now() });

interface Req { id: string; body: Row; query: URLSearchParams }
const routes: Record<string, (r: Req) => unknown> = {
  'GET /api/boot': async () => { const first = !engineStatus().checked; if (first) void checkClaudeCode().then(() => emit({ type: 'engine' })); return { version: VERSION, groups, themeGroups, templates: [...templates.values()].map(publicTemplate), drafts: drafts(), themes: [...themes.values()].map((t) => ({ ...publicTheme(t), tokens: t.tokens })), standards: listStandards(), active: activeStandard().id, projects: listProjects(), crew, engine: engineStatus(), running: running() }; },
  'GET /api/engine': async () => { await checkClaudeCode(true); return engineStatus(); },
  'GET /api/themes/:id': ({ id }) => { const t = themeOf(id); return { guide: fs.readFileSync(path.join(t.dir, 'DESIGN.md'), 'utf8') }; },
  'GET /api/templates/:id/guide': ({ id }) => { const t = templateOf(id.replace('~', ':')); return { text: t.skill ? fs.readFileSync(t.skill, 'utf8').replace(/^---[\s\S]*?\n---\r?\n/, '') : '' }; },
  'GET /api/drafts': () => drafts(),
  'DELETE /api/drafts/:id': ({ id }) => { const t = templateOf(`draft:${id}`); fs.rmSync(t.dir, { recursive: true, force: true }); emit({ type: 'drafts' }); return { ok: true }; },

  'POST /api/standards': ({ body }) => { const s = createStandard(body); setSetting('standard', s.id); emit({ type: 'standards' }); return s; },
  'POST /api/standards/:id': ({ id, body }) => { const s = updateStandard(id, body); emit({ type: 'standards' }); return s; }, // every open tab follows
  'POST /api/standards/:id/activate': ({ id }) => { setSetting('standard', standard(id).id); return { ok: true }; },
  'DELETE /api/standards/:id': ({ id }) => { deleteStandard(id); emit({ type: 'standards' }); return { standards: listStandards(), active: activeStandard().id }; },
  'GET /api/standards': () => ({ standards: listStandards(), active: activeStandard().id }),

  'GET /api/projects': () => listProjects(),
  'POST /api/projects': ({ body }) => addProject(body),
  'DELETE /api/projects/:id': ({ id }) => { removeProject(id); return { ok: true }; },

  'GET /api/exports': () => all('SELECT * FROM exports ORDER BY created DESC LIMIT 30'),
  'POST /api/export/preview': ({ body }) => { const files = buildPack(standard(body.standard), cleanOptions(body.options)); return { bytes: files.reduce((n, f) => n + f.data.length, 0), files: body.project ? plan(project(body.project), files) : files.map((f) => ({ path: f.path, bytes: f.data.length, state: 'new' })) }; },
  'POST /api/export/zip': ({ body }) => { const s = standard(body.standard), files = buildPack(s, cleanOptions(body.options)), data = zip(files); log('zip', s.name, null, files, data.length); return new Download(`${safeName(s.name)}.zip`, 'application/zip', data); },
  'POST /api/export/install': ({ body }) => { const s = standard(body.standard), p = project(body.project), files = buildPack(s, cleanOptions(body.options)), r = write(p, files, body.overwrite === true); run('UPDATE projects SET standard = ?, installed = ? WHERE id = ?', s.id, now(), p.id); log('project', s.name, p.path, files, files.reduce((n, f) => n + f.data.length, 0)); return r; },
  'POST /api/export/template': ({ body }) => { const t = templateOf(text(body.template, 100)), s = standard(body.standard), files = templateFiles(t, tokensOf(s)); const one = files.length === 1, data = one ? files[0].data : zip(files); log('template', t.title, null, files, data.length); return new Download(`${fileId(t.id)}${one ? '.html' : '.zip'}`, one ? 'text/html' : 'application/zip', data); },

  'GET /api/chats': () => all('SELECT * FROM chats ORDER BY updated DESC LIMIT 100'),
  'POST /api/chats': ({ body }) => {
    const message = text(body.text, 60_000, 'พิมพ์งานที่อยากให้ช่วยก่อน'), id = uid(), t = now(); if (body.project) project(body.project);
    insert('chats', { id, title: message.replace(/\s+/g, ' ').slice(0, 80), member: crew.some((m) => m.id === body.member) ? body.member : crew[0].id, project: body.project || null, standard: activeStandard().id, created: t, updated: t });
    send(id, message, body.member, body.effort); return { id };
  },
  'GET /api/chats/:id': ({ id }) => ({ ...(get('SELECT * FROM chats WHERE id = ?', id) || fail('ไม่พบแชทนี้')), messages: all('SELECT * FROM messages WHERE chat = ? ORDER BY created, rowid', id).map((m) => ({ ...m, meta: JSON.parse(m.meta) })), actions: all('SELECT * FROM actions WHERE chat = ? ORDER BY created', id).map(viewAction), live: liveOf(id) }),
  'POST /api/chats/:id/messages': ({ id, body }) => { send(id, text(body.text, 60_000), body.member, body.effort); return { ok: true }; },
  'POST /api/chats/:id/stop': ({ id }) => { stop(id); return { ok: true }; },
  'DELETE /api/chats/:id': ({ id }) => { stop(id); run('DELETE FROM chats WHERE id = ?', id); return { ok: true }; },
  'POST /api/actions/:id': ({ id, body }) => { if (typeof body.approve !== 'boolean') fail('เลือกอนุมัติหรือไม่อนุมัติ'); return viewAction(decide(id, body.approve)); },
  'POST /api/settings': ({ body }) => {
    if (body.engine !== undefined) { if (!['auto', 'api', 'claude-code'].includes(body.engine)) fail('ไม่รู้จักตัวเลือกนี้'); setSetting('engine', body.engine); }
    if (body.effort !== undefined) { if (!EFFORTS.includes(body.effort)) fail('ไม่รู้จักระดับนี้'); setSetting('effort', body.effort); }
    return engineStatus();
  },
};
const table = Object.entries(routes).map(([k, fn]) => { const [method, p] = k.split(' '); return { method, re: new RegExp(`^${p.replace(/:id/g, '([\\w.~-]+)')}$`), fn }; });

function readBody(req: IncomingMessage, max = 4_000_000): Promise<any> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []; let size = 0;
    req.on('data', (c: Buffer) => { size += c.length; if (size > max) { reject(new Friendly('ข้อมูลใหญ่เกินไป')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch { reject(new Friendly('รูปแบบข้อมูลไม่ถูกต้อง')); } });
    req.on('error', reject);
  });
}
const json = (res: ServerResponse, status: number, data: unknown) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(JSON.stringify(data)); };
const plain = (res: ServerResponse, status: number, message: string) => { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(message); };
function events(res: ServerResponse) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': ok\n\n');
  const on = (e: object) => res.write(`data: ${JSON.stringify(e)}\n\n`), beat = setInterval(() => res.write(': \n\n'), 25_000);
  bus.on('event', on); res.on('close', () => { bus.off('event', on); clearInterval(beat); });
}
/** A template's own files. `sandbox` gives the page an origin of its own, so its scripts can never use the API, even in a tab by itself. */
function preview(rel: string, res: ServerResponse) {
  const i = rel.indexOf('/'), t = templateOf(rel.slice(0, i < 0 ? undefined : i).replace('~', ':')), sub = i < 0 ? '' : rel.slice(i + 1);
  if (!sub) { res.writeHead(302, { Location: `/t/${fileId(t.id)}/${t.entry}` }).end(); return; }
  const file = inside(t.dir, sub); if (!file || !fs.statSync(file).isFile()) { plain(res, 404, 'ไม่พบไฟล์ของ template'); return; }
  const ext = path.extname(file).toLowerCase(), headers = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if (ext === '.html') res.writeHead(200, { ...headers, 'Content-Security-Policy': 'sandbox allow-scripts allow-pointer-lock allow-modals' }).end(withBridge(sub === t.entry ? pageOf(t) : fs.readFileSync(file, 'utf8')));
  else { res.writeHead(200, headers); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res); }
}
function asset(rel: string, res: ServerResponse) {
  const thumb = rel.startsWith('/thumbs/'), file = thumb ? inside(THUMBS, rel.slice(8)) : inside(DIST, rel === '/' ? 'index.html' : `.${rel}`);
  if (!file || !fs.statSync(file).isFile()) { plain(res, 404, fs.existsSync(DIST) ? 'ไม่พบหน้านี้' : 'ยังไม่ได้ build หน้าเว็บ รัน npm run build ก่อน'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': rel.startsWith('/assets/') ? 'max-age=31536000, immutable' : thumb ? 'max-age=3600' : 'no-cache', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

export const server = http.createServer(async (req, res) => {
  try {
    // DNS rebinding: a page on another site can point its own name at 127.0.0.1, but not change Host
    if (!HOSTS.has(req.headers.host || '')) { plain(res, 403, 'forbidden'); return; }
    const url = new URL(req.url || '/', `http://${req.headers.host}`); let where: string; try { where = decodeURIComponent(url.pathname); } catch { plain(res, 400, 'bad path'); return; }
    if (where === '/mcp') { await handleMcp(req, res, req.method === 'POST' ? await readBody(req) : null); return; }
    if (!where.startsWith('/api/')) { if (req.method !== 'GET' && req.method !== 'HEAD') { plain(res, 405, 'method not allowed'); return; } if (where.startsWith('/t/')) preview(where.slice(3), res); else asset(where, res); return; }
    // CSRF: other origins (and sandboxed previews) cannot send this header without a CORS preflight, which is never granted
    if (req.method !== 'GET' && req.headers['x-dduxui'] !== '1') { json(res, 403, { error: 'คำขอนี้ไม่ได้มาจาก DDUXUI' }); return; }
    if (where === '/api/events' && req.method === 'GET') { events(res); return; }
    for (const r of table) {
      const m = r.method === req.method && where.match(r.re); if (!m) continue;
      const body = req.method === 'POST' ? await readBody(req) : {}, out = await r.fn({ id: m[1], body: body && typeof body === 'object' ? body : {}, query: url.searchParams });
      if (out instanceof Download) res.writeHead(200, { 'Content-Type': out.type, 'Content-Length': out.data.length, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(out.name)}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(out.data);
      else json(res, 200, out); return;
    }
    json(res, 404, { error: 'ไม่พบคำสั่งนี้' });
  } catch (e) {
    const known = e instanceof Friendly; if (!known) console.error(e);
    if (!res.headersSent) json(res, known ? 400 : 500, { error: known ? e.message : 'ระบบผิดพลาด ดูรายละเอียดในหน้าต่างที่รันระบบ' }); else res.end();
  }
});
recover(); void checkClaudeCode().then(() => emit({ type: 'engine' }));
server.on('error', (e: NodeJS.ErrnoException) => { console.error(e.code === 'EADDRINUSE' ? `พอร์ต ${PORT} ถูกใช้อยู่ ระบบอาจเปิดอยู่แล้ว: http://localhost:${PORT}` : e); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`DDUXUI v${VERSION}  http://localhost:${PORT}\n${templates.size} template  ${themes.size} ธีม  ข้อมูลอยู่ที่ ${DATA_DIR}`));
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => { stopAll(); server.closeAllConnections(); server.close(); setTimeout(() => process.exit(0), 200); });
