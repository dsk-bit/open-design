/* A standard: one theme + the values changed on it + the chosen templates + written rules. The Simulator edits it, the Export Center ships it, the AI crew follows it. */
import { all, get, insert, now, run, setSetting, setting, uid, type Row } from './db.ts';
import { templateOf, themeOf } from './catalog.ts';
import { fail } from './env.ts';
import { TOKEN_NAMES, type Tokens } from '../shared/tokens.ts';

export interface Standard { id: string; name: string; theme: string; overrides: Tokens; templates: string[]; rules: string; created: number; updated: number }
const parse = (r: Row): Standard => ({ ...(r as Standard), overrides: JSON.parse(r.overrides), templates: JSON.parse(r.templates) });
export const listStandards = () => all('SELECT * FROM standards ORDER BY created').map(parse);
export const standard = (id: string): Standard => { const r = get('SELECT * FROM standards WHERE id = ?', id); return r ? parse(r) : fail('ไม่พบชุดมาตรฐานนี้'); };
export const activeStandard = (): Standard => { const r = get('SELECT * FROM standards WHERE id = ?', setting('standard', '')) || get('SELECT * FROM standards ORDER BY created LIMIT 1'); return parse(r!); };
export const tokensOf = (s: Pick<Standard, 'theme' | 'overrides'>): Tokens => ({ ...themeOf(s.theme).tokens, ...s.overrides });

/** A token value ends up inside CSS, so nothing that could close the rule or load a file may pass. */
export function cleanOverrides(o: unknown): Tokens {
  const out: Tokens = {};
  for (const [k, v] of Object.entries((o && typeof o === 'object' ? o : {}) as Row)) {
    if (!TOKEN_NAMES.has(k) || typeof v !== 'string' || !v.trim()) continue;
    if (v.length > 300 || /[;{}<>\\]|url\(|\/\*/i.test(v)) fail(`ค่าของ ${k} ใช้ไม่ได้`);
    out[k] = v.trim();
  }
  return out;
}
const name = (v: unknown) => { const s = typeof v === 'string' ? v.trim().slice(0, 60) : ''; return s || fail('ตั้งชื่อชุดมาตรฐานก่อน'); };
export function createStandard(b: Row): Standard {
  const t = now(), id = uid();
  insert('standards', { id, name: name(b.name), theme: themeOf(b.theme || 'default').id, overrides: JSON.stringify(cleanOverrides(b.overrides)), templates: JSON.stringify(cleanTemplates(b.templates)), rules: rules(b.rules), created: t, updated: t });
  return standard(id);
}
const rules = (v: unknown) => (typeof v === 'string' ? v.slice(0, 8000) : '');
const cleanTemplates = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.map((x) => templateOf(String(x)).id))].slice(0, 80) : []);
export function updateStandard(id: string, b: Row): Standard {
  const s = standard(id);
  const n = { name: b.name === undefined ? s.name : name(b.name), theme: b.theme === undefined ? s.theme : themeOf(b.theme).id, overrides: b.overrides === undefined ? s.overrides : cleanOverrides(b.overrides), templates: b.templates === undefined ? s.templates : cleanTemplates(b.templates), rules: b.rules === undefined ? s.rules : rules(b.rules) };
  run('UPDATE standards SET name = ?, theme = ?, overrides = ?, templates = ?, rules = ?, updated = ? WHERE id = ?', n.name, n.theme, JSON.stringify(n.overrides), JSON.stringify(n.templates), n.rules, now(), id);
  return standard(id);
}
export function deleteStandard(id: string) {
  if (listStandards().length < 2) fail('ต้องมีชุดมาตรฐานอย่างน้อยหนึ่งชุด');
  run('DELETE FROM standards WHERE id = ?', standard(id).id);
  if (setting('standard', '') === id) setSetting('standard', listStandards()[0].id);
}
if (!get('SELECT id FROM standards LIMIT 1')) {
  const s = createStandard({ name: 'มาตรฐานหลัก', theme: 'default', templates: ['dashboard', 'saas-landing', 'mobile-app'], rules: 'ปุ่มหลักหนึ่งปุ่มต่อหน้าจอ\nทุกหน้าที่โหลดข้อมูลต้องมีสถานะ กำลังโหลด ว่าง ผิดพลาด และพร้อมใช้\nข้อความต้องอ่านออกตามเกณฑ์ WCAG AA' });
  setSetting('standard', s.id);
}
