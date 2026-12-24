/* The catalogue: templates (grouped in catalog/groups.json, files stay where OpenDesign keeps them) and themes (design-systems/). Read once at start. */
import fs from 'node:fs';
import path from 'node:path';
import { APP, DESIGNS, fail, inside, REPO, THUMBS } from './env.ts';
import { mapVars, parseTokens, type Fit, type Tokens } from '../shared/tokens.ts';

export interface Template {
  id: string; group: string; title: string; name: string; use: string; kind: 'page' | 'deck' | 'motion'; platform: 'desktop' | 'mobile';
  fit: Fit; map: Record<string, string>; colors: string[]; bytes: number; online: boolean; thumb: boolean; draft?: boolean;
  dir: string; entry: string; skill: string | null;
}
export interface Theme { id: string; name: string; group: string; desc: string; tokens: Tokens; swatch: string[]; dark: boolean; dir: string }
export interface Group { id: string; code: string; label: string; desc: string; hue: number }

const ROOTS = ['design-templates', 'plugins/_official/examples'].map((r) => path.join(REPO, r));
const ENTRY: Record<string, string> = {
  'flowai-live-dashboard-template': 'assets/template.html', 'trading-analysis-dashboard-template': 'assets/template.html', 'guizang-ppt': 'assets/template.html',
  'html-ppt:layouts': 'templates/layout-showcase.html', 'html-ppt:themes': 'templates/theme-showcase.html', 'html-ppt:animations': 'templates/animation-showcase.html',
};
/** The page a template shows. One deck keeps its shell and its sample slides in separate files. */
export function pageOf(t: { dir: string; entry: string }): string {
  const html = fs.readFileSync(path.join(t.dir, t.entry), 'utf8'), slides = path.join(t.dir, 'assets/example-slides.html');
  return html.includes('<!-- SLIDES_HERE -->') && fs.existsSync(slides) ? html.replace('<!-- SLIDES_HERE -->', () => fs.readFileSync(slides, 'utf8')) : html;
}
const MOBILE = new Set(['mobile-app', 'gamified-app', 'video-shortform']);
/** "a:b" cannot be a file name on Windows. */
export const fileId = (id: string) => id.replace(':', '~');

