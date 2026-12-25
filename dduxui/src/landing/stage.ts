/* Camera path, time of day, input and the picture pipeline. The page tells it where the reader is (0 to 4); everything else follows from that number. */
import { BufferAttribute, BufferGeometry, Color, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Sphere, Texture, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three';
import { col, world } from './toon';
import { POSES, makePilot } from './pilot';
import { makeClouds, makeSky, makeWind, sky } from './sky';
import { DECKS, type Form, GLASS, type Shot, makeCity, makeCrew, makeDeck, makeGallery, makeLaunch, makeScreen, town } from './places';

/* ---------- time of day ---------- */
type Hour = Record<'top' | 'mid' | 'low' | 'hor' | 'ca' | 'cb' | 'cc' | 'fog' | 'lit' | 'shade' | 'rim', string> & { stars: number; density: number; planet: number; sun: [number, number, number] };
const HOURS: Hour[] = [
  { top: '#1c1a63', mid: '#7a4bb0', low: '#ff8a72', hor: '#ffd89a', ca: '#ffe9d2', cb: '#ff9f8c', cc: '#8a5bb5', fog: '#ff9d80', lit: '#fff4e8', shade: '#9a86dc', rim: '#ffab7a', stars: .55, density: .0034, planet: 1, sun: [-.62, .42, .66] },
  { top: '#120f45', mid: '#4b2f92', low: '#c8588f', hor: '#ff9f86', ca: '#ffb9b0', cb: '#b0639f', cc: '#4e3585', fog: '#9d4f96', lit: '#fff0f2', shade: '#8274d2', rim: '#ff8fb0', stars: .8, density: .0046, planet: .75, sun: [-.5, .5, .7] },
  { top: '#080820', mid: '#17154a', low: '#3a3590', hor: '#6f7fd8', ca: '#8f9cf0', cb: '#4a4aa0', cc: '#1d1b52', fog: '#3b3a8a', lit: '#e9ecff', shade: '#6a62c0', rim: '#8fb8ff', stars: 1, density: .0056, planet: .35, sun: [-.4, .6, .68] },
  { top: '#05051a', mid: '#15104a', low: '#3d2a86', hor: '#8a5bc0', ca: '#8f7fe0', cb: '#4a3a9a', cc: '#1f1858', fog: '#2f2470', lit: '#f2f0ff', shade: '#7a70d0', rim: '#9fd4ff', stars: 1.5, density: .003, planet: 1, sun: [-.5, .55, .7] },
  { top: '#2f6fd6', mid: '#77b7f2', low: '#ffd9c0', hor: '#fff3d6', ca: '#ffffff', cb: '#ffd9c9', cc: '#a9b4ec', fog: '#ffe2cc', lit: '#fff6ec', shade: '#a9a3e6', rim: '#b98a63', stars: 0, density: .003, planet: .5, sun: [-.66, .5, .56] },
];
const PAL = HOURS.map((h) => ({ c: [h.top, h.mid, h.low, h.hor, h.ca, h.cb, h.cc, h.fog, h.lit, h.shade, h.rim].map(col), n: [h.stars, h.density, h.planet], sun: new Vector3(...h.sun).normalize() }));
const TARGETS = [sky.uTop, sky.uMid, sky.uLow, sky.uHor, sky.uCloudA, sky.uCloudB, sky.uCloudC, world.uFog, world.uLit, world.uShade, world.uRim];

/* ---------- camera path ---------- */
/* stop, pilot xyz, yaw, camera offset xyz, look offset xyz, field of view. Whole numbers are where the flight rests; the rows between are the way there. */
const WIDE = [
  [0, 0, 0, 0, .42, -1.2, 3.1, 15.5, -4.4, 2.75, 0, 34], [.5, 0, 1.6, -52, -1.1, 1.4, 4.8, 15, -.4, 3.4, -14, 54], [1, 10, -2.7, -128, .22, -9, 9.4, 31, -10.6, 8.6, -6, 48],
  [1.5, 2, 9, -196, -1.15, 2.4, 5.4, 17, -.6, 2.6, -14, 56], [2, 0, 6, -262, .3, 3.6, 4.6, 18, 5.4, 3.7, 0, 44], [2.5, 0, 33, -362, -1.05, 4, 1.6, 18, -.6, 6.4, -14, 54],
  [3, 0, 58, -455, .28, .8, 3.4, 19.5, 4.6, 2.9, 0, 42], [3.5, 0, 34, -536, -1, 3, 7, 19, -1, -1, -14, 54], [4, 0, 1, -610, .45, -2, 5, 25, -2.6, 5.6, 0, 44],
];
const TALL = [
  [0, 0, 0, 0, .3, -.6, 3, 21, .45, .8, 0, 38], [.5, 0, 1.6, -52, -1.1, 1, 4.8, 20, 0, 1, -14, 60], [1, 10, -2.7, -128, .15, 0, 8, 36, 0, 1.4, 0, 52],
  [1.5, 2, 9, -196, -1.15, 2, 5.4, 22, 0, .6, -14, 60], [2, 0, 6, -262, .2, 1, 4.6, 24, .4, -1.6, 0, 48], [2.5, 0, 33, -362, -1.05, 3, 1.6, 24, 0, 3.4, -14, 58],
  [3, 0, 58, -455, .1, 0, 2.6, 27, 0, -.4, 0, 44], [3.5, 0, 34, -536, -1, 2, 7, 24, 0, -2, -14, 58], [4, 0, 1, -610, .3, 2, 5, 38, 3.6, 1.2, 0, 44],
];
/* The show: the same columns measured from the show deck, then the screen: xyz, yaw, pitch */
/* flying along the river of templates: the same columns as a stop, without its number. Third number from the end of each line: higher looks further up. */
const ROAM = [10, -.8, -126, -1.15, 0, 8.4, 31, 0, 8.7, -6, 46], ROAMTALL = [10, -2.4, -128, -1.15, 0, 13, 37, 0, 13.6, -6, 52];
const HALL = [0, 1, -128], SHOW = [
  [0, -2.2, -3, 3.5, .55, .7, 6.8, 23.5, -.8, 5.9, -3.5, 42, 4.9, 4.4, -1, -.28, .03], [.5, -3.4, -.4, 10, -.7, 2.4, 5, 19, 1, 5, -12, 48, 6.6, 5.6, -4, .1, -.04], [1, -1.8, -3, 4, .75, 6.8, 7.4, 22.5, -.4, 6, -4, 42, 6, 4.4, -1.4, .22, .02],
  [1.5, 1, .4, 11, -.7, -3, 6, 18, -4, 4.6, -11, 48, 6, 5.4, -3, 0, .03], [2, -.6, -3, 4, .5, -3.4, 6.8, 20, -2.6, 6, -4, 43, 5.2, 4.6, .5, -.26, .02], [2.5, -2, .5, 10, -.7, 2, 5, 18, 0, 5, -10, 48, 6, 5.4, -3, .1, 0], [3, -2, -3, 4, .5, 1, 6.9, 22, -1, 6, -4, 42, 5, 4.5, -.6, -.2, .02],
], SHOWTALL = [
  [0, -2.4, -3, 6, .4, 2.4, 9, 34, 2.4, 2.4, -6, 48, 0, 5.2, 0, -.16, .02], [1, 3, -3, 5, -.3, -3, 9, 35, -3, 2.4, -5, 48, 0, 5.2, 0, .16, .02], [2, -3.4, -3, 5, .4, 3.4, 9, 35, 3.4, 2, -5, 48, 0, 4.6, 0, -.14, .02], [3, 0, -3, 6, .3, 0, 9, 33, 0, 2.2, -6, 48, 0, 5.2, 0, -.1, .02],
];
const ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
/** The flight slows down to rest at every stop and hurries between them. */
const rest = (x: number) => { const i = Math.floor(x), f = x - i; return i + f + (ease(f) - f) * .74; };
function along(keys: number[][], s: number, out: number[]) {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (s - a[0]) / h)), p = keys[Math.max(0, i - 1)], q = keys[Math.min(keys.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < a.length; k++) { const d = (b[k] - a[k]) / h, l = i ? (a[k] - p[k]) / (a[0] - p[0]) : d, r = i < keys.length - 2 ? (q[k] - b[k]) / (q[0] - b[0]) : d, slope = (x: number, y: number) => (x * y <= 0 ? 0 : (2 * x * y) / (x + y)); /* no overshoot */ out[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * slope(l, d) + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * slope(d, r); }
}
const poseAt = (w: number, show: boolean) => { const i = Math.round(w); return Math.abs(w - i) > .16 ? POSES.chase : show ? (i === 3 ? POSES.salute : POSES.point) : [POSES.ride, POSES.point, POSES.point, POSES.float, POSES.salute][Math.max(0, i)]; };

/* ---------- picture ---------- */
const FULL = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
class Pass { mat: ShaderMaterial; constructor(frag: string, u: Record<string, { value: unknown }>) { this.mat = new ShaderMaterial({ vertexShader: FULL, fragmentShader: `varying vec2 vU; ${frag}`, uniforms: u, depthTest: false, depthWrite: false }); } }

export interface Look { bg: string; surface: string; fg: string; accent: string; dark: boolean }
/** For a picture, `index` is the one that hangs in the air; `stage.shotOf` tells which template it shows. */
export interface Hit { kind: 'pilot' | 'shot' | 'crew'; index: number }
export interface StageOptions { canvas: HTMLCanvasElement; glass: HTMLElement; onForm(f: Form): void; shots: Shot[]; way: number[]; hues: number[]; moving: boolean; onHover(h: Hit | null, x: number, y: number): void; onFrame?(speed: number, s: number): void }

export async function makeStage(o: StageOptions) {
  const r = new WebGLRenderer({ canvas: o.canvas, antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0x000000, 1);
  const scene = new Scene(), above = new Scene(), cam = new PerspectiveCamera(40, 1, .3, 1600), heaven = makeSky(), clouds = makeClouds(), wind = makeWind(), pilot = makePilot(), gallery = makeGallery(o.shots, o.way), city = makeCity(), crew = makeCrew(o.hues), launch = makeLaunch(), decks = DECKS.map((p, i) => { const d = makeDeck(['#8fd6ff', '#ff9a4d', '#c9a2ff'][i], i ? .92 : 1); d.position.set(...p); return d; }), hall = new Group(), stand = makeDeck('#8fd6ff', 1.35), screen = makeScreen();
  above.add(heaven.group); scene.add(clouds.group, wind.mesh, pilot.root, gallery.mesh, city, crew.group, launch.group, ...decks, hall); hall.position.set(HALL[0], HALL[1], HALL[2]); stand.position.set(4.6, -4.2, 2); hall.add(stand, screen.group); hall.visible = false; launch.group.position.set(10.5, 0, -624);
  /* targets: scene, then glow at a quarter and an eighth */
  const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter }), small = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false }), [a1, b1, a2, b2] = [small(), small(), small(), small()];
  const tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const quad = new Mesh(tri), flat = new Scene(), ortho = new OrthographicCamera(); quad.frustumCulled = false; flat.add(quad);
  const bright = new Pass('uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); vec3 s = min(texture2D(t, vU + o * px).rgb, vec3(3.)); c += s * smoothstep(1.06, 1.5, max(s.r, max(s.g, s.b))); } gl_FragColor = vec4(c * .25, 1.); }', { t: { value: null }, px: { value: new Vector2() } });
  const blur = new Pass('uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, vU).rgb * .227; c += (texture2D(t, vU + d * 1.385).rgb + texture2D(t, vU - d * 1.385).rgb) * .316; c += (texture2D(t, vU + d * 3.23).rgb + texture2D(t, vU - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new Vector2() } });
  const fin = new Pass(`uniform sampler2D t, g1, g2; uniform float uWarp, uWhite, uGlow, uA; void main() { vec2 q = vU - .5; vec3 c; float a = texture2D(t, vU).a;
    if (uWarp > .002) { c = vec3(0.); for (int i = 0; i < 8; i++) { float k = 1. - uWarp * .16 * float(i) / 8. * dot(q, q) * 4.; c += vec3(texture2D(t, .5 + q * k * (1. - uWarp * .012)).r, texture2D(t, .5 + q * k).g, texture2D(t, .5 + q * k * (1. + uWarp * .012)).b); } c /= 8.; } else c = texture2D(t, vU).rgb;
    c += (texture2D(g1, vU).rgb * .55 + texture2D(g2, vU).rgb * .75) * uGlow; c *= 1. - .3 * smoothstep(.35, .95, length(q * vec2(1.1, 1.))); c = mix(c, vec3(1., .97, .92), uWhite); a = clamp(mix(a, 1., uWhite), 0., 1.); gl_FragColor = vec4(c, a); }`, { t: { value: rt.texture }, g1: { value: a1.texture }, g2: { value: a2.texture }, uWarp: { value: 0 }, uWhite: { value: 0 }, uGlow: { value: 1 }, uA: { value: 1 } });
  const draw = (p: Pass, to: WebGLRenderTarget | null) => { quad.material = p.mat; r.setRenderTarget(to); r.render(flat, ortho); };
  let w = 1, h = 1, q = 1, tall = false;
  function size() { const b = o.canvas.getBoundingClientRect(); w = Math.max(1, b.width); h = Math.max(1, b.height); const was = tall; tall = w / h < .95; if (was !== tall) gallery.lay(tall); const max = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(3.4e6 / (w * h))), d = max * q; r.setPixelRatio(d); r.setSize(w, h, false); const W = Math.round(w * d), H = Math.round(h * d); rt.setSize(W, H); for (const [t, k] of [[a1, 4], [b1, 4], [a2, 8], [b2, 8]] as const) t.setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k))); (bright.mat.uniforms.px.value as Vector2).set(1 / W, 1 / H); cam.aspect = w / h; world.uAspect.value = w / h; world.uInk.value = Math.min(1.5, Math.max(1, 900 / h)); }

  /* ---------- theme of the city ---------- */
  const tint = { on: 0, sky: PAL[2].c.map((c) => c.clone()), lamp: [2.4, .0056, .35].slice(), want: null as null | { c: Color[]; wall: Color; wall2: Color; glass: Color; neon: Color; night: number } };
  function wear(l: Look, now = false) {
    const bg = col(l.bg), ac = col(l.accent), fg = col(l.fg), sf = col(l.surface), white = col('#ffffff'), ink = col('#0a0920'), m = (a: Color, b: Color, k: number) => a.clone().lerp(b, k), hsl = { h: 0, s: 0, l: 0 }; ac.getHSL(hsl); if (hsl.l < .3) ac.setHSL(hsl.h, hsl.s, .42);
    const warm = ac.r > ac.b, night = warm ? m(bg, col('#1b1252'), .62) : bg; // orange over black turns to mud, over violet it glows
    tint.want = l.dark ? { c: [m(night, ink, .35), m(m(night, ac, warm ? .1 : .16), ink, .1), m(warm ? col('#5a2f86') : bg, ac, .42), m(ac, white, .28), m(ac, white, .45), m(warm ? col('#5a2f86') : bg, ac, .42), m(night, ac, .13), m(m(warm ? col('#43277a') : bg, ac, .3), ink, .1), m(white, ac, .12), m(m(ink, ac, .35), white, .28), m(ac, white, .25)], wall: m(sf, m(ac, white, .2), .16), wall2: m(bg, ink, .3), glass: fg, neon: ac, night: 1 }
      : { c: [m(col('#3a80e4'), ac, .16), m(col('#8dbff8'), ac, .14), m(ac, white, .56), m(bg, white, .55), white.clone(), m(white, ac, .24), m(col('#a4b2ee'), ac, .2), m(m(ac, white, .66), bg, .45), white.clone(), m(m(ac, white, .55), col('#9a94dc'), .6), m(ac, col('#8a6a5a'), .45)], wall: m(sf, white, .4), wall2: m(m(sf, ac, .22), col('#8f8fd0'), .32), glass: m(fg, ac, .45), neon: ac, night: 0 };
    if (now) blend(1);
  }
  function blend(k: number) { const t = tint.want; if (!t) return; t.c.forEach((c, i) => tint.sky[i].lerp(c, k)); town.uWall.value.lerp(t.wall, k); town.uWall2.value.lerp(t.wall2, k); town.uGlass.value.lerp(t.glass, k); town.uNeon.value.lerp(t.neon, k); town.uNight.value += (t.night - town.uNight.value) * k; }

  /* ---------- frame ---------- */
  const st = { goal: 0, s: 0, show: false, count: 4, pick: -1, moving: o.moving, warp: 0, white: 0, lift: 0, liftV: 0, fired: false, time: 0, speed: 0, dive: 0, bank: 0, gust: 0, side: 0, sideV: 0, thrust: 0, aim: null as number | null, held: false, roam: false, open: 0 }, K: number[] = new Array(16).fill(0), eye = new Vector3(), aim = new Vector3(), px = new Vector2(), pxs = new Vector2(), tmp = new Color(), v3 = new Vector3(), m4 = new Matrix4(), hits = new Raycaster(), mouse = new Vector2(9, 9), ball = new Sphere(); let moved = false, over: Hit | null = null, mx = 0, my = 0;
  /* the screen of the show: which shape it has, the turn that hides the change, and the slide from one template to the next */
  const scr = { form: 'wide' as Form, want: 'wide' as Form, turn: 1, slide: 1, dir: 1, open: 0, live: false, w: 1280, h: 800, mid: null as null | (() => void), done: null as null | (() => void) }, into = { at: new Vector3(), from: new Vector3(), fov: 40, run: false };
  const near = (x: number, a: number, b: number, f: number) => Math.min(1, Math.max(0, (x - a) / f)) * Math.min(1, Math.max(0, (b - x) / f)), damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
  function paintSky(s: number, k: number) { const i = Math.min(3, Math.floor(s)), t = s - i, e = t * t * (3 - 2 * t), A = PAL[i], B = PAL[i + 1]; TARGETS.forEach((u, j) => { tmp.copy(A.c[j]).lerp(B.c[j], e).lerp(tint.sky[j], k); u.value.copy(tmp); }); const N = A.n.map((v, j) => v + (B.n[j] - v) * e), day = k * (1 - town.uNight.value); sky.uStars.value = N[0] * (1 - day); world.uDensity.value = N[1] + (.0052 - N[1]) * k; sky.uPlanet.value = N[2] * (1 - day * .8); world.uSun.value.copy(A.sun).lerp(B.sun, e).normalize(); }
  function placeScreen(dt: number, still: boolean) {
    const g = screen.group, t = st.time; if (scr.want !== scr.form && scr.turn >= 1) scr.turn = 0;
    if (scr.turn < 1) { const b = scr.turn; scr.turn = still ? 1 : Math.min(1, b + dt / 1.05); if (b < .5 && scr.turn >= .5) { scr.form = scr.want; screen.body.wide.visible = scr.form === 'wide'; screen.body.phone.visible = !screen.body.wide.visible; o.onForm(scr.form); } }
    if (scr.slide < 1) { const b = scr.slide; scr.slide = still ? 1 : Math.min(1, b + dt / 1.5); if (b < .34 && scr.slide >= .34) { scr.mid?.(); scr.mid = null; } if (scr.slide >= 1) { scr.done?.(); scr.done = null; } }
    const out = scr.slide < .34 ? (scr.slide / .34) ** 2 : 0, back = scr.slide >= .34 && scr.slide < 1 ? (1 - (scr.slide - .34) / .66) ** 3 : 0, e = ease(scr.turn);
    g.position.set(K[11] - out * scr.dir * 34 + back * scr.dir * 30, K[12] + (still ? 0 : Math.sin(t * .8) * .16) + back * 5, K[13] + out * 14 - back * 46); g.rotation.set(K[15] - pxs.y * .05 + (still ? 0 : Math.sin(t * .6) * .012), K[14] + pxs.x * .09 + e * Math.PI * 2 - out * scr.dir * .9 - back * scr.dir * 1.1, back * scr.dir * .16);
    const ready = scr.live && scr.slide >= 1 && scr.turn >= 1; scr.open = still ? (ready ? 1 : 0) : ready ? Math.min(1, scr.open + dt / .7) : 0; screen.u.uOpen.value = scr.open;
  }
  /** Lays the live page exactly where the glass is drawn: the four corners of the glass decide the matrix. */
  const pt = [0, 0, 0, 0, 0, 0, 0, 0]; let seen = false;
  function glue() {
    const g = screen.group, [gw, gh] = GLASS[scr.form], W = scr.w, H = scr.h, facing = v3.setFromMatrixColumn(g.matrixWorld, 2).dot(eye.setFromMatrixPosition(g.matrixWorld).sub(cam.position)) < 0, show = hall.visible && facing && scr.open > 0 && W > 0;
    if (show !== seen) { seen = show; o.glass.style.visibility = show ? 'visible' : 'hidden'; } if (!show) return;
    for (let i = 0; i < 4; i++) { v3.set((i === 1 || i === 2 ? .5 : -.5) * gw, (i < 2 ? .5 : -.5) * gh, 0).applyMatrix4(g.matrixWorld).project(cam); pt[i * 2] = (v3.x * .5 + .5) * w; pt[i * 2 + 1] = (.5 - v3.y * .5) * h; }
    const [x0, y0, x1, y1, x2, y2, x3, y3] = pt, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, a = (dx3 * dy2 - dx2 * dy3) / D, b = (dx1 * dy3 - dx3 * dy1) / D;
    o.glass.style.transform = `matrix3d(${(x1 - x0 + a * x1) / W},${(y1 - y0 + a * y1) / W},0,${a / W},${(x3 - x0 + b * x3) / H},${(y3 - y0 + b * y3) / H},0,${b / H},0,0,1,0,${x0},${y0},0,1)`;
  }
  /** Along the river: thrust while a key is held, otherwise a soft pull to the column it was sent to. A hand on the picture moves it directly. */
  function sail(dt: number) {
    const near1 = 1 - ease((Math.abs((st.moving ? rest(st.s) : Math.round(st.s)) - 1) - .12) / .5), want = st.roam && !st.show ? near1 : 0; st.open = st.moving ? damp(st.open, want, 3.6, dt) : want;
    if (!st.moving) { if (st.aim !== null) st.side = st.aim; st.sideV = 0; return; } if (st.held || into.run) return;
    const to = st.thrust ? st.thrust * 62 : st.aim !== null ? Math.max(-210, Math.min(210, (st.aim - st.side) * 2.7)) : 0; st.sideV = damp(st.sideV, to, st.thrust ? 2.6 : st.aim === null ? 6 : 4 + 7.5 * Math.exp(-Math.abs(st.aim - st.side) / 18), dt); st.side += st.sideV * dt; if (!st.thrust && st.aim !== null && Math.abs(st.aim - st.side) < .002 && Math.abs(st.sideV) < .02) { st.side = st.aim; st.sideV = 0; }
  }
  /** The nearest column to rest at. */
  const berth = (x: number) => { let best = x, d0 = 1e9; for (const c of gallery.river.cols) { const d = gallery.round(c - x); if (Math.abs(d) < d0) { d0 = Math.abs(d); best = x + d; } } return best; };
  function place(dt: number) {
    const t = st.time, still = !st.moving, end = st.count, x = still ? Math.round(st.s) : rest(st.s), s = Math.min(end, Math.max(0, x)), show = st.show; along(show ? (tall ? SHOWTALL : SHOW) : tall ? TALL : WIDE, show && end === 2 && s > 1 ? 1 + (s - 1) * 2 : s, K); if (show) for (const k of [0, 1, 2]) K[k] += HALL[k];
    sail(dt); const v = st.sideV, lean = Math.max(-1, Math.min(1, v / 46)), free = show ? 0 : st.open; if (free > .001) { const R = tall ? ROAMTALL : ROAM, e = free * free * (3 - 2 * free); for (let k = 0; k < 11; k++) K[k] += (R[k] - K[k]) * e; K[0] += lean * (tall ? 2.4 : 5) * e; K[3] -= (lean * 1.35 + Math.abs(lean) * .42) * e; K[4] -= lean * (tall ? 3.4 : 6.6) * e; K[7] -= lean * (tall ? 2 : 3.6) * e; }
    pxs.x = still ? px.x : damp(pxs.x, px.x, 2.8, dt); pxs.y = still ? px.y : damp(pxs.y, px.y, 2.8, dt); const calm = Math.abs(s - Math.round(s)) < .3;
    pilot.root.position.set(K[0] + (still ? 0 : Math.sin(t * .7) * .22), K[1] + (still ? 0 : Math.sin(t * 1.15) * .24), K[2]); pilot.root.rotation.y = K[3]; pilot.look.set(pxs.x * (calm ? 1 : .3), pxs.y * .8); pilot.update(t, dt, free > .3 ? (Math.abs(lean) > .12 ? POSES.chase : POSES.ride) : poseAt(s, show), still);
    eye.set(K[0] + K[4], K[1] + K[5], K[2] + K[6]); aim.set(K[0] + K[7], K[1] + K[8], K[2] + K[9]); if (x < 0) { eye.z -= x * 62; eye.y -= x * 15; eye.x += x * 10; } // the way in, before the first stop
    if (!still) { eye.x += pxs.x * 1.35 + Math.sin(t * .23) * .2; eye.y += -pxs.y * -.6 + Math.sin(t * .31) * .14; aim.x += pxs.x * .3; }
    if (into.run) { const e = ease(st.dive); eye.lerp(into.from, e); aim.lerp(into.at, Math.min(1, e * 1.35)); }
    st.bank = still ? 0 : damp(st.bank, Math.max(-.14, Math.min(.14, (st.goal - st.s) * (s % 1 < .5 ? .11 : -.09))), 3, dt); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(aim); cam.rotateZ((st.bank - lean * .085 * free) * (1 - st.dive)); cam.fov = K[10] + st.warp * 30 + Math.abs(lean) * 7 * free + (into.run ? (into.fov - K[10]) * ease(st.dive) : 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    heaven.group.position.copy(cam.position); clouds.floor.position.set(cam.position.x, -19, cam.position.z - 700); clouds.drift.value = t * 2.4; for (const c of clouds.group.children) if (c.userData.near !== undefined) c.visible = c.userData.near < cam.position.z + 70;
    wind.u.uAt.value.copy(pilot.root.position); wind.u.uYaw.value = K[3]; wind.u.uRun.value = (st.gust += dt * (.55 + Math.abs(lean) * 1.1 * free)); wind.u.uAmt.value = still ? 0 : .16 + Math.min(.5, Math.abs(st.speed) * .45 + Math.abs(lean) * .4 * free) + st.warp;
    const along1 = show ? 0 : near(s, 0, 1.9, .5), turnAt = (st.side / gallery.river.len) * Math.PI * 2; sky.uSide.value = show ? 0 : st.side; heaven.group.rotation.y = -Math.sin(turnAt) * .1 * along1; city.position.x = -Math.sin(turnAt) * 34 * along1; decks[0].position.x = DECKS[0][0] - (((st.side + 48) % 96 + 96) % 96 - 48);
    hall.visible = show; gallery.mesh.visible = !show && s < 1.8; if (gallery.mesh.visible) gallery.drift(st.side, free); gallery.u.uAt.value = still ? Math.round(s) : s; gallery.u.uShow.value = still ? near(s, .5, 1.5, .1) : near(s, .1, 1.8, .22); gallery.u.uPull.value += ((over?.kind === 'shot' ? 1 : 0) - gallery.u.uPull.value) * (still ? 1 : 1 - Math.exp(-dt * 10)); if (over?.kind === 'shot') gallery.u.uHover.value = over.index;
    city.visible = show || s < 2.98; crew.group.visible = !show && s > 2.3 && s < 3.7; launch.group.visible = !show && s > 2.9; decks.forEach((d, i) => { d.visible = !show && Math.abs(s - i - 1) < 1.05; }); if (show) placeScreen(dt, still);
    if (crew.group.visible) { const open = still ? 1 : near(s, 2.55, 3.45, .4), e = ease(open); for (const d of crew.list) { const on = st.pick === d.i || (over?.kind === 'crew' && over.index === d.i) ? 1 : 0; d.on += (on - d.on) * (still ? 1 : 1 - Math.exp(-dt * 7)); const a = t * .16 + (d.i / crew.list.length) * Math.PI * 2 + (1 - e) * 2.4, R = (tall ? 4.6 : 5.1) + (1 - e) * 26, x = Math.cos(a) * R, z = Math.sin(a) * R * .62 + 1.2, y = 2.9 - Math.sin(a) * 2 + Math.sin(a * 2 + d.i) * .5 + Math.cos(a) * .7 + (1 - e) * 9; d.m.position.set(DECKS[2][0], DECKS[2][1] + 1.1, DECKS[2][2]).add(v3.set(x, y + (still ? 0 : Math.sin(t * 1.9 + d.i * 2) * .18), z)); d.m.scale.setScalar((.86 + d.on * .42) * (.3 + .7 * e)); d.m.lookAt(cam.position); d.d.rotation.set(0, st.moving ? d.on * Math.sin(t * 5) * .25 : 0, Math.sin(t * 1.3 + d.i) * .12); (d.glow.material as ShaderMaterial).uniforms.uA.value = .28 + d.on * .5; } }
    if (launch.group.visible) { if (st.fired) { st.liftV += dt * (6 + st.liftV * 1.6); st.lift += st.liftV * dt; } launch.rocket.position.set(st.fired ? Math.sin(t * 60) * .03 : 0, st.lift, 0); const f = st.fired ? 1 : 0; launch.smoke.value += (f - launch.smoke.value) * Math.min(1, dt * 5); launch.fire.value += (f - launch.fire.value) * Math.min(1, dt * 9); launch.lift.value = st.lift; }
    world.uTime.value = t; blend(still ? 1 : 1 - Math.exp(-dt * 4.5)); const k = show ? 1 : near(s, 1.35, 2.75, .45); paintSky(show ? 1 : s, k * k * (3 - 2 * k));
  }
  function render() {
    fin.mat.uniforms.uWarp.value = st.warp + Math.min(.3, Math.max(0, Math.abs(st.speed) - .5) * .4) * (1 - st.dive); fin.mat.uniforms.uWhite.value = st.white; r.setRenderTarget(rt); r.clear(); r.render(above, cam); r.render(scene, cam);
    if (q > .62) { fin.mat.uniforms.uGlow.value = 1; bright.mat.uniforms.t.value = rt.texture; draw(bright, a1); const pass = (x: WebGLRenderTarget, y: WebGLRenderTarget) => { const d = blur.mat.uniforms.d.value as Vector2; blur.mat.uniforms.t.value = x.texture; d.set(1 / x.width, 0); draw(blur, y); blur.mat.uniforms.t.value = y.texture; d.set(0, 1 / x.height); draw(blur, x); }; pass(a1, b1); blur.mat.uniforms.t.value = a1.texture; (blur.mat.uniforms.d.value as Vector2).set(1 / a2.width, 1 / a2.height); draw(blur, a2); pass(a2, b2); } else fin.mat.uniforms.uGlow.value = 0;
    draw(fin, null);
  }
  function pickAt(): Hit | null {
    hits.setFromCamera(mouse, cam); const ray = hits.ray, s = st.s, i = Math.round(s); if (into.run) return null; ball.center.copy(pilot.root.position); ball.center.y += 3.1; ball.radius = 2.1; const me = Math.abs(s - i) < .3 && ray.intersectsSphere(ball); if (st.show) return me ? { kind: 'pilot', index: 0 } : null;
    if (crew.group.visible) { let best: Hit | null = null, d0 = 1e9; for (const d of crew.list) { ball.center.copy(d.m.position); ball.radius = .95; const d1 = d.m.position.distanceTo(cam.position); if (ray.intersectsSphere(ball) && d1 < d0) { d0 = d1; best = { kind: 'crew', index: d.i }; } } if (best) return best; }
    if (me) return { kind: 'pilot', index: 0 };
    if (st.held || st.thrust) return null; if (gallery.mesh.visible && s > .3 && s < 1.2) { const hit = hits.intersectObject(gallery.mesh, false).find((y) => y.distance < 75 && y.distance > 8 && (y.instanceId! < gallery.far || s > .72)); if (hit?.instanceId !== undefined) return { kind: 'shot', index: hit.instanceId }; } return null;
  }
  let raf = 0, last = 0, slow = 0, fast = 0, frames = 0, dead = false;
  function step(now: number) {
    raf = 0; if (dead) return; const gap = now - last, dt = Math.min(.05, gap / 1000); last = now; const before = st.s;
    if (st.moving) { st.time += dt; st.s = damp(st.s, st.goal, 3.4, dt); if (Math.abs(st.goal - st.s) < .0002) st.s = st.goal; st.speed += ((dt ? (st.s - before) / dt : 0) - st.speed) * (1 - Math.exp(-dt * 6)); } else { st.s = st.goal; st.speed = 0; }
    if (into.run && st.dive < 1) st.dive = Math.min(1, st.dive + dt / .95); place(dt); if (st.show || seen) glue(); if (moved || (st.moving && frames % 6 === 0)) { moved = false; const n = mouse.x > 5 ? null : pickAt(); if (n?.kind !== over?.kind || n?.index !== over?.index || n?.kind === 'shot') { over = n; o.onHover(n, mx, my); } } render(); o.onFrame?.(Math.abs(st.speed) + Math.min(.9, Math.abs(st.sideV) / 70) * st.open, st.moving ? rest(st.s) : Math.round(st.s)); frames++;
    // a slower computer gets fewer pixels, not fewer frames
    if (st.moving && frames > 30 && gap < 250) { if (gap > 22) { slow++; fast = 0; } else { slow = Math.max(0, slow - .25); fast++; } if (slow > 14 && q > .45) { q = Math.max(.45, q * .84); slow = 0; size(); } else if (fast > 900 && q < 1 && gap < 12) { q = Math.min(1, q * 1.12); fast = 0; size(); } }
    if (st.moving) raf = requestAnimationFrame(step);
  }
  const ask = () => { if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const ro = new ResizeObserver(() => { size(); ask(); }); size(); st.time = 1.2; place(0); await Promise.race([gallery.loaded, new Promise((ok) => setTimeout(ok, 2500))]); void gallery.loaded.then(ask);
  // every shader is built before the first frame, so nothing hitches while scrolling
  for (const m of [gallery.mesh, city, crew.group, launch.group, hall, screen.body.phone, ...decks]) m.visible = true; scene.traverse((x) => { x.userData.fc = x.frustumCulled; x.frustumCulled = false; }); r.setRenderTarget(rt); await Promise.all([r.compileAsync(above, cam), r.compileAsync(scene, cam)]); r.render(above, cam); r.render(scene, cam); scene.traverse((x) => { x.frustumCulled = x.userData.fc; }); screen.body.phone.visible = scr.form === 'phone'; ro.observe(o.canvas);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else ask(); }; document.addEventListener('visibilitychange', vis);
  return {
    st, wear, start: ask, shotOf: gallery.shotOf, river: gallery.river,
    /** Where the flight is on the river, from 0 to its length. */
    mark: () => ((st.side % gallery.river.len) + gallery.river.len) % gallery.river.len,
    /** The hanging picture in the middle of the view, for buttons that open "this one". */
    middle: () => gallery.far + gallery.middle(st.side),
    /** Lets go of the words on the left and gives the whole view to the pictures. */
    roam(v: boolean) { st.roam = v; over = null; moved = true; ask(); },
    /** -1, 1: fly that way until told 0, then settle at the next column. */
    steer(d: number) { if (!st.moving) { if (d) { st.aim = berth(st.side + d * 9); ask(); } return; } if (st.thrust && !d) st.aim = berth(st.side + st.sideV * .4); st.thrust = d; ask(); },
    /** A number of columns to the left or right. */
    hop(n: number) { const c = gallery.river.cols, L = gallery.river.len, from = berth(st.aim ?? st.side), at = ((from % L) + L) % L; let i = 0; c.forEach((x, k) => { if (Math.abs(gallery.round(x - at)) < Math.abs(gallery.round(c[i] - at))) i = k; }); const j = i + n, to = c[((j % c.length) + c.length) % c.length] + Math.floor(j / c.length) * L; st.aim = from + to - c[i]; st.thrust = 0; ask(); },
    /** To one template, or to a place on the river, the short way round. */
    sail(x: number, now = false) { st.thrust = 0; st.aim = st.side + gallery.round(x - st.side); if (now) { st.side = st.aim; st.sideV = 0; } ask(); }, spot: (shot: number) => gallery.spot(shot),
    /** A nudge from a sideways wheel or a trackpad. */
    push(x: number) { st.thrust = 0; st.aim = (st.aim ?? st.side) + x; ask(); },
    /** A hand on the pictures: they follow it exactly, and glide on when it lets go. */
    grab() { st.held = true; st.thrust = 0; st.aim = null; st.sideV = 0; }, pull(dx: number, dt: number) { const by = -dx * 2 * 41 * Math.tan(cam.fov * Math.PI / 360) / h; st.side += by; if (dt > 0) st.sideV += (Math.max(-150, Math.min(150, by / dt)) - st.sideV) * .35; ask(); }, drop(idle: boolean) { if (!st.held) return; st.held = false; if (idle) st.sideV = 0; st.aim = berth(st.side + st.sideV * .42); ask(); },
    to(s: number, jump = false) { st.goal = s; if (jump) st.s = s; ask(); },
    /** Tour or show. `enter` starts a little before the first stop, so the visitor always floats in. */
    scene(show: boolean, stops: number, enter: boolean) { st.show = show; st.count = stops; into.run = false; st.dive = 0; st.bank = 0; st.fired = false; st.lift = st.liftV = 0; if (enter && st.moving) st.s = -.62; over = null; moved = true; ask(); },
    /** Puts a template on the screen. `dir` slides the old one out and the new one in; `mid` runs while nothing is on show. */
    async template(src: string, form: Form, dir: number, mid?: () => void) { const im = new Image(); im.src = src; try { await im.decode(); } catch { /* the screen stays dark until the page is ready */ } const put = () => { const old = screen.u.tShot.value as Texture | null; if (im.naturalWidth) { const x = new Texture(im); x.minFilter = LinearMipmapLinearFilter; x.anisotropy = 8; x.needsUpdate = true; screen.u.tShot.value = x; old?.dispose(); } scr.live = false; scr.form = scr.want = form; scr.turn = 1; scr.open = 0; screen.body.wide.visible = form === 'wide'; screen.body.phone.visible = form === 'phone'; o.onForm(form); mid?.(); }; return new Promise<void>((ok) => { scr.live = false; if (!dir || !st.moving) { put(); scr.slide = dir ? 1 : st.moving ? .34 : 1; scr.dir = 1; if (scr.slide < 1) scr.done = ok; else ok(); } else { scr.slide = 0; scr.dir = dir; scr.mid = put; scr.done = ok; } ask(); }); },
    /** Size of the live page in CSS pixels. */
    page(pw: number, ph: number) { scr.w = pw; scr.h = ph; }, live(v: boolean) { scr.live = v; ask(); }, form(f: Form) { if (scr.want !== f) { scr.want = f; if (!st.moving) { scr.turn = .49; scr.form = f; screen.body.wide.visible = f === 'wide'; screen.body.phone.visible = f === 'phone'; o.onForm(f); scr.turn = 1; } ask(); } },
    /** Flies the camera up to a picture on the wall, or to the glass of the show, until it fills the view. */
    dive(index: number): Promise<void> { st.thrust = 0; st.sideV = 0; st.aim = st.side; if (!st.moving) return Promise.resolve(); if (index >= 0) { gallery.mesh.getMatrixAt(index, m4); m4.premultiply(gallery.mesh.matrixWorld); } else m4.copy(screen.group.matrixWorld); const H = index >= 0 ? 5 : GLASS[scr.form][1], W = index >= 0 ? 8 : GLASS[scr.form][0]; into.fov = 40; into.at.setFromMatrixPosition(m4); const need = Math.min(H, W / cam.aspect) / 2 / Math.tan(into.fov * Math.PI / 360); into.from.setFromMatrixColumn(m4, 2).normalize().multiplyScalar(need * .97).add(into.at); st.dive = 0; into.run = true; over = null; ask(); return new Promise((ok) => setTimeout(ok, 960)); },
    pointer(x: number, y: number, mouseLike: boolean) { px.set((x / w) * 2 - 1, 1 - (y / h) * 2); mx = x; my = y; if (mouseLike) { mouse.copy(px); moved = true; } ask(); },
    leave() { mouse.set(9, 9); moved = true; px.set(0, 0); ask(); },
    tap(x: number, y: number): Hit | null { mouse.set((x / w) * 2 - 1, 1 - (y / h) * 2); return pickAt(); },
    pilot, pick(i: number) { st.pick = i; ask(); }, move(v: boolean) { st.moving = v; ask(); },
    launch() { st.fired = true; pilot.glad(3); ask(); }, quality: () => q,
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); for (const x of [scene, above]) x.traverse((x) => { const m = x as Mesh; m.geometry?.dispose(); const l = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; for (const y of l) { for (const u of Object.values((y as ShaderMaterial).uniforms || {})) (u.value as { isTexture?: boolean; dispose?: () => void })?.isTexture && (u.value as { dispose: () => void }).dispose(); y.dispose(); } }); for (const t of [rt, a1, b1, a2, b2]) t.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
export type Stage = Awaited<ReturnType<typeof makeStage>>;
