/* The landing soundtracks, played live by the browser's synthesiser: no audio files. Five tunes share one studio of instruments; the layers of each come and go with the scenery. */
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
type Part = 'pad' | 'sub' | 'arp' | 'bell' | 'drum' | 'air';
type Studio = ReturnType<typeof studio>;
export interface Tune { id: string; name: string; about: string; bpm: number; level: number; /** how loud each part is at dusk, corridor, city, stars, launch */ mix: Record<Part, number[]>; /** how open the pad filter is at the same places */ open: number[]; /** how much of the arpeggio goes to the echoes and to the hall */ send: [number, number]; /** writes one bar at time t */ bar(v: Studio, n: number, t: number, beat: number): void }
type Note = [number, number, number, number]; // bar, beat, note, beats
const at = <T>(l: T[], n: number) => l[n % l.length], luck = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- the tunes: all in the scale of F, so the clicks and chimes of the page fit every one ---------- */
/* Bbmaj9, C6, Am7, Dm9: two bars each */
const SKY = [{ root: 34, pad: [58, 62, 65, 69, 72], arp: [70, 74, 77, 81, 84, 81, 77, 74] }, { root: 36, pad: [55, 60, 64, 67, 69], arp: [72, 76, 79, 81, 84, 81, 79, 76] }, { root: 33, pad: [57, 60, 64, 67, 71], arp: [69, 72, 76, 79, 84, 79, 76, 72] }, { root: 38, pad: [57, 60, 62, 65, 76], arp: [74, 77, 81, 84, 88, 84, 81, 77] }];
const SKYTUNE: Note[] = [[0, 0, 81, 1.5], [0, 1.5, 84, .5], [0, 2, 86, 2], [1, 1, 84, 1], [1, 2, 81, 2], [2, 0, 79, 1.5], [2, 1.5, 81, .5], [2, 2, 84, 3], [4, 0, 83, 1.5], [4, 1.5, 84, .5], [4, 2, 88, 2], [5, 2, 86, 1], [5, 3, 84, 1], [6, 0, 81, 3], [7, 1, 77, 1], [7, 2, 79, 1], [7, 3, 81, 1], [8, 0, 86, 1.5], [8, 1.5, 88, .5], [8, 2, 89, 2], [9, 1, 88, 1], [9, 2, 84, 2], [10, 0, 86, 1], [10, 1, 84, 1], [10, 2, 79, 3], [12, 0, 84, 1.5], [12, 1.5, 83, .5], [12, 2, 79, 2], [13, 2, 81, 2], [14, 0, 81, 4]];
/* Dm, Bb, Gm, A: one bar each, twice as dark */
const NEON = [{ root: 38, pad: [57, 62, 65, 69] }, { root: 34, pad: [58, 62, 65, 70] }, { root: 31, pad: [55, 58, 62, 67] }, { root: 33, pad: [57, 61, 64, 69] }];
const NEONTUNE: Note[] = [[0, 0, 74, 1.5], [0, 1.5, 77, .5], [0, 2, 81, 1.75], [1, 0, 79, .75], [1, .75, 77, .75], [1, 1.5, 74, 2], [2, 0, 70, 1.5], [2, 1.5, 74, .5], [2, 2, 79, 1.75], [3, 0, 77, .75], [3, .75, 76, .75], [3, 1.5, 73, 2.25], [4, 0, 86, 2.5], [4, 2.5, 84, .5], [4, 3, 81, 1], [5, 0, 82, 1.5], [5, 1.5, 81, .5], [5, 2, 77, 2], [6, 0, 79, 1.5], [6, 1.5, 82, .5], [6, 2, 81, 1], [6, 3, 79, 1], [7, 0, 81, 3.5]];
/* Fmaj7#11, Em7, Dm11, Cadd9: four bars each, no pulse */
const DEEP = [{ root: 29, pad: [53, 60, 64, 67, 71] }, { root: 28, pad: [52, 59, 62, 67, 74] }, { root: 26, pad: [50, 57, 60, 65, 67] }, { root: 24, pad: [48, 55, 62, 64, 72] }], STARS = [84, 88, 91, 93, 95, 96, 100, 103];
/* Dm9, Bbmaj7, Fadd9, C: two bars each, at drum and bass speed */
const WARP = [{ root: 38, pad: [62, 65, 69, 72, 76] }, { root: 34, pad: [62, 65, 70, 74, 77] }, { root: 41, pad: [60, 65, 69, 72, 79] }, { root: 36, pad: [60, 64, 67, 72, 79] }];
const WARPTUNE: Note[] = [[0, 0, 81, 3], [0, 3, 84, 1], [1, 0, 86, 2], [1, 2, 84, 2], [2, 0, 82, 3], [2, 3, 81, 1], [3, 0, 77, 4], [4, 0, 79, 3], [4, 3, 81, 1], [5, 0, 84, 2], [5, 2, 88, 2], [6, 0, 86, 3], [6, 3, 84, 1], [7, 0, 79, 3.5]];
/* Fmaj9, Em7, Dm9, Cmaj9 with a turn: one bar each */
const CAFE = [{ root: 41, keys: [57, 60, 64, 67] }, { root: 40, keys: [55, 59, 62, 66] }, { root: 38, keys: [53, 57, 60, 64] }, { root: 36, keys: [52, 55, 59, 62] }, { root: 41, keys: [57, 60, 64, 67] }, { root: 40, keys: [55, 59, 62, 67] }, { root: 45, keys: [55, 60, 64, 67] }, { root: 43, keys: [53, 57, 60, 64] }];
const CAFETUNE: Note[] = [[0, .5, 72, .5], [0, 1, 76, 1], [0, 2.5, 79, 1.5], [1, 1.5, 78, .5], [1, 2, 74, 1.5], [2, .5, 72, .5], [2, 1, 77, 1], [2, 2.5, 76, .5], [2, 3, 72, 1], [3, 1, 74, 2.5], [4, .5, 81, .5], [4, 1, 79, 1], [4, 2.5, 76, 1.5], [5, 1.5, 74, .5], [5, 2, 71, 1.5], [6, .5, 72, .5], [6, 1, 76, .5], [6, 1.5, 79, 1], [6, 3, 81, 1], [7, 1, 77, 1], [7, 2.5, 74, 1.5]];