/** The custom properties a page declares and uses, with their first value. */
export function varsOf(html: string): [string, string][] {
  const used = new Set([...html.matchAll(/var\(\s*--([\w-]+)/g)].map((m) => m[1])), seen = new Map<string, string>();
  for (const m of html.matchAll(/--([\w-]+)\s*:\s*([^;}{]+)[;}]/g)) if (used.has(m[1]) && !seen.has(m[1])) seen.set(m[1], m[2].trim());
  return [...seen];
}
function head(file: string): Record<string, string> {
  const s = fs.readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
  return Object.fromEntries([...s.matchAll(/^\s*([\w-]+):[ \t]*(.+)$/gm)].map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')]));
}
function readTemplate(id: string, group: string, title: string, use: string): Template | null {
  const [base, sub] = id.split(':');
  const dir = ROOTS.map((r) => path.join(r, base)).find((d) => fs.existsSync(d)); if (!dir) return null;
  const entry = ENTRY[id] || (sub ? `examples/${sub}.html` : 'example.html'), file = path.join(dir, entry);
  if (!fs.existsSync(file)) return null;
  const html = pageOf({ dir, entry }), skill = path.join(dir, 'SKILL.md'), meta = fs.existsSync(skill) ? head(skill) : {};
  const vars = varsOf(html), colors = vars.map(([, v]) => v).filter((v) => /^#[0-9a-f]{6}$/i.test(v)).slice(0, 5);
  return {
    id, group, title, use, ...mapVars(vars), colors, name: meta.en_name || meta.name || base, bytes: Buffer.byteLength(html),
    kind: group.startsWith('deck') ? 'deck' : group === 'motion' ? 'motion' : 'page', platform: MOBILE.has(id) || meta.platform === 'mobile' ? 'mobile' : 'desktop',
    online: /(?:src|href)=["']https?:\/\/|url\(["']?https?:|@import[^;]*https?:|from\s+["']https?:/.test(html),
    thumb: fs.existsSync(path.join(THUMBS, `${fileId(id)}.webp`)), dir, entry, skill: fs.existsSync(skill) ? skill : null,
  };
}
const THEME_GROUPS: [string, string[]][] = [
  ['เริ่มต้นและมินิมอล', ['Starter', 'Modern & Minimal', 'Layout & Structure']],
  ['องค์กรและธุรกิจ', ['Professional & Corporate', 'Productivity & SaaS', 'Fintech & Crypto', 'E-Commerce & Retail']],
  ['เทคโนโลยีและ AI', ['AI & LLM', 'Developer Tools', 'Backend & Data']],
  ['สื่อ ยานยนต์ และผู้บริโภค', ['Media & Consumer', 'Automotive', 'Social & Messaging']],
  ['สร้างสรรค์และสิ่งพิมพ์', ['Creative & Artistic', 'Design & Creative', 'Editorial · Studio', 'Editorial & Print', 'Editorial / Personal / Publication']],
  ['จัดจ้านและมีคาแรกเตอร์', ['Bold & Expressive', 'Morphism & Effects', 'Retro & Nostalgic', 'Themed & Unique']],
];
const lum = (hex: string) => { const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return (n[0] * 0.299 + n[1] * 0.587 + n[2] * 0.114) / 255; };
function readThemes(): Theme[] {
  const root = path.join(REPO, 'design-systems'), out: Theme[] = [];
  for (const id of fs.readdirSync(root)) {
    const dir = path.join(root, id), man = path.join(dir, 'manifest.json'), css = path.join(dir, 'tokens.css');
    if (!fs.existsSync(man) || !fs.existsSync(css)) continue;
    const m = JSON.parse(fs.readFileSync(man, 'utf8')), tokens = parseTokens(fs.readFileSync(css, 'utf8'));
    const about = fs.readFileSync(path.join(dir, 'DESIGN.md'), 'utf8').match(/^> (?!Category)(.+(?:\n> .+)*)/m)?.[1].replace(/\n> /g, ' ') || '';
    out.push({ id, name: m.name, group: THEME_GROUPS.find(([, c]) => c.includes(m.category))?.[0] || 'จัดจ้านและมีคาแรกเตอร์', desc: about, tokens, dir, dark: /^#[0-9a-f]{6}$/i.test(tokens.bg || '') && lum(tokens.bg) < 0.4, swatch: ['bg', 'surface', 'fg', 'accent', 'border'].map((k) => tokens[k]) });
  }
  return out;
}

const raw: (Group & { items: [string, string, string][] })[] = JSON.parse(fs.readFileSync(path.join(APP, 'catalog/groups.json'), 'utf8'));
export const groups: Group[] = raw.map(({ items: _, ...g }) => g);
export const templates = new Map<string, Template>();
for (const g of raw) for (const [id, title, use] of g.items) { const t = readTemplate(id, g.id, title, use); if (t) templates.set(id, t); else console.warn(`ข้าม template ที่ไม่มีไฟล์ตัวอย่าง: ${id}`); }
export const themes = new Map(readThemes().map((t) => [t.id, t]));
export const themeGroups = THEME_GROUPS.map(([g]) => g);

/** A catalogue template, or a draft the AI crew made ("draft:<id>"). */
export function templateOf(id: string): Template {
  const t = templates.get(id); if (t) return t;
  const m = /^draft:([\w-]+)$/.exec(id), dir = m && inside(DESIGNS, m[1]);
  if (!dir || !fs.existsSync(path.join(dir, 'index.html'))) return fail('ไม่พบ template นี้');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), title = html.match(/<title>([^<]*)/i)?.[1].trim() || 'แบบร่าง';
  return { id, group: 'draft', title, name: m![1], use: 'แบบร่างจากทีม AI', kind: 'page', platform: 'desktop', ...mapVars(varsOf(html)), colors: [], bytes: Buffer.byteLength(html), online: false, thumb: false, draft: true, dir, entry: 'index.html', skill: null };
}
export const themeOf = (id: string): Theme => themes.get(id) || fail('ไม่พบธีมนี้');
export const publicTemplate = ({ dir: _d, skill, ...t }: Template) => ({ ...t, guide: !!skill });
export const publicTheme = ({ dir: _d, tokens: _t, ...t }: Theme) => t;

/** Plain word search that also looks at Thai text. Every word must appear; title matches first. */
export function search<T>(list: Iterable<T>, query: string, text: (x: T) => string[]): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  return [...list].map((x) => { const f = text(x).map((s) => s.toLowerCase()); let score = 0; for (const w of words) { const i = f.findIndex((s) => s.includes(w)); if (i < 0) return { x, score: -1 }; score += f.length - i; } return { x, score }; }).filter((r) => r.score >= 0).sort((a, b) => b.score - a.score).map((r) => r.x);
}
