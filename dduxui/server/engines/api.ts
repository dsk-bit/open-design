/* Claude API engine: a manual loop, because changes to a project stop for the user's approval. */
import Anthropic from '@anthropic-ai/sdk';
import type { EngineRun } from '../runner.ts';
import { Friendly } from '../env.ts';

export const API_MODEL = () => process.env.DDUX_MODEL || 'claude-opus-5-6';
export const hasApiKey = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const MAX_STEPS = 40;

export async function runApi({ system, messages: history, tools, effort, signal, onText, callTool }: EngineRun) {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [...history]; // append-only from here on: thinking blocks are tied to the exact history
  const usage = { input: 0, output: 0 };
  let retries = 0, gap = false;
  for (let step = 0; step < MAX_STEPS; step++) {
    const stream = client.beta.messages.stream({
      model: API_MODEL(), max_tokens: 128_000, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      thinking: { type: 'adaptive' }, output_config: { effort }, cache_control: { type: 'ephemeral' },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages, tools: tools.map((t) => ({ ...t, eager_input_streaming: true })),
    }, { signal });
    let wrote = false;
    stream.on('text', (d) => { if (gap) { onText('\n\n'); gap = false; } wrote = true; onText(d); });
    let m: Anthropic.Beta.BetaMessage;
    try { m = await stream.finalMessage(); retries = 0; } catch (e) {
      // an unparseable tool input or a dropped connection is retried; API errors and the stop button are not
      if (e instanceof Anthropic.APIError || signal.aborted || wrote || retries++ >= 2) throw e;
      continue;
    }
    usage.input += m.usage.input_tokens + (m.usage.cache_read_input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0); usage.output += m.usage.output_tokens;
    if (m.stop_reason === 'refusal') throw new Friendly('Claude ทำคำขอนี้ไม่ได้ด้วยเหตุผลด้านความปลอดภัย ลองปรับโจทย์ให้ชัดขึ้น');
    if (m.stop_reason === 'max_tokens') throw new Friendly('คำตอบยาวเกินกำหนด ลองแบ่งงานให้เล็กลง');
    messages.push({ role: 'assistant', content: m.content });
    if (m.stop_reason === 'pause_turn') continue;
    const calls = m.content.filter((b) => b.type === 'tool_use');
    if (m.stop_reason !== 'tool_use' || !calls.length) return { model: m.model, usage };
    messages.push({ role: 'user', content: await Promise.all(calls.map(async (c) => { const r = await callTool(c.name, c.input); return { type: 'tool_result' as const, tool_use_id: c.id, content: r.text, ...(r.error ? { is_error: true } : {}) }; })) });
    gap = wrote || gap;
  }
  throw new Friendly(`งานนี้ใช้เกิน ${MAX_STEPS} ขั้น จึงหยุดไว้ก่อน ลองแบ่งงานให้เล็กลง`);
}
export function apiError(e: unknown): string | null {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return 'Claude API ไม่รับ key นี้ ตรวจ ANTHROPIC_API_KEY ใน .env.local';
  if (e instanceof Anthropic.RateLimitError) return 'ใช้ Claude API เกินโควตาชั่วคราว รอสักครู่แล้วลองใหม่';
  if (e instanceof Anthropic.APIConnectionError) return 'ติดต่อ Claude API ไม่ได้ ตรวจอินเทอร์เน็ต';
  if (e instanceof Anthropic.APIError) return `Claude API ตอบกลับข้อผิดพลาด: ${String(e.message).slice(0, 200)}`;
  return null;
}
