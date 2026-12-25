/* Cel shading for the landing scene: flat light, flat shadow, a rim of sky light and an ink outline. Colours are plain sRGB numbers all the way through. */
import { BackSide, BufferAttribute, type BufferGeometry, CatmullRomCurve3, Color, ColorManagement, DoubleSide, LatheGeometry, Matrix4, Mesh, ShaderMaterial, Vector2, Vector3, BufferGeometry as Geo } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

ColorManagement.enabled = false; // before any colour is made
export const col = (hex: string) => new Color(hex);
/** Shared by every material, so the time of day changes in one place. */
export const world = {
  uTime: { value: 0 }, uSun: { value: new Vector3(.4, .5, .6).normalize() }, uLit: { value: col('#ffffff') }, uShade: { value: col('#8f86d8') }, uRim: { value: col('#ffb48a') },
  uFog: { value: col('#ff9a7a') }, uDensity: { value: .004 }, uAspect: { value: 1 }, uInk: { value: 1 },
};
const HEAD = /* glsl */`
uniform float uTime, uAspect, uInk; uniform vec3 uTint; attribute vec3 aCol, aFx, aOut; varying vec3 vN, vW, vC, vL; varying vec2 vFx;
vec3 place(vec3 p) { float s = aFx.z; return p + s * vec3(sin(uTime * 5.1 + p.x * 1.7 + p.y) * .10, sin(uTime * 6.3 - p.x * 1.9) * .15, cos(uTime * 4.3 - p.x * 1.5) * .16); }
mat4 model() {
#ifdef USE_INSTANCING
  return modelMatrix * instanceMatrix;
#else
  return modelMatrix;
#endif
}`;
const VERT = `${HEAD}
void main() { mat4 m = model(); vec4 w = m * vec4(place(position), 1.); vL = position; vN = normalize(mat3(m) * normal); vW = w.xyz; vC = aCol; vFx = aFx.xy; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */`
uniform vec3 uSun, uLit, uShade, uRim, uFog; uniform float uDensity, uTime; varying vec3 vN, vW, vC, vL; varying vec2 vFx;
#ifdef FACE
uniform sampler2D tWhite, tIris, tOpen, tShut; uniform vec2 uLook; uniform float uShut;
#endif
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), base = vC; if (!gl_FrontFacing) n = -n;
#ifdef FACE
  if (vL.z > .1) { vec2 uv = vec2(vL.x, vL.y) * .5 + .5; vec4 a = texture2D(tWhite, uv), i = texture2D(tIris, uv - uLook), o = texture2D(tOpen, uv), s = texture2D(tShut, uv);
    vec3 eye = mix(base, a.rgb, a.a); eye = mix(eye, i.rgb, i.a * a.a); eye = mix(eye, o.rgb, o.a); base = mix(eye, mix(base, s.rgb, s.a), uShut); }
#endif
#ifdef FACE
  n = normalize(n + v * .9 + vec3(0., .25, 0.)); // a face keeps one clean shadow under the hair and jaw, never a line across the eyes
