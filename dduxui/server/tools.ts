/* What the crew can do. Everything here reads, or adds something inside DDUXUI; a project's files change only after the user approves (runner.decide). */
import fs from 'node:fs';
import path from 'node:path';
import { groups, pageOf, search, templateOf, templates, themeGroups, themeOf, themes } from './catalog.ts';
import { crew } from './crew.ts';
import { insert, now, uid } from './db.ts';
import { DESIGNS, fail, Friendly } from './env.ts';
import { standardMd } from './pack.ts';
import { listFiles, plan, project, readFile } from './projects.ts';
import { createStandard, standard, tokensOf } from './standards.ts';
import { CONTRAST_PAIRS, contrast, tokensCss } from '../shared/tokens.ts';

export interface ToolDef { name: string; description: string; input_schema: { type: 'object'; properties: Record<string, any>; required?: string[] } }
export interface Ctx { chat: string; member: string; project: string | null; standard: string; emit: (e: Record<string, unknown>) => void; ask: (member: string, task: string) => Promise<string> }
const str = (description: string, extra = {}) => ({ type: 'string', description, ...extra });
const def = (name: string, description: string, properties: Record<string, any>, required: string[] = []): ToolDef => ({ name, description, input_schema: { type: 'object', properties, required } });

const BASE: ToolDef[] = [
  def('search_templates', 'Search the template catalogue (about 200 pages, decks, motion pieces and wireframes). Words may be Thai or English and all must match, so use one or two. An empty query with a group lists that group.', { query: str('Words to look for, or empty'), group: str('Limit to one group', { enum: groups.map((g) => g.id) }) }, ['query']),
  def('read_template', "Read one template: its authoring guide (what it is for and how it is laid out) or its HTML.", { id: str('Template id from search_templates'), part: str('Which part', { enum: ['guide', 'html'] }) }, ['id', 'part']),
  def('search_themes', 'Search the 152 themes by name or character. An empty query with a group lists that group.', { query: str('Words to look for, or empty'), group: str('Limit to one group', { enum: themeGroups }) }, ['query']),
  def('read_theme', 'Read a theme: all token values and its design guide.', { id: str('Theme id from search_themes') }, ['id']),
  def('get_standard', "Read the user's design standard for this chat: rules, tokens, contrast and chosen templates.", {}),
  def('create_standard', 'Create a new design standard in DDUXUI from a theme, a few token overrides, templates and rules. Existing standards are not changed. Returns the contrast of the key colour pairs.', { name: str('Short Thai or English name'), theme: str('Theme id'), overrides: { type: 'object', description: 'Token name without dashes to CSS value, for example {"accent":"#0f766e"}', additionalProperties: { type: 'string' } }, templates: { type: 'array', items: { type: 'string' }, description: 'Template ids' }, rules: str('Rules in Thai, one per line') }, ['name', 'theme']),
  def('save_draft', 'Save a finished screen as a draft the user can open in the Simulator and export. Pass the id of an earlier draft to replace it with a new version.', { html: str('A complete HTML document with a <title>, CSS and JavaScript inline'), id: str('Draft id when revising') }, ['html']),
];
const PROJECT: ToolDef[] = [
  def('list_project_files', "List text files in the user's project. Build output, dependencies and files that may hold secrets are left out.", { query: str('Only paths containing this text') }),
  def('read_project_file', "Read one file of the user's project.", { path: str('Path from list_project_files') }, ['path']),
  def('propose_files', "Propose new or replaced files in the user's project. The user sees each file and approves or declines; nothing is written before that.", { reason: str('What this change does, in one Thai sentence'), files: { type: 'array', description: 'Complete files', items: { type: 'object', properties: { path: str('Path inside the project, with forward slashes'), content: str('The whole file') }, required: ['path', 'content'] } } }, ['reason', 'files']),
];
const ASK = def('ask_crew', 'Give one colleague a self-contained task and get their answer back. They do not see this conversation.', { member: str('Who', { enum: crew.filter((m) => !m.lead).map((m) => m.id) }), task: str('The full brief, with ids and constraints') }, ['member', 'task']);
export const toolsFor = (member: string, hasProject: boolean): ToolDef[] => [...BASE, ...(hasProject ? PROJECT : []), ...(crew.find((m) => m.id === member)?.lead ? [ASK] : [])];

