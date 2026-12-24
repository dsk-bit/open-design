/* The Export Center: turns a standard into files another project can use. The layout is the same in a ZIP and in a project folder. */
import fs from 'node:fs';
import path from 'node:path';
import { fileId, groups, pageOf, templateOf, themeOf, type Template } from './catalog.ts';
import { fail, REPO } from './env.ts';
import { tokensOf, type Standard } from './standards.ts';
import { CONTRAST_PAIRS, contrast, themeCss, tokensCss, tokensDtcg, tokensScss, tokensTailwind, tokensTs, type Tokens } from '../shared/tokens.ts';
import type { PackFile } from './zip.ts';

export const ROOT = 'design-standard';
export const FORMATS = { css: ['tokens.css', tokensCss], tailwind: ['tailwind.css', tokensTailwind], scss: ['tokens.scss', tokensScss], ts: ['tokens.ts', tokensTs], json: ['tokens.json', tokensDtcg] } as const;
export type Format = keyof typeof FORMATS;
export interface PackOptions { formats: Format[]; templates: boolean; ai: boolean; starter: boolean }
export function cleanOptions(b: any): PackOptions {
  const formats = (Array.isArray(b?.formats) ? b.formats : []).filter((f: string): f is Format => Object.hasOwn(FORMATS, f));
  const o = { formats, templates: b?.templates === true, ai: b?.ai === true, starter: b?.starter === true };
  if (!formats.length && !o.templates && !o.ai && !o.starter) fail('เลือกสิ่งที่จะส่งออกอย่างน้อยหนึ่งอย่าง');
  if ((o.starter || formats.includes('tailwind')) && !formats.includes('css')) formats.unshift('css');
  return o;
}
const SKIP = /^(SKILL\.md|open-design\.json|template\.json|\.clawscan-allow|README.*\.md|docs|evals?)$/i;
function folder(dir: string, base = ''): PackFile[] {
  return fs.readdirSync(path.join(dir, base), { withFileTypes: true }).flatMap((e) => {
    if (!base && SKIP.test(e.name)) return [];
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) return folder(dir, rel); return e.isFile() ? [{ path: rel, data: fs.readFileSync(path.join(dir, rel)) }] : [];
  });
}
/** A template with the standard's theme written into the page, so it needs nothing from DDUXUI. */
export function themedHtml(t: Template, tokens: Tokens): string {
  const html = pageOf(t); if (t.fit === 'own') return html;
  const style = `<style id="dduxui-theme">\n${themeCss(tokens, t.map)}\n</style>\n`;
  const at = html.search(/<\/head>/i); return at < 0 ? style + html : html.slice(0, at) + style + html.slice(at);
}
export function templateFiles(t: Template, tokens: Tokens): PackFile[] {
  const files = t.draft ? [] : folder(t.dir).filter((f) => f.path !== t.entry && !(f.path === 'example.html' && t.entry !== 'example.html') && !(/^examples\/.*\.html$/.test(f.path)) && !/^references\/.*\.md$/.test(f.path) && f.path !== 'assets/example-slides.html');
  return [{ path: t.entry, data: Buffer.from(themedHtml(t, tokens)) }, ...files];
}
const slug = (s: Standard) => `design-${s.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'standard'}`.slice(0, 50);
const link = (t: Template) => `templates/${fileId(t.id)}/${t.entry}`;
const FIT = { full: 'ใช้ธีมของชุดนี้เต็มรูปแบบ', partial: 'ใช้ธีมบางส่วน', own: 'ใช้สีเดิมของ template' };

