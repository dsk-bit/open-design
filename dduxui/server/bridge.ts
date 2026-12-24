/* Runs inside every previewed page (sandboxed, opaque origin). The Simulator talks to it by postMessage, so a theme change never reloads the page. */
export function bridge(): void {
  // Storage throws in a sandboxed page; templates that remember a setting get a private copy in memory instead
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try { void window[name].length; } catch {
      const m = new Map<string, string>();
      const store = { getItem: (k: string) => m.get(String(k)) ?? null, setItem: (k: string, v: string) => { m.set(String(k), String(v)); }, removeItem: (k: string) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } };
      try { Object.defineProperty(window, name, { value: store, configurable: true }); } catch { /* the page copes or not, as before */ }
    }
  }
  if (window.parent === window) return;
  const say = (data: object) => window.parent.postMessage({ dduxui: 1, ...data }, '*');
  const sheet = (id: string, css: string) => { let el = document.getElementById(id); if (!el) { el = document.createElement('style'); el.id = id; (document.head || document.documentElement).append(el); } if (el.textContent !== css) el.textContent = css; };
  let inspecting = false, metering = false, box: HTMLElement | null = null;
  const lum = (c: number[]) => { const [r, g, b] = c.map((n) => { const x = n / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = (s: string) => { const m = s.match(/[\d.]+/g)?.map(Number); return m && s.startsWith('rgb') ? { c: m.slice(0, 3), a: m[3] ?? 1 } : null; };
  const backing = (el: Element | null): string | null => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c && c.a > 0.98) return s.backgroundColor; if (c && c.a > 0) return null; } return 'rgb(255, 255, 255)'; };
  const point = (el: Element) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), back = backing(el), f = rgb(s.color), b = back && rgb(back);
    if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;outline:2px solid #ff9a4d;outline-offset:1px;background:rgba(255,154,77,.12);will-change:transform'; document.documentElement.append(box); }
    box.style.transform = `translate(${r.left}px,${r.top}px)`; box.style.width = `${r.width}px`; box.style.height = `${r.height}px`;
    let ratio: number | null = null; if (f && b && f.a > 0.98) { const [hi, lo] = [lum(f.c), lum(b.c)].sort((x, y) => y - x); ratio = Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; }
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
    say({ type: 'inspect', el: { tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className.slice(0, 60) : '', w: Math.round(r.width), h: Math.round(r.height), font: s.fontFamily.split(',')[0].replace(/["']/g, ''), size: s.fontSize, weight: s.fontWeight, line: s.lineHeight, color: s.color, back, ratio: own ? ratio : null, radius: s.borderRadius, padding: s.padding } });
  };
  addEventListener('pointermove', (e) => { if (inspecting && e.target instanceof Element && e.target !== box) point(e.target); }, { passive: true, capture: true });
  addEventListener('click', (e) => {
    if (inspecting) { e.preventDefault(); e.stopPropagation(); return; }
    // links would leave the template: keep in-page anchors, stop the rest
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null, href = a?.getAttribute('href') || '';
    if (a && !href.startsWith('#') && !href.startsWith('javascript:')) { e.preventDefault(); say({ type: 'link', href: href.slice(0, 200) }); }
  }, true);
  const meter = () => { let n = 0, t0 = performance.now(); const tick = (t: number) => { if (!metering) return; n++; if (t - t0 >= 1000) { say({ type: 'fps', fps: Math.round((n * 1000) / (t - t0)) }); n = 0; t0 = t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
  addEventListener('message', (e) => {
    const m = e.data; if (e.source !== window.parent || !m || m.dduxui !== 1) return;
    if (m.type === 'state') {
      sheet('dduxui-theme', m.css || '');
      sheet('dduxui-sim', [m.still && '*,*::before,*::after{animation-duration:.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}', m.text && m.text !== 1 && `html{zoom:${Number(m.text)}}`, m.outline && '*{outline:1px solid rgba(255,154,77,.35)!important;outline-offset:-1px}'].filter(Boolean).join('\n'));
      if (m.rtl !== undefined) document.documentElement.dir = m.rtl ? 'rtl' : '';
      inspecting = !!m.inspect; if (!inspecting && box) { box.remove(); box = null; }
      if (m.meter && !metering) { metering = true; meter(); } metering = !!m.meter;
      say({ type: 'applied' });
    } else if (m.type === 'key') { const o = { key: m.key, code: m.key, bubbles: true, cancelable: true }; (document.activeElement || document.body || document).dispatchEvent(new KeyboardEvent('keydown', o)); }
    else if (m.type === 'scroll') scrollTo({ top: m.top, behavior: 'smooth' });
  });
  addEventListener('scroll', () => say({ type: 'scroll', top: scrollY }), { passive: true });
  say({ type: 'hello' });
  addEventListener('load', () => say({ type: 'ready', height: document.documentElement.scrollHeight }));
}
export const BRIDGE = `<script>(${bridge.toString()})()</script>`;
/** Puts the bridge in front of everything else the page loads. */
export function withBridge(html: string): string {
  const at = html.match(/<head[^>]*>/i) || html.match(/<html[^>]*>/i) || html.match(/<!doctype[^>]*>/i);
  return at ? html.slice(0, at.index! + at[0].length) + BRIDGE + html.slice(at.index! + at[0].length) : BRIDGE + html;
}
