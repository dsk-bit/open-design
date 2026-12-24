/*
 * Claude Code engine: the CLI signed in on this computer, run headless. No API key.
 * Its built-in tools are off; ours reach it over MCP at /mcp with a token that lives as long as the run.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Friendly, PORT } from '../env.ts';
import type { EngineRun } from '../runner.ts';

const BIN = () => process.env.CLAUDE_CODE_PATH || 'claude';
const TIMEOUT = 30 * 60_000;
function cliEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, MCP_TOOL_TIMEOUT: String(TIMEOUT), MAX_MCP_OUTPUT_TOKENS: '60000' };
  delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; // this engine means "my Claude Code login"
  for (const k of Object.keys(env)) if (k.startsWith('CLAUDE_CODE_') || k === 'CLAUDECODE') delete env[k]; // may itself be started from a Claude Code session
  return env;
}
export interface CodeStatus { at: number; version: string | null; loggedIn: boolean }
let seen: CodeStatus = { at: 0, version: null, loggedIn: false }, asking: Promise<CodeStatus> | null = null;
const ask = (...args: string[]) => new Promise<string>((done) => { execFile(BIN(), args, { timeout: 15_000, windowsHide: true, env: cliEnv() }, (_e, out) => done(String(out || ''))); });
/** Installed and signed in? Asked in the background, so a slow CLI never holds up a page. */
export function checkClaudeCode(force = false): Promise<CodeStatus> {
  if (!force && Date.now() - seen.at < 30_000) return Promise.resolve(seen);
  asking ??= (async () => {
    const v = await ask('--version'), version = /claude code/i.test(v) ? v.trim().split(/\s+/)[0] : null; let loggedIn = false;
    if (version) try { loggedIn = JSON.parse(await ask('auth', 'status')).loggedIn === true; } catch { loggedIn = true; /* an older CLI: let the run say so */ }
    seen = { at: Date.now(), version, loggedIn }; asking = null; return seen;
  })();
  return asking;
}
export const claudeCode = () => seen;

/** The CLI takes one prompt, so earlier turns are written out as a transcript. */
function prompt(messages: EngineRun['messages']): string {
  const past = messages.slice(0, -1).map((m) => `<turn from="${m.role === 'user' ? 'user' : 'you'}">\n${m.content}\n</turn>`).join('\n');
  return `${past ? `<conversation_so_far>\n${past}\n</conversation_so_far>\n\n` : ''}${messages.at(-1)!.content}`;
}
export async function runClaudeCode({ system, messages, tools, effort, signal, onText, token }: EngineRun) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'dduxui-')); // a neutral folder: no project settings leak in
  try {
    const mcp = path.join(work, 'mcp.json'), sys = path.join(work, 'system.md');
    fs.writeFileSync(sys, system);
    fs.writeFileSync(mcp, JSON.stringify({ mcpServers: { ddux: { type: 'http', url: `http://127.0.0.1:${PORT}/mcp`, headers: { Authorization: `Bearer ${token}` } } } }), { mode: 0o600 });
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--no-session-persistence', '--strict-mcp-config', '--mcp-config', mcp, '--tools', '', '--permission-mode', 'dontAsk', '--disable-slash-commands',
      '--effort', effort, '--system-prompt-file', sys, '--allowedTools', tools.map((t) => `mcp__ddux__${t.name}`).join(','), ...(process.env.DDUX_CC_MODEL ? ['--model', process.env.DDUX_CC_MODEL] : [])];
    const child = spawn(BIN(), args, { cwd: work, env: cliEnv(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const kill = () => { child.kill(); };
    signal.addEventListener('abort', kill, { once: true }); if (signal.aborted) kill();
    const timer = setTimeout(kill, TIMEOUT);
    child.stdin.on('error', () => {}); child.stdin.end(prompt(messages));
    let stderr = '', model = 'Claude Code', result: any = null, wrote = false, gap = false, buf = '';
    child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-4000); });
    const line = (s: string) => {
      let m: any; try { m = JSON.parse(s); } catch { return; }
      if (m.type === 'system' && m.subtype === 'init') model = m.model || model;
      else if (m.type === 'stream_event' && m.event?.type === 'message_start') gap = wrote;
      else if (m.type === 'stream_event' && m.event?.type === 'content_block_delta' && m.event.delta?.type === 'text_delta') { if (gap) onText('\n\n'); gap = false; wrote = true; onText(m.event.delta.text); }
      else if (m.type === 'result') result = m;
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (c: string) => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); } });
    const code = await new Promise<number | null>((done) => { child.on('error', (e) => { stderr += e.message; done(-1); }); child.on('close', done); });
    clearTimeout(timer); signal.removeEventListener('abort', kill); if (buf.trim()) line(buf);
    if (signal.aborted) throw new Error('aborted');
    if (!result || result.is_error || code !== 0) {
      const why = String(result?.result || stderr || `ออกด้วยรหัส ${code}`).trim().slice(0, 300);
      throw new Friendly(/log ?in|authenticat|credential|oauth/i.test(why) ? 'Claude Code ยังไม่ได้เข้าสู่ระบบ เปิด Terminal พิมพ์ claude แล้วใช้คำสั่ง /login' : `Claude Code ทำงานไม่สำเร็จ: ${why}`);
    }
    if (!wrote && result.result) onText(result.result);
    const u = result.usage || {};
    return { model, usage: { input: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), output: u.output_tokens || 0 } };
  } finally { fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
