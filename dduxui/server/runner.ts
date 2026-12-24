/* Runs: one crew member working on one request. They live in this process, so closing the page does not stop them. */
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { all, get, insert, now, run, setting, uid, type Row } from './db.ts';
import { crew, memberOf, promptOf } from './crew.ts';
import { fail, Friendly } from './env.ts';
import { API_MODEL, apiError, hasApiKey, runApi } from './engines/api.ts';
import { claudeCode, checkClaudeCode, runClaudeCode } from './engines/claude-code.ts';
import { project, write } from './projects.ts';
import { activeStandard, standard } from './standards.ts';
import { callTool, stepLabel, toolsFor, type Ctx, type ToolDef } from './tools.ts';

export type Effort = 'low' | 'medium' | 'high';
export const EFFORTS: Effort[] = ['low', 'medium', 'high'];
export interface EngineRun { system: string; messages: { role: 'user' | 'assistant'; content: string }[]; tools: ToolDef[]; effort: Effort; signal: AbortSignal; token: string; onText: (d: string) => void; callTool: (name: string, input: unknown) => Promise<{ text: string; error?: boolean }> }
interface Step { id: string; label: string; state: 'running' | 'done' | 'error'; member: string }
interface Live { id: string; chat: string; member: string; text: string; steps: Step[]; made: Row[]; abort: AbortController; started: number }

export const bus = new EventEmitter(); bus.setMaxListeners(100);
export const emit = (e: Record<string, unknown>) => bus.emit('event', e);
const live = new Map<string, Live>(); // by chat
const tokens = new Map<string, { member: string; hasProject: boolean; call: EngineRun['callTool'] }>(); // for MCP
export const liveOf = (chat: string) => { const r = live.get(chat); return r ? { id: r.id, member: r.member, text: r.text, steps: r.steps, made: r.made, started: r.started } : null; };
export const running = () => [...live.keys()];

export function engineStatus() {
  const cc = claudeCode(), want = setting('engine', 'auto'), api = hasApiKey(), code = !!cc.version && cc.loggedIn;
  const use = want === 'api' ? (api ? 'api' : null) : want === 'claude-code' ? (code ? 'claude-code' : null) : code ? 'claude-code' : api ? 'api' : null;
  return { want, use, checked: cc.at > 0, api, model: API_MODEL(), claudeCode: { version: cc.version, loggedIn: cc.loggedIn }, effort: setting('effort', 'medium') };
}
async function work(member: string, messages: EngineRun['messages'], ctx: Ctx, o: { effort: Effort; signal: AbortSignal; onText: (d: string) => void; onStep: (s: Step) => void }) {
  await checkClaudeCode(); const use = engineStatus().use; if (!use) fail('ยังไม่มี AI พร้อมใช้ เข้าสู่ระบบ Claude Code หรือใส่ ANTHROPIC_API_KEY ใน .env.local');
  const token = crypto.randomBytes(24).toString('hex');
  const call: EngineRun['callTool'] = async (name, input) => {
    if (o.signal.aborted) return { text: 'stopped', error: true };
    const s: Step = { id: uid(), label: stepLabel(name, input), state: 'running', member }; o.onStep(s);
    const r = await callTool(ctx, name, input); o.onStep({ ...s, state: r.error ? 'error' : 'done' }); return r;
  };
  tokens.set(token, { member, hasProject: !!ctx.project, call });
  const p = ctx.project ? project(ctx.project) : null;
  const system = `${promptOf(member)}\n\nThis chat\n- Standard: "${standard(ctx.standard).name}" (read it with get_standard).\n- ${p ? `Project: "${p.name}". Its files are available through the project tools.` : 'No project folder is attached, so there are no project tools.'}`;
  try { return await (use === 'api' ? runApi : runClaudeCode)({ system, messages, tools: toolsFor(member, !!p), effort: o.effort, signal: o.signal, token, onText: o.onText, callTool: call }); } finally { tokens.delete(token); }
}

