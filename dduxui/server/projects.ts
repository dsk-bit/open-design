/* Project folders the user registered. Nothing outside them is read or written. */
import fs from 'node:fs';
import path from 'node:path';
import { all, get, insert, now, run, uid, type Row } from './db.ts';
import { BACKUPS, fail, inside, REPO } from './env.ts';
import type { PackFile } from './zip.ts';

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'target', 'bin', 'obj', 'vendor', '__pycache__', '.next', '.nuxt', '.venv', 'venv', 'data', 'coverage']);
/** Never listed, never read, never written: keys, tokens and local settings. */
const SECRET = /(^|\/)(\.env(\..*)?|\.dev\.vars|\.npmrc|\.netrc|\.git|\.ssh|\.aws|id_(rsa|ed25519|ecdsa)[^/]*|[^/]*\.(pem|key|pfx|p12|jks|keystore|kdbx|db|sqlite3?)|(credentials?|secrets?|service-account)[^/]*\.(json|ya?ml|txt|toml|ini))(\/|$)/i;
export const isSecret = (rel: string) => SECRET.test(rel.replace(/\\/g, '/')) && !/\.env\.example$/i.test(rel);
const TEXT = /\.(html?|css|scss|less|[cm]?[jt]sx?|vue|svelte|astro|json|md|mdx|txt|ya?ml|toml|php|py|rb|go|java|kt|cs|cshtml|razor|blade|twig|hbs|ejs|svg|xml|sql)$/i;

export const listProjects = () => all('SELECT * FROM projects ORDER BY created DESC').map((p) => ({ ...p, exists: fs.existsSync(p.path) }) as Row);
export const project = (id: string): Row => { const p = get('SELECT * FROM projects WHERE id = ?', id) || fail('ไม่พบโปรเจกต์นี้'); if (!fs.existsSync(p!.path)) fail(`ไม่พบโฟลเดอร์ ${p!.path}`); return p!; };
export function addProject(b: Row): Row {
  const raw = typeof b.path === 'string' ? b.path.trim().replace(/^"|"$/g, '') : '';
  if (!raw || !path.isAbsolute(raw)) fail('ใส่ที่อยู่โฟลเดอร์แบบเต็ม เช่น F:\\Work\\my-app');
  let dir = ''; try { dir = fs.realpathSync(path.resolve(raw)); } catch { fail('ไม่พบโฟลเดอร์นี้ ตรวจที่อยู่อีกครั้ง'); }
  if (!fs.statSync(dir).isDirectory()) fail('ที่อยู่นี้เป็นไฟล์ ต้องเป็นโฟลเดอร์');
  const low = dir.toLowerCase(), home = (process.env.USERPROFILE || process.env.HOME || '').toLowerCase();
  if (path.parse(dir).root === dir || low === home || /^[a-z]:\\(windows|program files|programdata)/i.test(dir) || low === REPO.toLowerCase() || REPO.toLowerCase().startsWith(low + path.sep)) fail('เลือกโฟลเดอร์ของโปรเจกต์โดยตรง ไม่ใช่โฟลเดอร์ระบบหรือโฟลเดอร์ที่ครอบ DDUXUI');
  if (get('SELECT id FROM projects WHERE path = ?', dir)) fail('มีโปรเจกต์นี้อยู่แล้ว');
  return insert('projects', { id: uid(), name: (typeof b.name === 'string' && b.name.trim().slice(0, 60)) || path.basename(dir), path: dir, standard: null, installed: null, created: now() });
}
export const removeProject = (id: string) => run('DELETE FROM projects WHERE id = ?', id);

export function listFiles(p: Row, query = '', max = 300): { files: string[]; more: boolean } {
  const files: string[] = []; let more = false; const q = query.toLowerCase();
  const walk = (dir: string, depth: number) => {
    let items: fs.Dirent[] = []; try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of items.sort((a, b) => Number(a.isDirectory()) - Number(b.isDirectory()) || a.name.localeCompare(b.name))) {
      if (files.length >= max) { more = true; return; }
      const full = path.join(dir, e.name), rel = path.relative(p.path, full).replace(/\\/g, '/');
      if (isSecret(rel) || e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (!SKIP.has(e.name) && depth < 9) walk(full, depth + 1); } else if (TEXT.test(e.name) && (!q || rel.toLowerCase().includes(q))) files.push(rel);
    }
  };
  walk(p.path, 0); return { files, more };
}
export function readFile(p: Row, rel: string): string {
  if (isSecret(rel)) fail('ไฟล์นี้อาจมีความลับ ระบบไม่อ่านให้');
  const file = inside(p.path, rel); if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return fail(`ไม่พบไฟล์ ${rel}`);
  if (isSecret(path.relative(p.path, fs.realpathSync(file)))) fail('ไฟล์นี้อาจมีความลับ ระบบไม่อ่านให้');
  if (!TEXT.test(file)) fail('อ่านได้เฉพาะไฟล์ข้อความ'); if (fs.statSync(file).size > 400_000) fail('ไฟล์ใหญ่เกิน 400 KB');
  return fs.readFileSync(file, 'utf8');
}
/** Where a file may be written, or an error. The nearest folder that exists must really be inside the project. */
function target(p: Row, rel: string): string {
  const clean = rel.replace(/\\/g, '/');
  if (!clean || clean.startsWith('/') || /(^|\/)\.\.(\/|$)|[:*?"<>|\0]/.test(clean) || isSecret(clean) || /(^|\/)node_modules\//.test(clean)) fail(`เขียนไปที่ ${rel} ไม่ได้`);
  const file = path.resolve(p.path, clean); let up = file; while (!fs.existsSync(up)) up = path.dirname(up);
  if (!inside(p.path, path.relative(p.path, up) || '.')) fail(`เขียนไปที่ ${rel} ไม่ได้`);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) fail(`${rel} เป็นโฟลเดอร์`);
  return file;
}
export type Change = 'new' | 'changed' | 'same';
export const plan = (p: Row, files: PackFile[]) => files.map((f) => { const t = target(p, f.path); return { path: f.path, bytes: f.data.length, state: (!fs.existsSync(t) ? 'new' : fs.readFileSync(t).equals(f.data) ? 'same' : 'changed') as Change }; });
/** Writes the files. A file that is replaced is copied to data/backups first. */
export function write(p: Row, files: PackFile[], overwrite: boolean) {
  const states = plan(p, files), stamp = `${new Date().toISOString().replace(/[:.]/g, '-')}-${p.id}`; let written = 0, kept = 0, backup: string | null = null;
  files.forEach((f, i) => {
    const s = states[i].state; if (s === 'same') return; if (s === 'changed' && !overwrite) { kept++; return; }
    const t = target(p, f.path);
    if (s === 'changed') { backup = path.join(BACKUPS, stamp); const b = path.join(backup, f.path); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.copyFileSync(t, b); }
    fs.mkdirSync(path.dirname(t), { recursive: true }); fs.writeFileSync(t, f.data); written++;
  });
  return { written, kept, same: states.filter((s) => s.state === 'same').length, backup };
}