#endif
  float d = dot(n, uSun), w = fwidth(d) * 1.2 + .012, l = smoothstep(-w, w, d - .08);
  vec3 c = mix(base * uShade, base * uLit, l); c = mix(c * vec3(.86, .84, .95), c, smoothstep(-w, w, d + .55));
  float f = 1. - max(dot(n, v), 0.), r = smoothstep(.62, .68, f * (.55 + .45 * dot(n, normalize(uSun + vec3(0., .5, 0.))))); c += uRim * r * .55;
  float h = dot(n, normalize(uSun + v)); c += vFx.x * smoothstep(.955, .962, h) * uLit * .6;
  c = mix(c, vC * 1.5, vFx.y);
  float g = distance(cameraPosition, vW) * uDensity; c = mix(c, uFog, (1. - exp(-g * g)) * (1. - vFx.y * .5)); gl_FragColor = vec4(c, 1.);
}`;
const INK = `${HEAD}
void main() { mat4 m = model(); vec4 w = m * vec4(place(position), 1.), c = projectionMatrix * viewMatrix * w; vec3 n = normalize(mat3(viewMatrix) * mat3(m) * aOut); vW = w.xyz; vC = aCol; vN = n; vL = position; vFx = aFx.xy;
  c.xy += normalize(n.xy + 1e-5) * length(n.xy) * vec2(1. / uAspect, 1.) * .0034 * uInk * min(c.w, 16.) * (1. - vFx.y); c.z += .0006 * c.w; gl_Position = c; }`;
const INKF = /* glsl */`uniform vec3 uFog; uniform float uDensity; varying vec3 vC, vW; void main() { float g = distance(cameraPosition, vW) * uDensity; gl_FragColor = vec4(mix(vC * vec3(.26, .2, .4) + vec3(.04, .02, .1), uFog, 1. - exp(-g * g)), 1.); }`;
export const toonMat = (extra: Record<string, { value: unknown }> = {}, defines: Record<string, string> = {}) => new ShaderMaterial({ uniforms: { ...world, ...extra }, defines, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide });
export const toon = toonMat(), ink = new ShaderMaterial({ uniforms: world, vertexShader: INK, fragmentShader: INKF, side: BackSide });
/** A mesh with its ink outline. */
export function drawn(g: BufferGeometry, mat: ShaderMaterial = toon, line = true) { const m = new Mesh(g, mat); if (line) m.add(new Mesh(g, ink)); return m; }

export interface Fx { gloss?: number; glow?: number; sway?: (p: Vector3) => number; to?: string; mix?: (p: Vector3) => number }
/** Gives a shape its colour, shine, glow and wind, plus one shared normal per point so outlines stay closed at hard edges. */
export function paint(src: BufferGeometry, hex: string, fx: Fx = {}): BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src, pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, c = new Float32Array(n * 3), f = new Float32Array(n * 3), o = new Float32Array(n * 3), a = col(hex), b = col(fx.to || hex), p = new Vector3(), sum = new Map<string, Vector3>(), key = (i: number) => `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
  for (let i = 0; i < n; i++) { const k = key(i), s = sum.get(k) || new Vector3(); s.add(p.fromBufferAttribute(nor, i)); sum.set(k, s); }
  for (const s of sum.values()) s.normalize();
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(pos, i); const x = a.clone().lerp(b, fx.mix ? fx.mix(p) : 0); c.set([x.r, x.g, x.b], i * 3); f.set([fx.gloss || 0, fx.glow || 0, fx.sway ? fx.sway(p) : 0], i * 3); sum.get(key(i))!.toArray(o, i * 3); }
  const out = new Geo(); out.setAttribute('position', pos); out.setAttribute('normal', nor); out.setAttribute('aCol', new BufferAttribute(c, 3)); out.setAttribute('aFx', new BufferAttribute(f, 3)); out.setAttribute('aOut', new BufferAttribute(o, 3)); return out;
}
export const join = (...g: BufferGeometry[]) => mergeGeometries(g)!;
export const at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new Matrix4().makeRotationX(rx)); g.applyMatrix4(new Matrix4().makeRotationY(ry)); g.applyMatrix4(new Matrix4().makeRotationZ(rz)); return g.translate(x, y, z); };
export const lathe = (pts: number[][], seg = 24) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), seg);

/** One tapered ribbon of hair or cloth along a curve. `out` is the point the flat side turns away from. */
export function lock(pts: number[][], width: number, hex: string, fx: Fx & { flat?: number; from?: Vector3; sway0?: number; tip?: number; steps?: number } = {}) {
  const curve = new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z))), S = fx.steps || 14, R = 8, P: number[] = [], T: number[] = [], from = fx.from || new Vector3(), flat = fx.flat ?? .42, tip = fx.tip ?? 0;
  const ring = (i: number) => { const t = i / S, c = curve.getPoint(t), d = curve.getTangent(t), o = c.clone().sub(from); o.addScaledVector(d, -o.dot(d)).normalize(); const b = d.clone().cross(o), w = width * Math.max(tip, Math.min(1, .5 + t * 2.4) * (1 - t ** 2.6)); return Array.from({ length: R }, (_, k) => { const a = (k / R) * Math.PI * 2; return { p: c.clone().addScaledVector(b, Math.cos(a) * w).addScaledVector(o, Math.sin(a) * w * flat), t }; }); };
  const rings = Array.from({ length: S + 1 }, (_, i) => ring(i));
  for (let i = 0; i < S; i++) for (let k = 0; k < R; k++) { const a = rings[i][k], b = rings[i][(k + 1) % R], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % R]; for (const q of [a, c, b, b, c, d]) { P.push(q.p.x, q.p.y, q.p.z); T.push(q.t); } }
  const g = new Geo(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
  // smooth normals: one per ring point
  const N = new Map<string, Vector3>(), nor = g.attributes.normal, pos = g.attributes.position, v = new Vector3(), key = (i: number) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`; for (let i = 0; i < pos.count; i++) { const k = key(i); N.set(k, (N.get(k) || new Vector3()).add(v.fromBufferAttribute(nor, i))); } for (let i = 0; i < pos.count; i++) { const s = N.get(key(i))!; v.copy(s).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
  const out = paint(g, hex, fx), f = out.attributes.aFx as BufferAttribute, c = out.attributes.aCol as BufferAttribute, a = col(hex), b = col(fx.to || hex); for (let i = 0; i < T.length; i++) { f.setZ(i, (fx.sway0 || 0) * T[i] ** 1.5); const x = a.clone().lerp(b, Math.max(0, T[i] * 1.5 - .5)); c.setXYZ(i, x.r, x.g, x.b); } return out;
}
export const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