export const TUNES: Tune[] = [
  { id: 'sky', name: 'ลอยเหนือเมฆ', about: 'สดใส โปร่ง เหมือนบินตอนเย็น', bpm: 100, level: 1, send: [.55, .35], open: [900, 1500, 1900, 1100, 3000],
    mix: { pad: [.5, .42, .4, .56, .52], sub: [.34, .46, .56, .24, .5], arp: [.1, .24, .27, .13, .3], bell: [.22, .1, .1, .3, .24], drum: [0, .42, .6, 0, .5], air: [.12, .1, .05, .1, .1] },
    bar(v, n, t, B) {
      const c = at(SKY, n >> 1); if (n % 2 === 0) v.pad(c.pad, t, B * 8, .075, 1.3); v.sub(c.root, t, B * 4, .42);
      for (let i = 0; i < 16; i++) v.pluck(c.arp[(i * 3 + (n % 4 === 3 ? i >> 2 : 0)) % 8], t + i * B / 4, (i % 4 === 0 ? .2 : .13) * (.8 + .2 * Math.sin(i + n)));
      for (const [b, k, m, len] of SKYTUNE) if (b === n % 16) v.bell(m, t + k * B, len * B, .3);
      for (let i = 0; i < 4; i++) { v.kick(t + i * B, .85); v.duck(t + i * B, .35); v.hat(t + (i + .5) * B, .2); if (i % 2) v.clap(t + i * B, .3); v.hat(t + (i + .75) * B, .08); }
    } },
  { id: 'neon', name: 'เมืองนีออน', about: 'ซินธ์เวฟมืดๆ เบสหนัก แบบไซเบอร์พังก์', bpm: 112, level: .58, send: [.5, .2], open: [1300, 1700, 2300, 1300, 3200],
    mix: { pad: [.34, .34, .36, .5, .4], sub: [.5, .6, .66, .4, .62], arp: [.12, .2, .24, .16, .26], bell: [.3, .2, .26, .36, .34], drum: [.42, .62, .72, .2, .68], air: [.08, .06, .03, .1, .08] },
    bar(v, n, t, B) {
      const c = at(NEON, n); v.pad(c.pad, t, B * 4, .085, .12, .35);
      for (let i = 0; i < 16; i++) { if (i % 4 === 0) continue; v.bass(c.root + (i % 4 === 2 ? 12 : 0), t + i * B / 4, B / 4 * .92, i % 4 === 2 ? .3 : .36, 420 + 380 * Math.abs(Math.sin((n * 16 + i) * .049))); } v.bass(c.root, t, B / 4, .4, 900);
      for (let i = 0; i < 8; i++) v.pluck(at([...c.pad, c.pad[1] + 12, c.pad[2] + 12], i * 5 + n) + 12, t + (i + .5) * B / 2, .13);
      if (n % 16 >= 4) for (const [b, k, m, len] of NEONTUNE) if (b === n % 8) v.lead(m, t + k * B, len * B, .15);
      for (let i = 0; i < 4; i++) { v.kick(t + i * B, .95); v.duck(t + i * B, .5); if (i % 2) v.snare(t + i * B, .55, .9); v.hat(t + (i + .5) * B, .22); v.hat(t + (i + .25) * B, .07); v.hat(t + (i + .75) * B, .1); } if (n % 8 === 7) for (let i = 0; i < 4; i++) v.tom(t + (3 + i / 4) * B, 57 - i * 5, .5);
    } },
  { id: 'deep', name: 'อวกาศลึก', about: 'เงียบ กว้าง ไม่มีกลอง ฟังแล้วสงบ', bpm: 60, level: .8, send: [.8, .8], open: [620, 780, 900, 700, 1500],
    mix: { pad: [.72, .7, .7, .74, .78], sub: [.42, .46, .5, .36, .5], arp: [.16, .2, .18, .2, .22], bell: [.26, .26, .24, .34, .32], drum: [.3, .34, .36, .24, .5], air: [.24, .2, .16, .22, .26] },
    bar(v, n, t, B) {
      const c = at(DEEP, n >> 2), k = n % 4; if (!k) { v.pad(c.pad, t, B * 16, .085, 5, 4.5); v.kick(t, .5, 38, .9); v.sub(c.root + 12, t, B * 16, .34, 2.5); }
      for (let i = 0; i < 4; i++) { const r = luck(n * 4 + i); if (r > .5) v.bell(at(STARS, Math.floor(r * 97)), t + (i + luck(n * 9 + i) * .6) * B, 1.6, .1 + .14 * luck(i + n * 3)); }
      if (k === 1 || (k === 3 && n % 8 > 3)) v.glide(c.pad[3] + 12, c.pad[k === 1 ? 4 : 2] + 12, t, B * 5, .16); if (k === 2) for (let i = 0; i < 3; i++) v.pluck(c.pad[(i * 2 + 1) % 5] + 12, t + i * B * .75, .16, .5);
    } },
  { id: 'warp', name: 'ความเร็วแสง', about: 'เร็ว กลองแน่น ปลุกพลัง', bpm: 172, level: .72, send: [.35, .2], open: [2000, 2600, 3200, 1900, 4200],
    mix: { pad: [.34, .34, .36, .46, .42], sub: [.4, .5, .56, .34, .54], arp: [.14, .2, .24, .16, .26], bell: [.26, .18, .2, .32, .3], drum: [.4, .62, .7, .16, .7], air: [.1, .08, .05, .1, .1] },
    bar(v, n, t, B) {
      const c = at(WARP, n >> 1), S = B / 4; if (n % 2 === 0) { v.pad(c.pad, t, B * 3, .1, .02, .5); v.pad(c.pad, t + B * 3.5, B * 1.25, .08, .02, .2); v.pad(c.pad, t + B * 5.5, B * 2, .085, .02, .4); }
      v.reese(c.root - (c.root > 38 ? 12 : 0), t, B * 1.4, .36); v.reese(c.root - (c.root > 38 ? 12 : 0) + (n % 2 ? 7 : 0), t + B * 1.5, B * 2.3, .36);
      for (let i = 0; i < 16; i += 1) if (i % 3 !== 2) v.pluck(c.pad[(i * 2 + n) % 5] + (i % 6 < 3 ? 12 : 0), t + i * S, i % 4 ? .11 : .17); if (n % 16 >= 8) for (const [b, k, m, len] of WARPTUNE) if (b === n % 8) v.lead(m, t + k * B, len * B, .13);
      for (const i of n % 4 === 3 ? [0, 10, 13] : [0, 10]) { v.kick(t + i * S, .95); v.duck(t + i * S, .35); } for (const i of [4, 12]) v.snare(t + i * S, .62, .25); for (const i of n % 2 ? [7, 9, 15] : [7, 9]) v.snare(t + i * S, .13, .05); for (let i = 0; i < 16; i += 2) v.hat(t + i * S, i % 4 ? .24 : .13, i % 8 === 6 ? .07 : .02);
    } },
  { id: 'cafe', name: 'คาเฟ่บนดาว', about: 'โลไฟนุ่มๆ เปียโนไฟฟ้า ฟังสบาย', bpm: 78, level: .88, send: [.12, .3], open: [700, 800, 900, 700, 1200],
    mix: { pad: [.2, .2, .2, .3, .28], sub: [.5, .56, .6, .44, .56], arp: [.62, .6, .56, .66, .62], bell: [.16, .14, .14, .24, .22], drum: [.4, .5, .56, .26, .54], air: [.05, .05, .04, .06, .06] },
    bar(v, n, t, B) {
      const c = at(CAFE, n), swing = (k: number) => t + (Math.floor(k * 2) % 2 && k * 2 % 1 === 0 ? k + .12 : k) * B; if (n % 2 === 0) v.pad(c.keys, t, B * 8, .07, 1.5);
      c.keys.forEach((m, i) => { v.keys(m, t + i * .014, B * 1.7, .2); v.keys(m, swing(2.5) + i * .012, B * 1.2, .13); }); if (n % 2) v.keys(c.keys[3] + 12, swing(3.5), B * .5, .1);
      v.sub(c.root, t, B * 1.6, .5, .02); v.sub(c.root + (n % 2 ? 7 : 0), swing(2.5), B * 1.3, .42, .02); if (n % 16 >= 4) for (const [b, k, m, len] of CAFETUNE) if (b === n % 8) v.keys(m + 12, swing(k), len * B, .15);
      if (n % 4 === 3) v.bell(at([84, 88, 91, 86], n >> 2), t + 3 * B, 1, .22);
      v.kick(t, .7, 46); v.kick(swing(2.5), .55, 46); if (n % 2) v.kick(swing(1.5), .35, 46); for (const k of [1, 3]) v.rim(t + k * B, .5); for (let i = 0; i < 8; i++) v.hat(swing(i / 2), i % 2 ? .1 : .055, .03); v.dust(n, t, B * 4);
    } },
];
export const tuneOf = (id: string | null) => TUNES.find((x) => x.id === id) || TUNES[0];

