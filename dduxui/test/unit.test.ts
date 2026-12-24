import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ddux-test-')); process.env.DDUX_DATA_DIR = path.join(tmp, 'data');
const { contrast, hexOf, mapVars, parseTokens, themeCss, tokensDtcg, tokensScss, tokensTailwind } = await import('../shared/tokens.ts');
const { templates, themes, groups, templateOf, search } = await import('../server/catalog.ts');
const { activeStandard, createStandard, tokensOf, updateStandard } = await import('../server/standards.ts');
const { buildPack, cleanOptions } = await import('../server/pack.ts');
const projects = await import('../server/projects.ts');
const { zip } = await import('../server/zip.ts');
const { db, insert, uid, now } = await import('../server/db.ts');
const { callTool, toolsFor } = await import('../server/tools.ts');
const { decide } = await import('../server/runner.ts');
after(() => { db.close(); fs.rmSync(tmp, { recursive: true, force: true }); });
const folder = (name: string) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };

test('every template in the catalogue has a page, a group and a thumbnail', () => {
  assert.ok(templates.size > 190 && themes.size > 140); const g = new Set(groups.map((x) => x.id));
  for (const t of templates.values()) { assert.ok(g.has(t.group), t.id); assert.ok(fs.existsSync(path.join(t.dir, t.entry)), t.id); assert.ok(t.thumb, `${t.id} has no thumbnail: npm run thumbs`); }
});
test('search needs every word and reads Thai', () => { const f = (q: string) => search(templates.values(), q, (t) => [t.title, t.id, t.use]).map((t) => t.id); assert.ok(f('แดชบอร์ด').includes('dashboard')); assert.deepEqual(f('แดชบอร์ด zzz'), []); });
test('colours: hex, oklch, color-mix and var resolve, contrast follows WCAG', () => {
  assert.equal(hexOf('oklch(1 0 0)', {}), '#ffffff'); assert.equal(hexOf('var(--a)', { a: '#123456' }), '#123456'); assert.equal(hexOf('var(--a)', { a: 'var(--a)' }), null); assert.ok(hexOf('color-mix(in oklab, #000 50%, #fff)', {}));
  assert.equal(Math.round(contrast('#000', '#fff', {})!), 21); assert.equal(contrast('nonsense', '#fff', {}), null);
});
test("a template's own variable names are mapped to the theme's roles", () => { const { map, fit } = mapVars([['paper', '#fff'], ['ink', '#111'], ['muted', '#777'], ['line', '#ddd'], ['brand', '#f60']]); assert.equal(fit, 'full'); assert.deepEqual([map.paper, map.ink, map.line, map.brand], ['bg', 'fg', 'border', 'accent']); assert.match(themeCss({ bg: '#000' }, map), /--paper: var\(--bg\) !important/); });
test('token files carry the values', () => { const t = parseTokens(':root{--bg:#fff;--accent:#f60;--font-body:"A", sans-serif}'); assert.match(tokensScss(t, 'x'), /\$accent: #ff6600;/); assert.match(tokensTailwind(t, 'x'), /--color-accent: var\(--accent\)/); assert.equal(JSON.parse(tokensDtcg(t, 'x')).color.accent.$value, '#ff6600'); });
test('a token override cannot leave its rule or load a file', () => {
  for (const v of ['red;}body{display:none', 'url(//x)', '</style>', '/* x']) assert.throws(() => createStandard({ name: 'x', theme: 'default', overrides: { accent: v } }));
  const s = createStandard({ name: 'x', theme: 'default', overrides: { accent: '#123456', nope: '1' } }); assert.deepEqual(s.overrides, { accent: '#123456' }); assert.equal(tokensOf(s).accent, '#123456'); assert.throws(() => updateStandard(s.id, { theme: 'no-such-theme' }));
});
test('the pack carries the chosen parts with the theme written in', () => {
  const s = createStandard({ name: 'My App', theme: 'default', overrides: { accent: '#123456' }, templates: ['dashboard'] }), files = buildPack(s, cleanOptions({ formats: ['tailwind'], templates: true, ai: true, starter: true })), get = (p: string) => files.find((f) => f.path === p)?.data.toString();
  assert.match(get('design-standard/tokens.css')!, /--accent: #123456/); assert.match(get('design-standard/templates/dashboard/example.html')!, /dduxui-theme[\s\S]*#123456/); assert.ok(get('.claude/skills/design-my-app/SKILL.md')); assert.ok(get('design-standard/LICENSE')); assert.throws(() => cleanOptions({ formats: [] }));
  const z = zip(files); assert.equal(z.readUInt32LE(0), 0x04034b50); assert.equal(z.readUInt16LE(z.length - 12), files.length);
});
test('every template can be exported', () => { for (const t of templates.values()) { const s = { ...activeStandard(), templates: [t.id] }; const f = buildPack(s, cleanOptions({ templates: true })); assert.ok(f.every((x) => !x.path.includes('..') && !x.path.includes(':') && !x.path.includes('\\')), t.id); } });
test('a project never hands out secrets or reaches outside its folder', () => {
  const dir = folder('app'); fs.writeFileSync(path.join(dir, '.env'), 'KEY=1'); fs.writeFileSync(path.join(dir, 'a.ts'), 'a'); fs.writeFileSync(path.join(tmp, 'outside.txt'), 'x'); const p = projects.addProject({ path: dir });
  assert.deepEqual(projects.listFiles(p).files, ['a.ts']); assert.equal(projects.readFile(p, 'a.ts'), 'a');
  for (const bad of ['.env', '../outside.txt', path.join(tmp, 'outside.txt'), 'x/../../outside.txt']) { assert.throws(() => projects.readFile(p, bad), bad); assert.throws(() => projects.plan(p, [{ path: bad, data: Buffer.from('x') }]), bad); }
  for (const bad of ['.git/hooks/pre-commit', '.env.local', 'C:/x.txt', '/x.txt']) assert.throws(() => projects.plan(p, [{ path: bad, data: Buffer.from('x') }]), bad);
  assert.throws(() => projects.addProject({ path: path.parse(dir).root })); assert.throws(() => projects.addProject({ path: path.resolve(import.meta.dirname, '../..') }));
});
test('installing keeps changed files unless told otherwise, and backs them up', () => {
  const dir = folder('inst'), p = projects.addProject({ path: dir }), files = [{ path: 'd/a.css', data: Buffer.from('new') }, { path: 'd/b.css', data: Buffer.from('b') }]; fs.mkdirSync(path.join(dir, 'd')); fs.writeFileSync(path.join(dir, 'd/a.css'), 'mine');
  const r = projects.write(p, files, false); assert.deepEqual([r.written, r.kept], [1, 1]); assert.equal(fs.readFileSync(path.join(dir, 'd/a.css'), 'utf8'), 'mine');
  const r2 = projects.write(p, files, true); assert.equal(fs.readFileSync(path.join(dir, 'd/a.css'), 'utf8'), 'new'); assert.equal(fs.readFileSync(path.join(r2.backup!, 'd/a.css'), 'utf8'), 'mine');
});
test('the crew can only propose; one approval writes once', async () => {
  const dir = folder('crew'), p = projects.addProject({ path: dir }), s = activeStandard(), chat = uid(); insert('chats', { id: chat, title: 't', member: 'atlas', project: p.id, standard: s.id, created: now(), updated: now() });
  const seen: any[] = [], ctx = { chat, member: 'atlas', project: p.id as string, standard: s.id, emit: (e: any) => seen.push(e), ask: async () => '' };
  assert.ok(!(await callTool(ctx, 'propose_files', { reason: 'r', files: [{ path: 'x.css', content: 'x' }] })).error); assert.ok(!fs.existsSync(path.join(dir, 'x.css')));
  const id = seen.find((e) => e.type === 'action').id; decide(id, true); assert.equal(fs.readFileSync(path.join(dir, 'x.css'), 'utf8'), 'x'); fs.rmSync(path.join(dir, 'x.css')); assert.throws(() => decide(id, true)); assert.ok(!fs.existsSync(path.join(dir, 'x.css')));
  await callTool(ctx, 'propose_files', { reason: 'r', files: [{ path: 'y.css', content: 'y' }] }); const no = seen.filter((e) => e.type === 'action')[1].id; decide(no, false); assert.throws(() => decide(no, true)); assert.ok(!fs.existsSync(path.join(dir, 'y.css')));
  assert.ok((await callTool(ctx, 'propose_files', { reason: 'r', files: [{ path: '../z', content: '' }] })).error); assert.ok((await callTool(ctx, 'propose_files', { reason: 'r', files: 'x' })).error);
  assert.ok((await callTool(ctx, 'ask_crew', { member: 'vega', task: 't' })).error, 'only the lead gives out work'); assert.ok((await callTool({ ...ctx, project: null }, 'read_project_file', { path: 'a' })).error); assert.ok(!toolsFor('vega', false).some((t) => /project|propose/.test(t.name)));
});
test('drafts keep earlier versions and stay inside their folder', async () => {
  const ctx = { chat: 'c', member: 'vega', project: null, standard: activeStandard().id, emit: () => {}, ask: async () => '' }, html = (t: string) => `<!doctype html><html><head><title>${t}</title></head><body></body></html>`;
  const id = (await callTool(ctx, 'save_draft', { html: html('หนึ่ง') })).text.match(/draft:[\w-]+/)![0]; assert.equal(templateOf(id).title, 'หนึ่ง'); await callTool(ctx, 'save_draft', { html: html('สอง'), id }); assert.equal(templateOf(id).title, 'สอง'); assert.ok(fs.existsSync(path.join(templateOf(id).dir, 'v1.html')));
  for (const bad of ['../../x', 'draft:../x', 'missing1']) assert.ok((await callTool(ctx, 'save_draft', { html: html('x'), id: bad })).error); assert.ok((await callTool(ctx, 'save_draft', { html: 'hi' })).error);
});