export function standardMd(s: Standard, list: Template[], withTemplates: boolean): string {
  const t = tokensOf(s), theme = themeOf(s.theme), changed = Object.entries(s.overrides);
  const pairs = CONTRAST_PAIRS.map((p) => { const r = contrast(t[p.fg], t[p.bg], t); return `| ${p.label} | \`${p.fg}\` / \`${p.bg}\` | ${r ? r.toFixed(2) : 'วัดไม่ได้'} | ${r ? (r >= p.min ? 'ผ่าน' : `ต่ำกว่า ${p.min}`) : '-'} |`; });
  return [`# ${s.name}`, '', `ธีมหลัก: **${theme.name}** ${theme.desc}`, '', '## กติกา', '', s.rules.trim() ? s.rules.trim().split('\n').filter((l) => l.trim()).map((l) => `- ${l.replace(/^[-•*]\s*/, '')}`).join('\n') : '- ใช้ค่าจาก tokens เท่านั้น ไม่กำหนดสีหรือระยะเอง', '',
    '## ค่าหลัก', '', '| ชื่อ | ค่า |', '|---|---|', ...['bg', 'surface', 'fg', 'muted', 'border', 'accent', 'accent-on', 'font-display', 'font-body', 'radius-md', 'space-4', 'motion-base'].filter((k) => t[k]).map((k) => `| \`--${k}\` | \`${t[k]}\` |`), '',
    ...(changed.length ? ['ค่าที่ปรับจากธีมเดิม: ' + changed.map(([k, v]) => `\`--${k}: ${v}\``).join(', '), ''] : []),
    '## ความคมชัดของสี (WCAG)', '', '| คู่สี | token | อัตราส่วน | ผล |', '|---|---|---|---|', ...pairs, '',
    ...(list.length ? ['## Template ที่เลือกไว้', '', '| Template | ใช้เมื่อ | กลุ่ม | ธีม |', '|---|---|---|---|', ...list.map((x) => `| ${withTemplates ? `[${x.title}](${link(x)})` : x.title} | ${x.use} | ${groups.find((g) => g.id === x.group)?.label || 'แบบร่าง'} | ${FIT[x.fit]} |`), ''] : [])].join('\n');
}
const skillMd = (s: Standard, name: string, list: Template[], o: PackOptions) => `---
name: ${name}
description: Design standard for this project (${themeOf(s.theme).name}). Use whenever creating or changing any screen, page, component, slide, chart or style in this project, so that colours, type, spacing and layout follow the standard.
---

# Using the design standard

1. Read \`${ROOT}/STANDARD.md\` (rules, key values, chosen templates) and \`${ROOT}/DESIGN.md\` (the visual language) before writing UI.
2. ${o.formats.length ? `Take every colour, font, space, radius and duration from the tokens in \`${ROOT}/${FORMATS[o.formats[0]][0]}\`.` : 'Take every colour, font, space, radius and duration from the values in STANDARD.md.'} Do not invent values.
3. ${o.templates && list.length ? `Start from the closest template in \`${ROOT}/templates/\`. Keep its structure and states, replace its content.` : 'Match the layout patterns described in STANDARD.md.'}
4. Every screen that loads data has four states: loading, empty, error, ready. Text meets WCAG AA contrast. Motion respects prefers-reduced-motion.
5. Where STANDARD.md and DESIGN.md disagree, STANDARD.md wins.
${o.templates && list.length ? `\n## Templates\n\n${list.map((t) => `- \`${ROOT}/${link(t)}\`: ${t.title} - ${t.use}`).join('\n')}\n` : ''}`;

function starterHtml(s: Standard, list: Template[]): string {
  const esc = (x: string) => x.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(s.name)}</title>
