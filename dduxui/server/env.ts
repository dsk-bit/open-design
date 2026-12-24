import fs from 'node:fs';
import path from 'node:path';

export const APP = path.resolve(import.meta.dirname, '..');
export const REPO = path.resolve(APP, '..');
for (const f of ['.env.local', '.env']) { const p = path.join(APP, f); if (fs.existsSync(p)) process.loadEnvFile(p); }
export const PORT = Number(process.env.DDUX_PORT) || 5220;
export const DATA_DIR = path.resolve(process.env.DDUX_DATA_DIR || path.join(APP, 'data'));
export const DIST = path.join(APP, 'dist');
export const THUMBS = path.join(APP, 'catalog', 'thumbs');
export const DESIGNS = path.join(DATA_DIR, 'designs');
export const BACKUPS = path.join(DATA_DIR, 'backups');
export const VERSION: string = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8')).version;

/** An error whose message may be shown to the user. */
export class Friendly extends Error {}
export const fail = (message: string): never => { throw new Friendly(message); };
/** The file inside `base`, or null when the path leaves it (also through a link). */
export function inside(base: string, rel: string): string | null {
  const file = path.resolve(base, rel);
  if (file !== base && !file.startsWith(base + path.sep)) return null;
  try { const real = fs.realpathSync(file), root = fs.realpathSync(base); return real === root || real.startsWith(root + path.sep) ? file : null; } catch { return null; }
}
