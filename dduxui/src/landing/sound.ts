/* The landing soundtrack, played live by the browser's synthesiser: no audio files. One chord loop (IV, V, iii, vi) whose layers come and go with the scenery. */
const BPM = 100, BEAT = 60 / BPM, BAR = BEAT * 4, hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/* Bbmaj9, C6, Am7, Dm9: two bars each */
const CHORDS = [{ root: 34, pad: [58, 62, 65, 69, 72], arp: [70, 74, 77, 81, 84, 81, 77, 74] }, { root: 36, pad: [55, 60, 64, 67, 69], arp: [72, 76, 79, 81, 84, 81, 79, 76] }, { root: 33, pad: [57, 60, 64, 67, 71], arp: [69, 72, 76, 79, 84, 79, 76, 72] }, { root: 38, pad: [57, 60, 62, 65, 76], arp: [74, 77, 81, 84, 88, 84, 81, 77] }];
/* bell tune over sixteen bars: [bar, beat, note, beats] */
const TUNE = [[0, 0, 81, 1.5], [0, 1.5, 84, .5], [0, 2, 86, 2], [1, 1, 84, 1], [1, 2, 81, 2], [2, 0, 79, 1.5], [2, 1.5, 81, .5], [2, 2, 84, 3], [4, 0, 83, 1.5], [4, 1.5, 84, .5], [4, 2, 88, 2], [5, 2, 86, 1], [5, 3, 84, 1], [6, 0, 81, 3], [7, 1, 77, 1], [7, 2, 79, 1], [7, 3, 81, 1], [8, 0, 86, 1.5], [8, 1.5, 88, .5], [8, 2, 89, 2], [9, 1, 88, 1], [9, 2, 84, 2], [10, 0, 86, 1], [10, 1, 84, 1], [10, 2, 79, 3], [12, 0, 84, 1.5], [12, 1.5, 83, .5], [12, 2, 79, 2], [13, 2, 81, 2], [14, 0, 81, 4]];
type Part = 'pad' | 'sub' | 'arp' | 'bell' | 'drum' | 'air';
/* how loud each part is at dusk, corridor, city, stars, launch; then how open the pad filter is */
const MIX: Record<Part, number[]> = { pad: [.5, .42, .4, .56, .52], sub: [.34, .46, .56, .24, .5], arp: [.1, .24, .27, .13, .3], bell: [.22, .1, .1, .3, .24], drum: [0, .42, .6, 0, .5], air: [.12, .1, .05, .1, .1] }, OPEN = [900, 1500, 1900, 1100, 3000];