<link rel="stylesheet" href="tokens.css">
<style>
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:var(--text-base)/var(--leading-body) var(--font-body)}
main{max-width:var(--container-max);margin:auto;padding:var(--space-12) var(--container-gutter-desktop)}
h1{font:600 var(--text-3xl)/var(--leading-tight) var(--font-display);margin:0 0 var(--space-3)}h2{font:600 var(--text-xl)/1.3 var(--font-display);margin:var(--space-12) 0 var(--space-4)}
p{color:var(--muted);margin:0;max-width:65ch}ul{list-style:none;padding:0;margin:0;display:grid;gap:var(--space-3);grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
li a{display:block;height:100%;padding:var(--space-5);border:1px solid var(--border);border-radius:var(--radius-md);background:var(--surface);color:inherit;text-decoration:none}li a:hover{border-color:var(--accent)}li a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.row{display:flex;flex-wrap:wrap;gap:var(--space-3);align-items:center}.btn{border:0;border-radius:var(--radius-sm);padding:var(--space-3) var(--space-5);background:var(--accent);color:var(--accent-on);font:inherit;font-weight:600;cursor:pointer}.btn:hover{background:var(--accent-hover)}.btn.alt{background:none;color:var(--fg);box-shadow:inset 0 0 0 1px var(--border)}
input{font:inherit;color:inherit;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-sm);padding:var(--space-3) var(--space-4)}.sw{width:72px;height:56px;border-radius:var(--radius-sm);border:1px solid var(--border)}
</style>
</head>
<body><main>
<h1>${esc(s.name)}</h1><p>หน้าตั้งต้นของชุดมาตรฐาน ทุกค่ามาจาก tokens.css แก้ที่เดียวเปลี่ยนทั้งหน้า</p>
<h2>สี</h2><div class="row">${['bg', 'surface', 'fg', 'muted', 'border', 'accent', 'success', 'warn', 'danger'].map((k) => `<div class="sw" style="background:var(--${k})" title="--${k}"></div>`).join('')}</div>
<h2>องค์ประกอบ</h2><div class="row"><button class="btn">บันทึก</button><button class="btn alt">ยกเลิก</button><input aria-label="ชื่อโปรเจกต์" placeholder="ชื่อโปรเจกต์"></div>
${list.length ? `<h2>Template</h2><ul>${list.map((t) => `<li><a href="${esc(link(t))}"><strong>${esc(t.title)}</strong><p>${esc(t.use)}</p></a></li>`).join('')}</ul>` : ''}
</main></body></html>
`;
}
export function buildPack(s: Standard, o: PackOptions): PackFile[] {
  const tokens = tokensOf(s), theme = themeOf(s.theme), list = s.templates.map((id) => { try { return templateOf(id); } catch { return null; } }).filter((t) => t !== null);
  const shipped = o.templates ? list : [], out: PackFile[] = [], add = (p: string, d: string | Buffer) => out.push({ path: p, data: Buffer.isBuffer(d) ? d : Buffer.from(d) });
  add(`${ROOT}/STANDARD.md`, standardMd(s, list, o.templates));
  add(`${ROOT}/DESIGN.md`, fs.readFileSync(path.join(theme.dir, 'DESIGN.md')));
  for (const f of o.formats) add(`${ROOT}/${FORMATS[f][0]}`, FORMATS[f][1](tokens, s.name));
  for (const t of shipped) for (const f of templateFiles(t, tokens)) out.push({ path: `${ROOT}/templates/${fileId(t.id)}/${f.path}`, data: f.data });
  if (o.starter) add(`${ROOT}/index.html`, starterHtml(s, shipped));
  if (o.ai) add(`.claude/skills/${slug(s)}/SKILL.md`, skillMd(s, slug(s), shipped, o));
  add(`${ROOT}/LICENSE`, fs.readFileSync(path.join(REPO, 'LICENSE')));
  add(`${ROOT}/NOTICE.md`, `# ที่มา\n\nTemplate และธีมมาจาก OpenDesign (https://github.com/nexu-io/open-design) สัญญาอนุญาต Apache-2.0 template บางตัวมีไฟล์ LICENSE ของตัวเองอยู่ในโฟลเดอร์นั้น\n\nไฟล์ template ที่มี \`<style id="dduxui-theme">\` ถูกแก้โดย DDUXUI เพื่อใส่ธีม\n\nธีมที่ใช้ชื่อแบรนด์เป็นงานที่ถอดแบบจากหน้าตาสาธารณะ ไม่ได้มาจากเจ้าของแบรนด์ อย่าใช้โลโก้หรือชื่อแบรนด์ของผู้อื่นในงานของคุณ\n`);
  add(`${ROOT}/README.md`, `# ${s.name}\n\nชุดมาตรฐาน UX/UI จาก DDUXUI\n\n${o.starter ? '- เปิด `index.html` ดูสี องค์ประกอบ และ template ทั้งหมด\n' : ''}- \`STANDARD.md\` กติกาและค่าหลักของชุดนี้ อ่านก่อนเริ่มงาน\n- \`DESIGN.md\` แนวทางภาพของธีม ${theme.name}\n${o.formats.map((f) => `- \`${FORMATS[f][0]}\` ${{ css: 'ตัวแปร CSS ใช้ได้กับทุกโปรเจกต์', tailwind: 'Tailwind CSS v4: import ไฟล์นี้แทน tailwindcss', scss: 'ตัวแปร SCSS', ts: 'ค่าคงที่ TypeScript', json: 'W3C Design Tokens สำหรับ Figma และเครื่องมืออื่น' }[f]}\n`).join('')}${o.ai ? `- \`.claude/skills/${slug(s)}/SKILL.md\` ให้ Claude Code ทำตามมาตรฐานนี้เองเมื่อทำงานหน้าจอ\n` : ''}\nแตก ZIP ที่โฟลเดอร์หลักของโปรเจกต์ ไฟล์ทั้งหมดอยู่ใน \`${ROOT}/\`${o.ai ? ' และ `.claude/skills/`' : ''}\n`);
  return out;
}