export function send(chatId: string, text: string, memberId?: string, effort?: string) {
  const chat = get('SELECT * FROM chats WHERE id = ?', chatId) || fail('ไม่พบแชทนี้'); if (live.has(chatId)) fail('ทีมกำลังทำงานในแชทนี้อยู่ รอให้เสร็จหรือกดหยุดก่อน');
  const member = memberOf(memberId || chat!.member) || fail('ไม่พบสมาชิกคนนี้'), t = now();
  if (!chat!.standard || !get('SELECT id FROM standards WHERE id = ?', chat!.standard)) { chat!.standard = activeStandard().id; run('UPDATE chats SET standard = ? WHERE id = ?', chat!.standard, chatId); }
  if (chat!.project && !get('SELECT id FROM projects WHERE id = ?', chat!.project)) { chat!.project = null; run('UPDATE chats SET project = NULL WHERE id = ?', chatId); }
  insert('messages', { id: uid(), chat: chatId, role: 'user', text, meta: '{}', created: t }); run('UPDATE chats SET updated = ?, member = ? WHERE id = ?', t, (member as any).id, chatId);
  void go(chat!, (member as any).id, EFFORTS.includes(effort as Effort) ? (effort as Effort) : (setting('effort', 'medium') as Effort));
}
async function go(chat: Row, member: string, effort: Effort) {
  const r: Live = { id: uid(), chat: chat.id, member, text: '', steps: [], made: [], abort: new AbortController(), started: now() }; live.set(chat.id, r); emit({ type: 'run', chat: chat.id, state: 'running' });
  const onStep = (s: Step) => { const i = r.steps.findIndex((x) => x.id === s.id); if (i < 0) r.steps.push(s); else r.steps[i] = s; emit({ type: 'step', chat: chat.id, step: s }); };
  const tell = (e: Record<string, any>) => { if (e.type === 'made') { r.made = [...r.made.filter((m) => m.id !== e.made.id), e.made]; } emit({ ...e, chat: chat.id }); };
  const actions: string[] = [];
  const base = { chat: chat.id, project: chat.project as string | null, standard: chat.standard as string, emit: (e: Record<string, any>) => { if (e.type === 'action') actions.push(e.id); tell(e); } };
  const ask = async (who: string, task: string) => {
    let out = ''; await work(who, [{ role: 'user', content: task }], { ...base, member: who, ask: async () => fail('only the lead gives out work') }, { effort, signal: r.abort.signal, onText: (d) => { out += d; }, onStep });
    return out.trim() || 'No answer came back.';
  };
  const past = all("SELECT role, text, meta FROM messages WHERE chat = ? ORDER BY created, rowid", chat.id).filter((m) => m.text.trim());
  const messages = past.map((m) => ({ role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant', content: m.role === 'event' ? `[system note] ${m.text}` : m.role === 'assistant' ? m.text + ((JSON.parse(m.meta).made || []) as Row[]).map((x) => `\n[made ${x.kind} ${x.id} "${x.title}"]`).join('') : m.text }));
  // text reaches the page in small batches: one event per token would only make the browser work harder
  let hold = '', timer: NodeJS.Timeout | null = null; const flush = () => { timer = null; if (hold) { emit({ type: 'text', chat: chat.id, delta: hold }); hold = ''; } };
  let error: string | null = null, done: { model: string; usage: { input: number; output: number } } | null = null;
  try { done = await work(member, messages, { ...base, member, ask }, { effort, signal: r.abort.signal, onStep, onText: (d) => { r.text += d; hold += d; timer ??= setTimeout(flush, 60); } }); } catch (e) {
    if (r.abort.signal.aborted) error = 'หยุดแล้ว'; else { error = e instanceof Friendly ? e.message : apiError(e) || 'ทำงานไม่สำเร็จ ลองส่งอีกครั้ง'; if (!(e instanceof Friendly)) console.error(e); }
  }
  if (timer) clearTimeout(timer); flush();
  try { insert('messages', { id: r.id, chat: chat.id, role: 'assistant', text: r.text.trim(), meta: JSON.stringify({ member, steps: r.steps.map((s) => (s.state === 'running' ? { ...s, state: 'error' } : s)), made: r.made, actions, error, model: done?.model, usage: done?.usage, ms: now() - r.started }), created: now() }); run('UPDATE chats SET updated = ? WHERE id = ?', now(), chat.id); } catch { /* the chat was deleted while it ran */ }
  live.delete(chat.id); emit({ type: 'run', chat: chat.id, state: error ? 'failed' : 'done' });
}
export const stop = (chat: string) => live.get(chat)?.abort.abort();
export const stopAll = () => { for (const r of live.values()) r.abort.abort(); };

/** The only place where a proposal becomes files. One approval writes once. */
export function decide(id: string, approve: boolean) {
  const a = get('SELECT * FROM actions WHERE id = ?', id) || fail('ไม่พบรายการนี้');
  if (!run("UPDATE actions SET status = ?, decided = ? WHERE id = ? AND status = 'pending'", approve ? 'writing' : 'declined', now(), id).changes) fail('รายการนี้ตัดสินใจไปแล้ว');
  const files = JSON.parse(a!.files) as { path: string; content: string }[]; let note = `ผู้ใช้ไม่อนุมัติ: ${a!.reason}`;
  if (approve) try { const r = write(project(a!.project), files.map((f) => ({ path: f.path, data: Buffer.from(f.content) })), true); note = `ผู้ใช้อนุมัติแล้ว เขียน ${r.written} ไฟล์: ${files.map((f) => f.path).join(', ')}`; run("UPDATE actions SET status = 'done', result = ? WHERE id = ?", JSON.stringify(r), id); } catch (e) {
    const why = e instanceof Friendly ? e.message : 'เขียนไฟล์ไม่สำเร็จ อาจมีบางไฟล์ที่เขียนไปแล้ว'; if (!(e instanceof Friendly)) console.error(e);
    run("UPDATE actions SET status = 'failed', result = ? WHERE id = ?", JSON.stringify({ error: why }), id); note = `อนุมัติแล้วแต่ไม่สำเร็จ: ${why}`;
  }
  insert('messages', { id: uid(), chat: a!.chat, role: 'event', text: note, meta: '{}', created: now() }); emit({ type: 'action', id, chat: a!.chat }); return get('SELECT * FROM actions WHERE id = ?', id)!;
}
export function recover() { run("UPDATE actions SET status = 'failed', result = ? WHERE status = 'writing'", JSON.stringify({ error: 'ระบบปิดระหว่างเขียนไฟล์ ตรวจไฟล์ในโปรเจกต์' })); }

/** Minimal MCP over HTTP (stateless, JSON replies) so Claude Code can use our tools during one run. */
export async function handleMcp(req: IncomingMessage, res: ServerResponse, body: any) {
  const ctx = tokens.get((req.headers.authorization || '').replace(/^Bearer /, ''));
  if (!ctx) { res.writeHead(401).end(); return; } if (req.method !== 'POST') { res.writeHead(405, { Allow: 'POST' }).end(); return; }
  const answer = async (m: any) => {
    if (m?.id === undefined) return null; const ok = (result: object) => ({ jsonrpc: '2.0', id: m.id, result });
    switch (m.method) {
      case 'initialize': return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'dduxui', version: '1' } });
      case 'ping': return ok({});
      case 'tools/list': return ok({ tools: toolsFor(ctx.member, ctx.hasProject).map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema })) });
      case 'tools/call': { const r = await ctx.call(m.params?.name, m.params?.arguments || {}); return ok({ content: [{ type: 'text', text: r.text }], isError: !!r.error }); }
      default: return { jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'method not found' } };
    }
  };
  const out = Array.isArray(body) ? (await Promise.all(body.map(answer))).filter(Boolean) : await answer(body);
  if (!out || (Array.isArray(out) && !out.length)) { res.writeHead(202).end(); return; }
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(out));
}
export { crew };