/** Noise and the echo of a hall. Slow to work out, so the page does it once while it is still loading. */
let made: { noise: AudioBuffer; ir: AudioBuffer } | null = null;
export function tapes(rate = 48000) {
  if (made?.noise.sampleRate === rate) return made;
  const noise = new AudioBuffer({ length: rate * 2, sampleRate: rate }), d = noise.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823) - 1; }
  const L = Math.floor(rate * 3.6), ir = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: rate }); for (let c = 0; c < 2; c++) { const e = ir.getChannelData(c); let y = 0, q = 991 + c * 7919; for (let i = 0; i < L; i++) { q = (q * 16807) % 2147483647; const t = i / L, k = .55 * (1 - t) ** 2 + .04; y += ((q / 1073741823) - 1 - y) * k; e[i] = y * (1 - t) ** 3.2 * Math.min(1, i / 500); } }
  return (made = { noise, ir });
}
export function makeBand(ctx: BaseAudioContext) {
  const out = ctx.createGain(), glue = ctx.createDynamicsCompressor(), limit = ctx.createDynamicsCompressor(); out.gain.value = .9; glue.threshold.value = -20; glue.ratio.value = 2.5; glue.attack.value = .02; glue.release.value = .25; limit.threshold.value = -4; limit.ratio.value = 20; limit.attack.value = .002; limit.release.value = .12; out.connect(glue).connect(limit);
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const { noise, ir } = tapes(ctx.sampleRate);
  // a large hall: decaying noise, darker as it fades
  const hall = ctx.createConvolver(); hall.buffer = ir; hall.connect(gain(.85, out)); const wet = gain(1, hall);
  // echoes that bounce left and right
  const dl = ctx.createDelay(1), dr = ctx.createDelay(1), pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(), fb = ctx.createBiquadFilter(), echo = gain(1, dl); dl.delayTime.value = dr.delayTime.value = BEAT * .75; pl.pan.value = -.75; pr.pan.value = .75; fb.type = 'lowpass'; fb.frequency.value = 3200; dl.connect(pl).connect(gain(.55, out)); dr.connect(pr).connect(gain(.45, out)); dl.connect(dr); dr.connect(fb).connect(gain(.42, dl)); dr.connect(gain(.25, wet));
  const bus = {} as Record<Part, GainNode>; for (const p of Object.keys(MIX) as Part[]) bus[p] = gain(MIX[p][0], out);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = OPEN[0]; lp.Q.value = .8; lp.connect(bus.pad); lp.connect(gain(.35, wet)); const duck = gain(1, lp); bus.arp.connect(gain(.55, echo)); bus.arp.connect(gain(.35, wet)); bus.bell.connect(gain(.5, echo)); bus.bell.connect(gain(.8, wet));
  // wind
  const air = ctx.createBufferSource(), af = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(); air.buffer = noise; air.loop = true; af.type = 'bandpass'; af.frequency.value = 520; af.Q.value = .7; lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg).connect(af.frequency); air.connect(af).connect(bus.air); air.start(); lfo.start();
  const env = (g: AudioParam, t: number, a: number, peak: number, d: number) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); g.setTargetAtTime(0, t + a, d); };
  const osc = (type: OscillatorType, f: number, t: number, end: number, to: AudioNode, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; };
  function pluck(m: number, t: number, v: number) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); p.pan.value = Math.sin(m * 1.3) * .5; f.type = 'lowpass'; f.frequency.setValueAtTime(hz(m) * 7, t); f.frequency.exponentialRampToValueAtTime(hz(m) * 1.4, t + .16); env(g.gain, t, .004, v, .09); osc('sawtooth', hz(m), t, t + .6, f, -5); osc('square', hz(m), t, t + .6, f, 6); f.connect(g).connect(p).connect(bus.arp); }
  function bell(m: number, t: number, len: number, v: number, to: AudioNode = bus.bell) { const g = ctx.createGain(), mod = ctx.createOscillator(), mg = ctx.createGain(), end = t + len + 2.4; env(g.gain, t, .008, v, .25 + len * .35); mod.frequency.value = hz(m) * 3.5; mg.gain.setValueAtTime(hz(m) * 2.2, t); mg.gain.setTargetAtTime(hz(m) * .12, t, .18); const c = osc('sine', hz(m), t, end, g); mod.connect(mg).connect(c.frequency); mod.start(t); mod.stop(end); osc('sine', hz(m) * 2, t, end, gain(.18, g), 4); g.connect(to); }
  function hit(t: number, type: 'kick' | 'hat' | 'clap', v: number) {
    const g = ctx.createGain(); if (type === 'kick') { const o = osc('sine', 120, t, t + .5, g); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(44, t + .09); env(g.gain, t, .002, v, .1); g.connect(bus.drum); return; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; f.type = type === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = type === 'hat' ? 8200 : 1700; f.Q.value = .8; env(g.gain, t, .001, v, type === 'hat' ? .022 : .075); s.connect(f).connect(g).connect(bus.drum); if (type === 'clap') g.connect(gain(.5, wet)); s.start(t, (t * 7.7) % 1.5, .5);
  }
  /** Writes one bar of music at time t. */
  function bar(n: number, t: number) {
    const c = CHORDS[(n >> 1) % 4], first = n % 2 === 0;
    if (first) { const len = BAR * 2; for (const [i, m] of c.pad.entries()) { const g = ctx.createGain(), p = ctx.createStereoPanner(); p.pan.value = (i / 4 - .5) * 1.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075, t + 1.3); g.gain.setValueAtTime(.075, t + len - .4); g.gain.linearRampToValueAtTime(0, t + len + 1.5); g.connect(p).connect(duck); for (const d of [-9, 7]) osc('sawtooth', hz(m), t, t + len + 1.6, g, d + i); osc('triangle', hz(m - 12), t, t + len + 1.6, gain(.6, g)); } }
    { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42, t + .05); g.gain.setValueAtTime(.42, t + BAR - .15); g.gain.linearRampToValueAtTime(0, t + BAR); g.connect(bus.sub); osc('sine', hz(c.root), t, t + BAR, g); osc('triangle', hz(c.root + 12), t, t + BAR, gain(.3, g)); }
    for (let i = 0; i < 16; i++) { const m = c.arp[(i * 3 + (n % 4 === 3 ? i >> 2 : 0)) % 8]; pluck(m, t + i * BEAT / 4, (i % 4 === 0 ? .2 : .13) * (.8 + .2 * Math.sin(i + n))); }
    for (const [b, beat, m, len] of TUNE) if (b === n % 16) bell(m, t + beat * BEAT, len * BEAT, .3);
    for (let i = 0; i < 4; i++) { hit(t + i * BEAT, 'kick', .85); duck.gain.setTargetAtTime(1 - .35 * pump, t + i * BEAT, .008); duck.gain.setTargetAtTime(1, t + i * BEAT + .06, .11); hit(t + (i + .5) * BEAT, 'hat', .2); if (i % 2) hit(t + i * BEAT, 'clap', .3); hit(t + (i + .75) * BEAT, 'hat', .08); }
  }
  let pump = 0;
  function mix(where: number, speed = 0, slide = .5) { const s = Math.min(4, Math.max(0, where || 0)), i = Math.min(3, Math.floor(s)), k = s - i, at = (l: number[]) => l[i] + (l[i + 1] - l[i]) * k, t = ctx.currentTime; for (const p of Object.keys(MIX) as Part[]) bus[p].gain.setTargetAtTime(at(MIX[p]) + (p === 'air' ? Math.min(.5, Math.abs(speed) * .5) : 0), t, slide); lp.frequency.setTargetAtTime(at(OPEN) + Math.min(1500, Math.abs(speed) * 1400), t, slide); pump = at(MIX.drum); }
  const fx = {
    hover: (t: number) => bell(93, t, .02, .05), tap: (t: number) => { bell(84, t, .05, .16); bell(91, t + .07, .1, .14); },
    theme: (t: number) => [77, 81, 84, 88, 93].forEach((m, i) => bell(m, t + i * .05, .3, .12)),
    trick: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3800, t + .45); f.frequency.exponentialRampToValueAtTime(400, t + 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + .4); g.gain.linearRampToValueAtTime(0, t + 1.05); s.connect(f).connect(g).connect(out); g.connect(gain(.5, wet)); s.start(t); s.stop(t + 1.1); [81, 86, 89, 93].forEach((m, i) => bell(m, t + .25 + i * .07, .3, .13)); },
    whoosh: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(1500, t + .5); f.frequency.exponentialRampToValueAtTime(260, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .45); g.gain.linearRampToValueAtTime(0, t + 1.35); s.connect(f).connect(g).connect(out); g.connect(gain(.6, wet)); s.start(t); s.stop(t + 1.4); },
    launch: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.exponentialRampToValueAtTime(1500, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.75, t + .25); g.gain.setTargetAtTime(0, t + 1.3, .5); s.connect(f).connect(g).connect(out); g.connect(gain(.35, wet)); s.start(t); s.stop(t + 4); const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(58, t); o.frequency.exponentialRampToValueAtTime(700, t + 1.6); env(og.gain, t, 1.2, .06, .3); o.connect(og).connect(wet); o.start(t); o.stop(t + 3.5); },
  };
  return { ctx, output: limit as AudioNode, bar, mix, fx, BAR };
}
export type Fx = keyof ReturnType<typeof makeBand>['fx'];

