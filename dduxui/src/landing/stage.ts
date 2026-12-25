/* Camera path, time of day, input and the picture pipeline. The page tells it where the reader is (0 to 4); everything else follows from that number. */
import { BufferAttribute, BufferGeometry, Color, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Mesh, OrthographicCamera, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Sphere, Vector2, Vector3, WebGLRenderTarget, WebGLRenderer } from 'three';
import { col, world } from './toon';
import { POSES, makePilot } from './pilot';
import { makeClouds, makeSky, makeWind, sky } from './sky';
import { type Shot, makeCity, makeCrew, makeGallery, makeLaunch, town } from './places';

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
/* s, pilot xyz, yaw, camera offset xyz, look offset xyz, field of view */
const WIDE = [
  [0, 0, 0, 0, .42, -1.2, 3.1, 15.5, -4.4, 2.75, 0, 34], [.5, 0, 1, -26, -.55, 5, 3.8, 14, -1, 2.6, -4, 42], [.8, 0, 1, -62, -1.25, 1.5, 4.6, 15, -2, 3.2, -10, 52], [1.35, 0, 1, -178, -1.35, -1.5, 4.6, 15, -2.5, 3.2, -10, 54],
  [1.75, 0, 9, -236, -1.3, 4, 7, 19, 0, 3, -14, 48], [2, 0, 9, -262, -1.25, 5, 5.5, 19, -3, 4.2, -14, 48], [2.42, 0, 11, -330, -1.2, 4.5, 6, 19, -3, 4, -14, 48], [2.75, 0, 44, -420, -.4, -1, 1, 19, -1, 3.5, -4, 44], [3, 0, 58, -455, .25, .6, 2.6, 19, 3.9, 3, 0, 42], [3.4, 0, 58, -470, .3, .2, 2.4, 19.5, 4.1, 3, 0, 42],
  [3.75, 0, 20, -560, -.7, 4, 5, 20, -2, 4, -6, 46], [4, 0, 1, -610, .45, -2, 5, 25, -2.6, 5.6, 0, 44],
];
const TALL = [
  [0, 0, 0, 0, .3, -.6, 3, 21, .45, .8, 0, 38], [.5, 0, 1, -26, -.55, 5, 3.8, 19, 0, 1.6, -4, 44], [.8, 0, 1, -62, -1.25, 1, 4.6, 20, 0, 1, -10, 56], [1.35, 0, 1, -178, -1.35, -1, 4.6, 20, 0, 1, -10, 56],
  [1.75, 0, 9, -236, -1.3, 3, 7, 24, 0, 1, -14, 54], [2, 0, 9, -262, -1.25, 3, 6, 24, 0, .6, -14, 54], [2.42, 0, 11, -330, -1.2, 3, 6, 24, 0, .6, -14, 54], [2.75, 0, 44, -420, -.4, -1, 1, 24, 0, 1.6, -4, 48], [3, 0, 58, -455, .1, 0, 2.6, 27, 0, -.4, 0, 44], [3.4, 0, 58, -470, .1, 0, 2.6, 27, 0, -.4, 0, 44],
  [3.75, 0, 20, -560, -.7, 3, 5, 26, 0, 2, -6, 50], [4, 0, 1, -610, .3, 2, 5, 38, 3.6, 1.2, 0, 44],
];
function along(keys: number[][], s: number, out: number[]) {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = Math.min(1, Math.max(0, (s - a[0]) / h)), p = keys[Math.max(0, i - 1)], q = keys[Math.min(keys.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
  for (let k = 1; k < a.length; k++) { const d = (b[k] - a[k]) / h, l = i ? (a[k] - p[k]) / (a[0] - p[0]) : d, r = i < keys.length - 2 ? (q[k] - b[k]) / (q[0] - b[0]) : d, slope = (x: number, y: number) => (x * y <= 0 ? 0 : (2 * x * y) / (x + y)); /* no overshoot */ out[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * slope(l, d) + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * slope(d, r); }
}
const poseAt = (s: number) => (s < .4 ? POSES.ride : s < 1.6 ? POSES.chase : s < 2.6 ? POSES.point : s < 3.6 ? POSES.float : POSES.salute);

/* ---------- picture ---------- */
const FULL = 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
class Pass { mat: ShaderMaterial; constructor(frag: string, u: Record<string, { value: unknown }>) { this.mat = new ShaderMaterial({ vertexShader: FULL, fragmentShader: `varying vec2 vU; ${frag}`, uniforms: u, depthTest: false, depthWrite: false }); } }

export interface Look { bg: string; surface: string; fg: string; accent: string; dark: boolean }
export interface Hit { kind: 'pilot' | 'shot' | 'crew'; index: number }
export interface StageOptions { canvas: HTMLCanvasElement; shots: Shot[]; hues: number[]; moving: boolean; onHover(h: Hit | null, x: number, y: number): void; onFrame?(speed: number, s: number): void }

export async function makeStage(o: StageOptions) {
  const r = new WebGLRenderer({ canvas: o.canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = true;
  const scene = new Scene(), above = new Scene(), cam = new PerspectiveCamera(40, 1, .3, 1600), heaven = makeSky(), clouds = makeClouds(), wind = makeWind(), pilot = makePilot(), gallery = makeGallery(o.shots), city = makeCity(), crew = makeCrew(o.hues), launch = makeLaunch();
  above.add(heaven.group); scene.add(clouds.group, wind.mesh, pilot.root, gallery.mesh, city, crew.group, launch.group); launch.group.position.set(10.5, 0, -624);
  /* targets: scene, then glow at a quarter and an eighth */
  const rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter }), small = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false }), [a1, b1, a2, b2] = [small(), small(), small(), small()];
  const tri = new BufferGeometry(); tri.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const quad = new Mesh(tri), flat = new Scene(), ortho = new OrthographicCamera(); quad.frustumCulled = false; flat.add(quad);
  const bright = new Pass('uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.); vec3 s = min(texture2D(t, vU + o * px).rgb, vec3(3.)); c += s * smoothstep(1.06, 1.5, max(s.r, max(s.g, s.b))); } gl_FragColor = vec4(c * .25, 1.); }', { t: { value: null }, px: { value: new Vector2() } });
  const blur = new Pass('uniform sampler2D t; uniform vec2 d; void main() { vec3 c = texture2D(t, vU).rgb * .227; c += (texture2D(t, vU + d * 1.385).rgb + texture2D(t, vU - d * 1.385).rgb) * .316; c += (texture2D(t, vU + d * 3.23).rgb + texture2D(t, vU - d * 3.23).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new Vector2() } });
  const fin = new Pass(`uniform sampler2D t, g1, g2; uniform float uWarp, uWhite, uGlow, uA; void main() { vec2 q = vU - .5; vec3 c;
    if (uWarp > .002) { c = vec3(0.); for (int i = 0; i < 8; i++) { float k = 1. - uWarp * .16 * float(i) / 8. * dot(q, q) * 4.; c += vec3(texture2D(t, .5 + q * k * (1. - uWarp * .012)).r, texture2D(t, .5 + q * k).g, texture2D(t, .5 + q * k * (1. + uWarp * .012)).b); } c /= 8.; } else c = texture2D(t, vU).rgb;
    c += (texture2D(g1, vU).rgb * .55 + texture2D(g2, vU).rgb * .75) * uGlow; c *= 1. - .3 * smoothstep(.35, .95, length(q * vec2(1.1, 1.))); c = mix(c, vec3(1., .97, .92), uWhite); gl_FragColor = vec4(c, 1.); }`, { t: { value: rt.texture }, g1: { value: a1.texture }, g2: { value: a2.texture }, uWarp: { value: 0 }, uWhite: { value: 0 }, uGlow: { value: 1 }, uA: { value: 1 } });
  const draw = (p: Pass, to: WebGLRenderTarget | null) => { quad.material = p.mat; r.setRenderTarget(to); r.render(flat, ortho); };
  let w = 1, h = 1, q = 1, tall = false;
  function size() { const b = o.canvas.getBoundingClientRect(); w = Math.max(1, b.width); h = Math.max(1, b.height); tall = w / h < .95; const max = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(3.4e6 / (w * h))), d = max * q; r.setPixelRatio(d); r.setSize(w, h, false); const W = Math.round(w * d), H = Math.round(h * d); rt.setSize(W, H); for (const [t, k] of [[a1, 4], [b1, 4], [a2, 8], [b2, 8]] as const) t.setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k))); (bright.mat.uniforms.px.value as Vector2).set(1 / W, 1 / H); cam.aspect = w / h; world.uAspect.value = w / h; world.uInk.value = Math.min(1.5, Math.max(1, 900 / h)); }

  /* ---------- theme of the city ---------- */
  const tint = { on: 0, sky: PAL[2].c.map((c) => c.clone()), lamp: [2.4, .0056, .35].slice(), want: null as null | { c: Color[]; wall: Color; wall2: Color; glass: Color; neon: Color; night: number } };
  function wear(l: Look, now = false) {
    const bg = col(l.bg), ac = col(l.accent), fg = col(l.fg), sf = col(l.surface), white = col('#ffffff'), ink = col('#0a0920'), m = (a: Color, b: Color, k: number) => a.clone().lerp(b, k), hsl = { h: 0, s: 0, l: 0 }; ac.getHSL(hsl); if (hsl.l < .3) ac.setHSL(hsl.h, hsl.s, .42);
    tint.want = l.dark ? { c: [m(bg, ink, .35), m(m(bg, ac, .16), ink, .1), m(bg, ac, .42), m(ac, white, .28), m(ac, white, .45), m(bg, ac, .42), m(bg, ac, .13), m(m(bg, ac, .3), ink, .1), m(white, ac, .12), m(m(ink, ac, .35), white, .28), m(ac, white, .25)], wall: m(sf, m(ac, white, .2), .16), wall2: m(bg, ink, .3), glass: fg, neon: ac, night: 1 }
      : { c: [m(m(ac, col('#3f8fe8'), .55), white, .12), m(m(ac, col('#8fc4ff'), .6), white, .42), m(bg, ac, .14), m(bg, white, .5), white.clone(), m(bg, ac, .12), m(m(bg, ac, .3), col('#8f9be0'), .35), m(bg, ac, .07), white.clone(), m(m(ac, white, .55), col('#9a94dc'), .55), m(ac, white, .5)], wall: m(sf, white, .4), wall2: m(m(sf, ac, .22), col('#8f8fd0'), .32), glass: m(fg, ac, .45), neon: ac, night: 0 };
    if (now) blend(1);
  }
  function blend(k: number) { const t = tint.want; if (!t) return; t.c.forEach((c, i) => tint.sky[i].lerp(c, k)); town.uWall.value.lerp(t.wall, k); town.uWall2.value.lerp(t.wall2, k); town.uGlass.value.lerp(t.glass, k); town.uNeon.value.lerp(t.neon, k); town.uNight.value += (t.night - town.uNight.value) * k; }

  /* ---------- frame ---------- */
  const st = { goal: 0, s: 0, pick: -1, moving: o.moving, warp: 0, white: 0, lift: 0, liftV: 0, fired: false, time: 0, speed: 0 }, K: number[] = new Array(11).fill(0), eye = new Vector3(), aim = new Vector3(), px = new Vector2(), pxs = new Vector2(), tmp = new Color(), hits = new Raycaster(), mouse = new Vector2(9, 9), ball = new Sphere(); let moved = false, over: Hit | null = null, mx = 0, my = 0;
  const near = (x: number, a: number, b: number, f: number) => Math.min(1, Math.max(0, (x - a) / f)) * Math.min(1, Math.max(0, (b - x) / f));
  function paintSky(s: number) { const i = Math.min(3, Math.floor(s)), t = s - i, e = t * t * (3 - 2 * t), A = PAL[i], B = PAL[i + 1]; const town01 = near(s, 1.45, 2.85, .4), k = town01 * town01 * (3 - 2 * town01); TARGETS.forEach((u, j) => { tmp.copy(A.c[j]).lerp(B.c[j], e).lerp(tint.sky[j], k); u.value.copy(tmp); }); const N = A.n.map((v, j) => v + (B.n[j] - v) * e), day = k * (1 - town.uNight.value); sky.uStars.value = N[0] * (1 - day); world.uDensity.value = N[1] + (.0052 - N[1]) * k; sky.uPlanet.value = N[2] * (1 - day * .8); world.uSun.value.copy(A.sun).lerp(B.sun, e).normalize(); }
  function place(dt: number) {
    const s = st.s, t = st.time, still = !st.moving; along(tall ? TALL : WIDE, s, K); pxs.lerp(px, still ? 1 : 1 - Math.exp(-dt * 4));
    pilot.root.position.set(K[0] + (still ? 0 : Math.sin(t * .7) * .22), K[1] + (still ? 0 : Math.sin(t * 1.15) * .28), K[2]); pilot.root.rotation.y = K[3]; pilot.look.set(pxs.x * (s < .5 || s > 2.8 ? 1 : .3), pxs.y * .8); pilot.update(t, dt, poseAt(s), still);
    eye.set(K[0] + K[4] + pxs.x * .9, K[1] + K[5] - pxs.y * .5, K[2] + K[6]); aim.set(K[0] + K[7] + pxs.x * .25, K[1] + K[8], K[2] + K[9]); cam.position.copy(eye); cam.up.set(Math.sin(st.speed * .5) * .12, 1, 0); cam.lookAt(aim); cam.fov = K[10] + st.warp * 26; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    heaven.group.position.copy(cam.position); clouds.floor.position.set(cam.position.x, -19, cam.position.z - 700); clouds.drift.value = t * 2.4; for (const c of clouds.group.children) if (c.userData.near !== undefined) c.visible = c.userData.near < cam.position.z + 70;
    wind.u.uAt.value.copy(pilot.root.position); wind.u.uYaw.value = K[3]; wind.u.uRun.value = t * .55; wind.u.uAmt.value = still ? 0 : .24 + Math.min(.4, Math.abs(st.speed) * .5) + st.warp;
    gallery.mesh.visible = s > .05 && s < 1.95; gallery.u.uShow.value = near(s, .12, 1.95, .28); gallery.u.uPull.value += ((over?.kind === 'shot' ? 1 : 0) - gallery.u.uPull.value) * (still ? 1 : 1 - Math.exp(-dt * 10)); if (over?.kind === 'shot') gallery.u.uHover.value = over.index;
    city.visible = s < 2.95; crew.group.visible = s > 2.45 && s < 3.75; launch.group.visible = s > 3.1;
    if (crew.group.visible) { const open = near(s, 2.5, 3.7, .35), e = open * open * (3 - 2 * open); for (const d of crew.list) { const on = st.pick === d.i || (over?.kind === 'crew' && over.index === d.i) ? 1 : 0; d.on += (on - d.on) * (still ? 1 : 1 - Math.exp(-dt * 7)); const a = t * .16 + (d.i / crew.list.length) * Math.PI * 2, R = (tall ? 4.6 : 5.1) * e, x = Math.cos(a) * R, z = Math.sin(a) * R * .62 + 1.2, y = 2.7 - Math.sin(a) * 2.3 + Math.sin(a * 2 + d.i) * .5 + Math.cos(a) * .7; d.m.position.copy(pilot.root.position).add(aim.set(x, y + (still ? 0 : Math.sin(t * 1.9 + d.i * 2) * .18), z)); d.m.scale.setScalar((.86 + d.on * .42) * (.2 + .8 * e)); d.m.lookAt(cam.position); d.d.rotation.set(0, st.moving ? d.on * Math.sin(t * 5) * .25 : 0, Math.sin(t * 1.3 + d.i) * .12); (d.glow.material as ShaderMaterial).uniforms.uA.value = .28 + d.on * .5; } }
    if (launch.group.visible) { if (st.fired) { st.liftV += dt * (6 + st.liftV * 1.6); st.lift += st.liftV * dt; } launch.rocket.position.set(st.fired ? Math.sin(t * 60) * .03 : 0, st.lift, 0); const f = st.fired ? 1 : 0; launch.smoke.value += (f - launch.smoke.value) * Math.min(1, dt * 5); launch.fire.value += (f - launch.fire.value) * Math.min(1, dt * 9); launch.lift.value = st.lift; }
    world.uTime.value = t; blend(still ? 1 : 1 - Math.exp(-dt * 4.5)); paintSky(s);
  }
  function render() {
    fin.mat.uniforms.uWarp.value = st.warp + Math.min(.35, Math.max(0, Math.abs(st.speed) - .25) * .5); fin.mat.uniforms.uWhite.value = st.white; r.setRenderTarget(rt); r.clear(); r.render(above, cam); r.render(scene, cam);
    if (q > .62) { fin.mat.uniforms.uGlow.value = 1; bright.mat.uniforms.t.value = rt.texture; draw(bright, a1); const pass = (x: WebGLRenderTarget, y: WebGLRenderTarget) => { const d = blur.mat.uniforms.d.value as Vector2; blur.mat.uniforms.t.value = x.texture; d.set(1 / x.width, 0); draw(blur, y); blur.mat.uniforms.t.value = y.texture; d.set(0, 1 / x.height); draw(blur, x); }; pass(a1, b1); blur.mat.uniforms.t.value = a1.texture; (blur.mat.uniforms.d.value as Vector2).set(1 / a2.width, 1 / a2.height); draw(blur, a2); pass(a2, b2); } else fin.mat.uniforms.uGlow.value = 0;
    draw(fin, null);
  }
  function pickAt(): Hit | null {
    hits.setFromCamera(mouse, cam); const at = hits.ray; ball.center.copy(pilot.root.position); ball.center.y += 3.1; ball.radius = 2.1; const s = st.s; if ((s < .4 || s > 2.8) && at.intersectsSphere(ball)) { if (s < 2.8 || s > 3.6) return { kind: 'pilot', index: 0 }; }
    if (crew.group.visible) { let best: Hit | null = null, d0 = 1e9; for (const d of crew.list) { ball.center.copy(d.m.position); ball.radius = .95; const d1 = d.m.position.distanceTo(cam.position); if (at.intersectsSphere(ball) && d1 < d0) { d0 = d1; best = { kind: 'crew', index: d.i }; } } if (best) return best; }
    if (gallery.mesh.visible && s > .55 && s < 1.6) { const x = hits.intersectObject(gallery.mesh, false).find((y) => y.distance < 75 && y.distance > 8); if (x?.instanceId !== undefined) return { kind: 'shot', index: x.instanceId }; }
    return ((s > 2.8 && s < 3.6) && (ball.center.copy(pilot.root.position), ball.center.y += 3.1, ball.radius = 2.1, at.intersectsSphere(ball))) ? { kind: 'pilot', index: 0 } : null;
  }
  let raf = 0, last = 0, slow = 0, fast = 0, frames = 0, dead = false;
  function step(now: number) {
    raf = 0; if (dead) return; const gap = now - last, dt = Math.min(.05, gap / 1000); last = now; const before = st.s;
    if (st.moving) { st.time += dt; st.s += (st.goal - st.s) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(st.goal - st.s) < .0002) st.s = st.goal; st.speed += ((dt ? (st.s - before) / dt : 0) - st.speed) * (1 - Math.exp(-dt * 6)); } else { st.s = st.goal; st.speed = 0; }
    place(dt); if (moved || (st.moving && frames % 6 === 0)) { moved = false; const n = mouse.x > 5 ? null : pickAt(); if (n?.kind !== over?.kind || n?.index !== over?.index || n?.kind === 'shot') { over = n; o.onHover(n, mx, my); } } render(); o.onFrame?.(st.speed, st.s); frames++;
    // a slower computer gets fewer pixels, not fewer frames
    if (st.moving && frames > 30 && gap < 250) { if (gap > 22) { slow++; fast = 0; } else { slow = Math.max(0, slow - .25); fast++; } if (slow > 14 && q > .45) { q = Math.max(.45, q * .84); slow = 0; size(); } else if (fast > 900 && q < 1 && gap < 12) { q = Math.min(1, q * 1.12); fast = 0; size(); } }
    if (st.moving) raf = requestAnimationFrame(step);
  }
  const ask = () => { if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(step); } };
  const ro = new ResizeObserver(() => { size(); ask(); }); size(); st.time = 1.2; place(0); await Promise.race([gallery.loaded, new Promise((ok) => setTimeout(ok, 2500))]); void gallery.loaded.then(ask);
  // every shader is built before the first frame, so nothing hitches while scrolling
  for (const m of [gallery.mesh, city, crew.group, launch.group]) m.visible = true; scene.traverse((x) => { x.userData.fc = x.frustumCulled; x.frustumCulled = false; }); r.setRenderTarget(rt); await Promise.all([r.compileAsync(above, cam), r.compileAsync(scene, cam)]); r.render(above, cam); r.render(scene, cam); scene.traverse((x) => { x.frustumCulled = x.userData.fc; }); ro.observe(o.canvas);
  const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else ask(); }; document.addEventListener('visibilitychange', vis);
  return {
    st, wear, start: ask, gallery: gallery.shots,
    to(s: number, jump = false) { st.goal = s; if (jump) st.s = s; ask(); },
    pointer(x: number, y: number, mouseLike: boolean) { px.set((x / w) * 2 - 1, 1 - (y / h) * 2); mx = x; my = y; if (mouseLike) { mouse.copy(px); moved = true; } ask(); },
    leave() { mouse.set(9, 9); moved = true; px.set(0, 0); ask(); },
    tap(x: number, y: number): Hit | null { mouse.set((x / w) * 2 - 1, 1 - (y / h) * 2); return pickAt(); },
    pilot, pick(i: number) { st.pick = i; ask(); }, move(v: boolean) { st.moving = v; ask(); },
    launch() { st.fired = true; pilot.glad(3); ask(); }, quality: () => q,
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis); for (const x of [scene, above]) x.traverse((x) => { const m = x as Mesh; m.geometry?.dispose(); const l = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []; for (const y of l) { for (const u of Object.values((y as ShaderMaterial).uniforms || {})) (u.value as { isTexture?: boolean; dispose?: () => void })?.isTexture && (u.value as { dispose: () => void }).dispose(); y.dispose(); } }); for (const t of [rt, a1, b1, a2, b2]) t.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
export type Stage = Awaited<ReturnType<typeof makeStage>>;