/** Noise and the echo of a hall. Slow to work out, so the page does it once while it is still loading. */
let made: { noise: AudioBuffer; ir: AudioBuffer } | null = null;
export function tapes(rate = 48000) {
  if (made?.noise.sampleRate === rate) return made;
  const noise = new AudioBuffer({ length: rate * 2, sampleRate: rate }), d = noise.getChannelData(0); let s = 1234567; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823) - 1; }
  const L = Math.floor(rate * 3.6), ir = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: rate }); for (let c = 0; c < 2; c++) { const e = ir.getChannelData(c); let y = 0, q = 991 + c * 7919; for (let i = 0; i < L; i++) { q = (q * 16807) % 2147483647; const t = i / L, k = .55 * (1 - t) ** 2 + .04; y += ((q / 1073741823) - 1 - y) * k; e[i] = y * (1 - t) ** 3.2 * Math.min(1, i / 500); } }
  return (made = { noise, ir });
}
/** The instruments and the room they stand in. One per tune, so two can overlap while one fades into the other. */
function studio(ctx: BaseAudioContext, tune: Tune) {
  const BEAT = 60 / tune.bpm, out = ctx.createGain(), glue = ctx.createDynamicsCompressor(), limit = ctx.createDynamicsCompressor(); out.gain.value = .9; glue.threshold.value = -20; glue.ratio.value = 2.5; glue.attack.value = .02; glue.release.value = .25; limit.threshold.value = -4; limit.ratio.value = 20; limit.attack.value = .002; limit.release.value = .12; const trim = ctx.createGain(); trim.gain.value = tune.level; out.connect(glue).connect(limit).connect(trim); // every tune ends up equally loud
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const { noise, ir } = tapes(ctx.sampleRate);
  // a large hall: decaying noise, darker as it fades
  const hall = ctx.createConvolver(); hall.buffer = ir; hall.connect(gain(.85, out)); const wet = gain(1, hall);
  // echoes that bounce left and right
  const dl = ctx.createDelay(1), dr = ctx.createDelay(1), pl = ctx.createStereoPanner(), pr = ctx.createStereoPanner(), fb = ctx.createBiquadFilter(), echo = gain(1, dl); dl.delayTime.value = dr.delayTime.value = Math.min(.9, BEAT * (tune.bpm > 150 ? 1.5 : .75)); pl.pan.value = -.75; pr.pan.value = .75; fb.type = 'lowpass'; fb.frequency.value = 3200; dl.connect(pl).connect(gain(.55, out)); dr.connect(pr).connect(gain(.45, out)); dl.connect(dr); dr.connect(fb).connect(gain(.42, dl)); dr.connect(gain(.25, wet));
  const bus = {} as Record<Part, GainNode>; for (const p of Object.keys(tune.mix) as Part[]) bus[p] = gain(tune.mix[p][0], out);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tune.open[0]; lp.Q.value = .8; lp.connect(bus.pad); lp.connect(gain(.35, wet)); const press = gain(1, lp); let pump = 0; bus.arp.connect(gain(tune.send[0], echo)); bus.arp.connect(gain(tune.send[1], wet)); bus.bell.connect(gain(.5, echo)); bus.bell.connect(gain(.8, wet));
  // wind
  const air = ctx.createBufferSource(), af = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(); air.buffer = noise; air.loop = true; af.type = 'bandpass'; af.frequency.value = 520; af.Q.value = .7; lfo.frequency.value = .07; lg.gain.value = 260; lfo.connect(lg).connect(af.frequency); air.connect(af).connect(bus.air); air.start(); lfo.start();
  const env = (g: AudioParam, t: number, a: number, peak: number, d: number) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); g.setTargetAtTime(0, t + a, d); };
  const osc = (type: OscillatorType, f: number, t: number, end: number, to: AudioNode, cents = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o; };
  const pan = (x: number, to: AudioNode) => { const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(to); return p; }, low = (f: number, q: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  function pluck(m: number, t: number, v: number, len = .09) { const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(hz(m) * 7, t); f.frequency.exponentialRampToValueAtTime(hz(m) * 1.4, t + .16 + len * .4); env(g.gain, t, .004, v, len); const end = t + .3 + len * 4; osc('sawtooth', hz(m), t, end, f, -5); osc('square', hz(m), t, end, f, 6); f.connect(g).connect(pan(Math.sin(m * 1.3) * .5, bus.arp)); }
  function bell(m: number, t: number, len: number, v: number, to: AudioNode = bus.bell) { const g = ctx.createGain(), mod = ctx.createOscillator(), mg = ctx.createGain(), end = t + len + 2.4; env(g.gain, t, .008, v, .25 + len * .35); mod.frequency.value = hz(m) * 3.5; mg.gain.setValueAtTime(hz(m) * 2.2, t); mg.gain.setTargetAtTime(hz(m) * .12, t, .18); const c = osc('sine', hz(m), t, end, g); mod.connect(mg).connect(c.frequency); mod.start(t); mod.stop(end); osc('sine', hz(m) * 2, t, end, gain(.18, g), 4); g.connect(to); }
  /** A held chord of soft saws. */
  function pad(notes: number[], t: number, len: number, v: number, rise: number, fall = 1.5) { const hold = Math.max(t + rise, t + len - Math.min(.4, len * .1)); notes.forEach((m, i) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + rise); g.gain.setValueAtTime(v, hold); g.gain.linearRampToValueAtTime(0, hold + .4 + fall); const end = hold + .5 + fall; g.connect(pan((i / Math.max(1, notes.length - 1) - .5) * 1.2, press)); for (const d of [-9, 7]) osc('sawtooth', hz(m), t, end, g, d + i); osc('triangle', hz(m - 12), t, end, gain(.6, g)); }); }
  function sub(m: number, t: number, len: number, v: number, rise = .05) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + rise); g.gain.setValueAtTime(v, Math.max(t + rise, t + len - .15)); g.gain.linearRampToValueAtTime(0, Math.max(t + rise, t + len - .15) + .15); g.connect(bus.sub); osc('sine', hz(m), t, t + len + rise, g); osc('triangle', hz(m + 12), t, t + len + rise, gain(.3, g)); }
  /** A growling saw bass that opens and shuts. */
  function bass(m: number, t: number, len: number, v: number, open: number) { const g = ctx.createGain(), f = low(open, 5, g); f.frequency.setValueAtTime(open * 2.4, t); f.frequency.exponentialRampToValueAtTime(open * .6, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.setValueAtTime(v, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len); g.connect(bus.sub); osc('sawtooth', hz(m), t, t + len + .02, f, -4); osc('square', hz(m), t, t + len + .02, gain(.6, f), 5); osc('sine', hz(m), t, t + len + .02, g); }
  /** Two saws a little out of tune beating against each other. */
  function reese(m: number, t: number, len: number, v: number) { const g = ctx.createGain(), f = low(300, 3, g); f.frequency.setValueAtTime(240, t); f.frequency.linearRampToValueAtTime(760, t + len * .5); f.frequency.linearRampToValueAtTime(260, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setValueAtTime(v, t + len - .05); g.gain.linearRampToValueAtTime(0, t + len); g.connect(bus.sub); for (const d of [-16, 15]) osc('sawtooth', hz(m), t, t + len + .02, gain(.7, f), d); osc('sine', hz(m), t, t + len + .02, g); }
  function lead(m: number, t: number, len: number, v: number) { const g = ctx.createGain(), f = low(2600, 1.5, g), vib = ctx.createOscillator(), deep = ctx.createGain(), end = t + len + .5; f.frequency.setValueAtTime(1200, t); f.frequency.linearRampToValueAtTime(3400, t + .09); f.frequency.setTargetAtTime(1900, t + .1, .3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.setTargetAtTime(v * .7, t + .05, .3); g.gain.setTargetAtTime(0, t + len * .92, .09); g.connect(bus.bell); vib.frequency.value = 5.4; deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(9, t + Math.min(.6, len)); vib.connect(deep); vib.start(t); vib.stop(end); for (const [type, d, k] of [['sawtooth', -8, 1], ['sawtooth', 8, 1], ['square', 0, .35]] as const) deep.connect(osc(type, hz(m), t, end, gain(k, f), d).detune); }
  /** Electric piano: a sine that starts bright and settles. */
  function keys(m: number, t: number, len: number, v: number) { const g = ctx.createGain(), end = t + len + 1.2, c = osc('sine', hz(m), t, end, g), mod = ctx.createOscillator(), mg = ctx.createGain(), tine = ctx.createGain(); env(g.gain, t, .006, v, .3 + len * .45); g.gain.setTargetAtTime(0, t + len, .14); mod.frequency.value = hz(m); mg.gain.setValueAtTime(hz(m) * 1.5 * Math.min(1, v * 5), t); mg.gain.setTargetAtTime(hz(m) * .22, t, .22); mod.connect(mg).connect(c.frequency); mod.start(t); mod.stop(end); env(tine.gain, t, .002, v * .14, .05); osc('sine', hz(m) * 7, t, t + .5, tine); osc('sine', hz(m), t, end, gain(.3, g), 7); const p = pan((m % 7 - 3) * .1, bus.arp); g.connect(p); tine.connect(p); }
  /** One long note sliding into another, like something very large going by. */
  function glide(a: number, b: number, t: number, len: number, v: number) { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .4); g.gain.linearRampToValueAtTime(0, t + len); g.connect(bus.bell); for (const d of [-6, 6]) { const o = osc('triangle', hz(a), t, t + len, g, d); o.frequency.setValueAtTime(hz(a), t + len * .3); o.frequency.exponentialRampToValueAtTime(hz(b), t + len * .62); } }
  const kick = (t: number, v: number, low = 44, len = .1) => { const g = ctx.createGain(), o = osc('sine', 120, t, t + .4 + len * 4, g); o.frequency.setValueAtTime(low * 3.1, t); o.frequency.exponentialRampToValueAtTime(low, t + .09); env(g.gain, t, .002, v, len); g.connect(bus.drum); if (len > .5) g.connect(gain(.4, wet)); };
  const tom = (t: number, m: number, v: number) => { const g = ctx.createGain(), o = osc('sine', hz(m), t, t + .5, g); o.frequency.setValueAtTime(hz(m) * 1.6, t); o.frequency.exponentialRampToValueAtTime(hz(m), t + .08); env(g.gain, t, .002, v, .1); g.connect(bus.drum); g.connect(gain(.12, wet)); };
  const puff = (t: number, type: BiquadFilterType, f: number, q: number, v: number, d: number, to: AudioNode, hall = 0) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g.gain, t, .001, v, d); s.connect(b).connect(g).connect(to); if (hall) g.connect(gain(hall, wet)); s.start(t, (t * 7.7) % 1.5, .1 + d * 7); };
  const hat = (t: number, v: number, d = .022) => puff(t, 'highpass', 8200, .8, v, d, bus.drum), clap = (t: number, v: number) => puff(t, 'bandpass', 1700, .8, v, .075, bus.drum, .5 * pump), rim = (t: number, v: number) => { puff(t, 'bandpass', 2300, 3, v, .025, bus.drum, .1 * pump); puff(t, 'highpass', 5200, .7, v * .2, .05, bus.drum); };
  const snare = (t: number, v: number, room: number) => { const g = ctx.createGain(), o = osc('triangle', 190, t, t + .25, g); o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(180, t + .04); env(g.gain, t, .001, v * .7, .045); g.connect(bus.drum); puff(t, 'highpass', 1500, .5, v * .75, .07, bus.drum, room * .45 * pump); };
  /** The crackle of an old record. */
  const dust = (n: number, t: number, len: number) => { for (let i = 0; i < 9; i++) puff(t + luck(n * 31 + i) * len, 'bandpass', 2500 + 4500 * luck(n + i * 13), 4, .12 + .3 * luck(n * 7 + i) ** 3, .003, bus.air); };
  /** The chords make room for the kick. */
  const duck = (t: number, k: number) => { press.gain.setTargetAtTime(1 - k * pump, t, .008); press.gain.setTargetAtTime(1, t + .06, .11); };
  function mix(where: number, speed = 0, slide = .5) { const s = Math.min(4, Math.max(0, where || 0)), i = Math.min(3, Math.floor(s)), k = s - i, at = (l: number[]) => l[i] + (l[i + 1] - l[i]) * k, t = ctx.currentTime; for (const p of Object.keys(tune.mix) as Part[]) bus[p].gain.setTargetAtTime(at(tune.mix[p]) + (p === 'air' ? Math.min(.5, Math.abs(speed) * .5) : 0), t, slide); lp.frequency.setTargetAtTime(at(tune.open) + Math.min(1500, Math.abs(speed) * 1400), t, slide); pump = at(tune.mix.drum); }
  const fx = {
    hover: (t: number) => bell(93, t, .02, .05), tap: (t: number) => { bell(84, t, .05, .16); bell(91, t + .07, .1, .14); },
    theme: (t: number) => [77, 81, 84, 88, 93].forEach((m, i) => bell(m, t + i * .05, .3, .12)),
    trick: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3800, t + .45); f.frequency.exponentialRampToValueAtTime(400, t + 1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + .4); g.gain.linearRampToValueAtTime(0, t + 1.05); s.connect(f).connect(g).connect(out); g.connect(gain(.5, wet)); s.start(t); s.stop(t + 1.1); [81, 86, 89, 93].forEach((m, i) => bell(m, t + .25 + i * .07, .3, .13)); },
    whoosh: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(240, t); f.frequency.exponentialRampToValueAtTime(1500, t + .5); f.frequency.exponentialRampToValueAtTime(260, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .45); g.gain.linearRampToValueAtTime(0, t + 1.35); s.connect(f).connect(g).connect(out); g.connect(gain(.6, wet)); s.start(t); s.stop(t + 1.4); },
    launch: (t: number) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(90, t); f.frequency.exponentialRampToValueAtTime(1500, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.75, t + .25); g.gain.setTargetAtTime(0, t + 1.3, .5); s.connect(f).connect(g).connect(out); g.connect(gain(.35, wet)); s.start(t); s.stop(t + 4); const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(58, t); o.frequency.exponentialRampToValueAtTime(700, t + 1.6); env(og.gain, t, 1.2, .06, .3); o.connect(og).connect(wet); o.start(t); o.stop(t + 3.5); },
  };
  return { output: trim as AudioNode, mix, fx, pad, sub, pluck, bell, bass, reese, lead, keys, glide, kick, tom, hat, clap, rim, snare, dust, duck, quit() { for (const x of [air, lfo]) try { x.stop(); } catch { /* already stopped */ } trim.disconnect(); } };
}
export function makeBand(ctx: BaseAudioContext, tune: Tune = TUNES[0]) { const v = studio(ctx, tune), beat = 60 / tune.bpm; return { ...v, bar: (n: number, t: number) => tune.bar(v, n, t, beat), BAR: beat * 4 }; }
export type Fx = keyof Studio['fx'];