/** Plays the band and keeps it one bar ahead. Nothing is created until the visitor first asks for sound. */
export function makeSound(volume: number) {
  let ctx: AudioContext | null = null, band: ReturnType<typeof makeBand> | null = null, master: GainNode, ear: AnalyserNode, timer = 0, n = 0, next = 0, on = false, vol = volume, gone = 0; const bins = new Uint8Array(64);
  const feed = () => { if (!ctx || !band) return; while (next < ctx.currentTime + band.BAR * .75) { band.bar(n++, next); next += band.BAR; } }, level = () => vol ** 1.6;
  return {
    get on() { return on; },
    async play() {
      on = true; clearTimeout(gone); if (!ctx) { ctx = new AudioContext({ latencyHint: 'playback', sampleRate: 48000 }); band = makeBand(ctx); master = ctx.createGain(); ear = ctx.createAnalyser(); ear.fftSize = 128; ear.smoothingTimeConstant = .75; ear.minDecibels = -78; ear.maxDecibels = -16; master.gain.value = 0; band.output.connect(master).connect(ear).connect(ctx.destination); next = ctx.currentTime + .12; }
      await ctx.resume(); if (!on || !ctx) return; feed(); clearInterval(timer); timer = window.setInterval(feed, 250); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(level(), ctx.currentTime, .4);
    },
    /** Fades out, then stops the clock, so the music goes on from the same place later. */
    pause() { on = false; clearInterval(timer); if (!ctx) return; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, .07); clearTimeout(gone); gone = window.setTimeout(() => { if (!on) void ctx?.suspend(); }, 420); },
    volume(v: number) { vol = v; if (ctx && on) master.gain.setTargetAtTime(level(), ctx.currentTime, .05); },
    scene(s: number, speed: number) { if (on) band?.mix(s, speed); }, fx(k: Fx) { if (on && ctx && band) band.fx[k](ctx.currentTime + .01); },
    bars(count: number): number[] { if (!on || !ctx) return Array(count).fill(0); ear.getByteFrequencyData(bins); return Array.from({ length: count }, (_, i) => bins[1 + Math.floor(i * 3.2)] / 255); },
    get state() { return ctx?.state || 'none'; },
    dispose() { on = false; clearInterval(timer); clearTimeout(gone); if (!ctx) return; const c = ctx; master.gain.setTargetAtTime(0, c.currentTime, .18); ctx = null; setTimeout(() => void c.close(), 900); },
  };
}