/** The API streams tool input without checking it, so every call is checked here before it runs. */
function check(schema: any, v: any, at = 'input'): void {
  if (schema.type === 'string') { if (typeof v !== 'string') fail(`${at} must be a string`); if (schema.enum && !schema.enum.includes(v)) fail(`${at} must be one of ${schema.enum.join(', ')}`); }
  if (schema.type === 'array') { if (!Array.isArray(v)) fail(`${at} must be an array`); v.forEach((x: any, i: number) => check(schema.items, x, `${at}[${i}]`)); }
  if (schema.type === 'object') { if (!v || typeof v !== 'object' || Array.isArray(v)) fail(`${at} must be an object`); for (const k of schema.required || []) if (v[k] === undefined) fail(`${at}.${k} is missing`); for (const [k, x] of Object.entries(v)) if (schema.properties?.[k]) check(schema.properties[k], x, `${at}.${k}`); }
}
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}\n[ตัดเหลือ ${n.toLocaleString()} จาก ${s.length.toLocaleString()} ตัวอักษร]` : s);
const slim = (html: string) => html.replace(/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]{200,}/g, 'data:…');
const pairs = (t: Record<string, string>) => CONTRAST_PAIRS.map((p) => { const r = contrast(t[p.fg], t[p.bg], t); return `${p.fg} on ${p.bg}: ${r ? `${r.toFixed(2)} (needs ${p.min})${r < p.min ? ' FAILS' : ''}` : 'not measurable'}`; }).join('\n');

export function stepLabel(name: string, i: any): string {
  const q = (s: unknown) => (typeof s === 'string' && s ? ` “${s.replace(/\s+/g, ' ').slice(0, 48)}”` : '');
  switch (name) {
    case 'search_templates': return `ค้น template${q(i?.query || i?.group)}`;
    case 'read_template': return `อ่าน template${q(i?.id)}`;
    case 'search_themes': return `ค้นธีม${q(i?.query || i?.group)}`;
    case 'read_theme': return `อ่านธีม${q(i?.id)}`;
    case 'get_standard': return 'อ่านชุดมาตรฐาน';
    case 'create_standard': return `สร้างชุดมาตรฐาน${q(i?.name)}`;
    case 'save_draft': return i?.id ? 'บันทึกแบบร่างรุ่นใหม่' : 'บันทึกแบบร่าง';
    case 'list_project_files': return 'ดูไฟล์ในโปรเจกต์';
    case 'read_project_file': return `อ่านไฟล์${q(i?.path)}`;
    case 'propose_files': return 'เสนอไฟล์ให้อนุมัติ';
    case 'ask_crew': return `ส่งงานให้ ${crew.find((m) => m.id === i?.member)?.name || 'ทีม'}`;
    default: return name;
  }
}
async function exec(ctx: Ctx, name: string, i: any): Promise<string> {
  switch (name) {
    case 'search_templates': {
      const hits = search([...templates.values()].filter((t) => !i.group || t.group === i.group), i.query, (t) => [t.title, t.id, t.name, t.use, groups.find((g) => g.id === t.group)!.label]);
      return hits.length ? `${hits.length} found\n${hits.slice(0, 40).map((t) => `${t.id} | ${t.title} | ${t.use} | group ${t.group} | theme: ${t.fit === 'own' ? 'keeps its own colours' : t.fit}`).join('\n')}` : 'Nothing found. Try one broader word, or list a group with an empty query.';
    }
    case 'read_template': { const t = templateOf(i.id); if (i.part === 'guide') return t.skill ? cut(fs.readFileSync(t.skill, 'utf8'), 16_000) : 'This one has no guide. Read the HTML instead.'; return cut(slim(pageOf(t)), 90_000); }
    case 'search_themes': { const hits = search([...themes.values()].filter((t) => !i.group || t.group === i.group), i.query, (t) => [t.name, t.id, t.group, t.desc]); return hits.length ? `${hits.length} found\n${hits.slice(0, 40).map((t) => `${t.id} | ${t.name} | ${t.dark ? 'dark' : 'light'} | accent ${t.tokens.accent} | ${t.desc.slice(0, 130)}`).join('\n')}` : 'Nothing found. Try one broader English word, or list a group with an empty query.'; }
    case 'read_theme': { const t = themeOf(i.id); return `${tokensCss(t.tokens, t.name)}\nContrast\n${pairs(t.tokens)}\n\n${cut(fs.readFileSync(path.join(t.dir, 'DESIGN.md'), 'utf8'), 14_000)}`; }
    case 'get_standard': { const s = standard(ctx.standard); return `${standardMd(s, s.templates.flatMap((id) => { try { return [templateOf(id)]; } catch { return []; } }), false)}\n${tokensCss(tokensOf(s), s.name)}\nTheme id: ${s.theme}. Template ids: ${s.templates.join(', ') || 'none'}`; }
    case 'create_standard': { const s = createStandard(i); ctx.emit({ type: 'standards' }); ctx.emit({ type: 'made', made: { kind: 'standard', id: s.id, title: s.name } }); return `Created standard ${s.id} "${s.name}".\n${pairs(tokensOf(s))}`; }
    case 'save_draft': {
      if (!/<html[\s>]/i.test(i.html) || !/<\/html>/i.test(i.html)) fail('html must be one complete document, from <html> to </html>');
      if (i.html.length > 1_500_000) fail('html is over 1.5 MB');
      const id = i.id ? String(i.id).replace(/^draft:/, '') : uid(); if (!/^[\w-]{4,40}$/.test(id)) fail('unknown draft id');
      const dir = path.join(DESIGNS, id), file = path.join(dir, 'index.html');
      if (i.id && !fs.existsSync(file)) fail('there is no draft with this id');
      fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(file)) fs.renameSync(file, path.join(dir, `v${fs.readdirSync(dir).filter((f) => /^v\d+\.html$/.test(f)).length + 1}.html`));
      fs.writeFileSync(file, i.html);
      const t = templateOf(`draft:${id}`); ctx.emit({ type: 'made', made: { kind: 'draft', id: t.id, title: t.title } }); ctx.emit({ type: 'drafts' });
      return `Saved as draft:${id} ("${t.title}"). Theme support: ${t.fit}${t.fit === 'full' ? '' : '. Declare and use the standard token names in :root so the Simulator can retheme it.'}`;
    }
    case 'list_project_files': { const r = listFiles(project(ctx.project!), i.query || ''); return `${r.files.join('\n') || 'No matching files'}${r.more ? '\n[more files: narrow the query]' : ''}`; }
    case 'read_project_file': return cut(readFile(project(ctx.project!), i.path), 120_000);
    case 'propose_files': {
      if (!i.files.length || i.files.length > 40) fail('propose between 1 and 40 files');
      const p = project(ctx.project!); plan(p, i.files.map((f: any) => ({ path: f.path, data: Buffer.from(f.content) }))); // refuses bad paths now, not at approval
      const a = insert('actions', { id: uid(), chat: ctx.chat, member: ctx.member, project: p.id, reason: i.reason.slice(0, 500), files: JSON.stringify(i.files.map((f: any) => ({ path: f.path, content: f.content }))), status: 'pending', created: now() });
      ctx.emit({ type: 'action', id: a.id }); return 'The files are now waiting for the user. Nothing has been written. Tell them what to look at and stop here.';
    }
    case 'ask_crew': return ctx.ask(i.member, i.task);
    default: return fail(`unknown tool ${name}`);
  }
}
export async function callTool(ctx: Ctx, name: string, input: unknown): Promise<{ text: string; error?: boolean }> {
  try {
    const t = toolsFor(ctx.member, !!ctx.project).find((x) => x.name === name); if (!t) return { text: `unknown tool ${name}`, error: true };
    check(t.input_schema, input ?? {}); return { text: await exec(ctx, name, input ?? {}) };
  } catch (e) { if (!(e instanceof Friendly)) console.error(e); return { text: e instanceof Friendly ? e.message : 'The tool failed.', error: true }; }
}