/** Plays the band and keeps it one bar ahead. Nothing is created until the visitor first asks for sound. */
export function makeSound(volume: number, tune: Tune = TUNES[0]) {
  let ctx: AudioContext | null = null, band: ReturnType<typeof makeBand> | null = null, master: GainNode, ear: AnalyserNode, timer = 0, n = 0, next = 0, on = false, vol = volume, gone = 0, door: GainNode, place = [0, 0]; const bins = new Uint8Array(64);
  const feed = () => { if (!ctx || !band) return; while (next < ctx.currentTime + band.BAR * .75) { band.bar(n++, next); next += band.BAR; } }, level = () => vol ** 1.6;
  /** Each tune comes in through its own door, so the old one can fade out while the new one starts. */
  const seat = () => { band = makeBand(ctx!, tune); door = ctx!.createGain(); band.output.connect(door).connect(master); band.mix(place[0], place[1], .01); n = 0; next = ctx!.currentTime + .1; };
  return {
    get on() { return on; },
    async play() {
      on = true; clearTimeout(gone); if (!ctx) { ctx = new AudioContext({ latencyHint: 'playback', sampleRate: 48000 }); master = ctx.createGain(); ear = ctx.createAnalyser(); ear.fftSize = 128; ear.smoothingTimeConstant = .75; ear.minDecibels = -78; ear.maxDecibels = -16; master.gain.value = 0; master.connect(ear).connect(ctx.destination); seat(); }
      await ctx.resume(); if (!on || !ctx) return; feed(); clearInterval(timer); timer = window.setInterval(feed, 250); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(level(), ctx.currentTime, .4);
    },
    /** Fades out, then stops the clock, so the music goes on from the same place later. */
    pause() { on = false; clearInterval(timer); if (!ctx) return; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, .07); clearTimeout(gone); gone = window.setTimeout(() => { if (!on) void ctx?.suspend(); }, 420); },
    /** Another tune, from its first bar. */
    tune(to: Tune) { if (to === tune) return; tune = to; if (!ctx || !band) return; const old = band, d = door; d.gain.setTargetAtTime(0, ctx.currentTime, .16); setTimeout(() => { old.quit(); d.disconnect(); }, 1100); seat(); if (on) feed(); },
    volume(v: number) { vol = v; if (ctx && on) master.gain.setTargetAtTime(level(), ctx.currentTime, .05); },
    scene(s: number, speed: number) { place = [s, speed]; if (on) band?.mix(s, speed); }, fx(k: Fx) { if (on && ctx && band) band.fx[k](ctx.currentTime + .01); },
    bars(count: number): number[] { if (!on || !ctx) return Array(count).fill(0); ear.getByteFrequencyData(bins); return Array.from({ length: count }, (_, i) => bins[1 + Math.floor(i * 3.2)] / 255); },
    get state() { return ctx?.state || 'none'; },
    dispose() { on = false; clearInterval(timer); clearTimeout(gone); if (!ctx) return; const c = ctx; master.gain.setTargetAtTime(0, c.currentTime, .18); ctx = null; setTimeout(() => void c.close(), 900); },
  };
}
