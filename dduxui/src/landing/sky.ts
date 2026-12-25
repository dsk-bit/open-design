/* Sky, planet and the sea of clouds. The clouds are drawn once on a canvas as flat anime cumulus, then coloured by the time of day. */
import { AdditiveBlending, BackSide, CanvasTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, RingGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { col, rng, world } from './toon';
export const sky = { uTop: { value: col('#1d1a5c') }, uMid: { value: col('#7b4aa8') }, uLow: { value: col('#ff8f6b') }, uHor: { value: col('#ffd08a') }, uStars: { value: .5 }, uCloudA: { value: col('#fff') }, uCloudB: { value: col('#fff') }, uCloudC: { value: col('#fff') }, uPlanet: { value: 1 }, uSide: { value: 0 } };
const RAMP = 'vec3 ramp(float y) { vec3 c = mix(uHor, uLow, smoothstep(.0, .13, y)); c = mix(c, uMid, smoothstep(.08, .4, y)); return mix(c, uTop, smoothstep(.32, .95, y)); }';
export function makeSky() {
  const g = new Group(), dome = new Mesh(new SphereGeometry(900, 40, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, depthTest: false, uniforms: { ...world, ...sky }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uTop, uMid, uLow, uHor, uSun; uniform float uStars, uTime; varying vec3 vD; ${RAMP} float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main() { vec3 d = normalize(vD); float y = max(d.y + .02, 0.); vec3 c = ramp(y); vec3 q = d * 150., f = floor(q); float h = hash(f); if (h > .988) { float r = length(fract(q) - .5); c += vec3(.85, .9, 1.) * smoothstep(.34, .0, r) * uStars * smoothstep(.08, .4, d.y) * (.65 + .35 * sin(uTime * 2. + h * 900.)); }
      float mw = d.x * .55 + d.y * .75 - .35 + .06 * sin(d.x * 9.) ; c += uMid * exp(-mw * mw * 26.) * uStars * .35;
      gl_FragColor = vec4(c, 1.); }` })); dome.renderOrder = -1000; dome.frustumCulled = false; g.add(dome);
  // the ringed planet: sits so low that the evening haze eats its underside
  const P = new Group(), hazeU = { ...world, ...sky, uHaze: { value: .42 } }, body = new Mesh(new SphereGeometry(150, 72, 48), new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: hazeU, vertexShader: 'varying vec3 vN, vP, vW; void main() { vP = position / 150.; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uTop, uMid, uLow, uHor, uSun; uniform float uHaze, uTime, uPlanet; varying vec3 vN, vP, vW; ${RAMP}
    void main() { float y = max(normalize(vW).y + .02, 0.); vec3 sk = ramp(y), n = normalize(vN); float b = vP.y * 7. + sin(vP.x * 4. + vP.y * 9. + uTime * .05) * .28 + sin(vP.x * 11. - vP.y * 6.) * .1, k = fract(b);
      vec3 a = vec3(1., .72, .5), e = vec3(.96, .5, .5), f = vec3(1., .88, .72), c = k < .42 ? a : k < .7 ? e : f; if (abs(vP.y) < .035 + .01 * sin(vP.x * 14.)) c = vec3(.75, .3, .5);
      float l = dot(n, normalize(vec3(-.75, .35, .5))), w = .02; c = mix(c * vec3(.5, .36, .72), c, smoothstep(-w, w, l - .12)); c = mix(c * .82, c, smoothstep(-w, w, l + .25)); c += vec3(1., .8, .7) * smoothstep(.86, .9, 1. - abs(dot(n, normalize(vW)))) * .25;
      c = mix(c, sk, uHaze); gl_FragColor = vec4(c, uPlanet * smoothstep(.0, .24, y)); }` })); body.renderOrder = -900;
  const ringMat = (front: boolean) => new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, uniforms: { ...hazeU, uFront: { value: front ? 1 : 0 } }, vertexShader: 'varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uTop, uMid, uLow, uHor; uniform float uHaze, uPlanet, uFront; varying vec3 vP, vW; ${RAMP}
    void main() { if (uFront > .5 ? vP.y > 0. : vP.y <= 0.) discard; float r = (length(vP.xy) - 195.) / 130., y = max(normalize(vW).y + .02, 0.); float a = step(0., r) * step(r, 1.); a *= .85 - .75 * step(.42, r) * step(r, .5) - .35 * step(.72, r) - .3 * step(r, .12); a *= .8 + .2 * step(.5, fract(r * 21.));
      vec3 c = mix(vec3(1., .86, .74), vec3(.8, .6, .86), r); c = mix(c, ramp(y), uHaze * .75); gl_FragColor = vec4(c, a * uPlanet * smoothstep(.02, .2, y)); }` });
  const ring = new RingGeometry(195, 325, 160, 1); for (const f of [false, true]) { const m = new Mesh(ring, ringMat(f)); m.rotation.set(-1.32, .3, 0); m.renderOrder = f ? -899 : -901; P.add(m); } P.add(body); P.rotation.z = -.3; P.position.set(150, 235, -760); g.add(P);
  const moon = new Mesh(new SphereGeometry(20, 32, 20), body.material); moon.position.set(-330, 330, -740); moon.renderOrder = -902; g.add(moon);
  return { group: g, planet: P, moon };
}

/* ---------- clouds ---------- */
function cloudSheet() {
  const W = 1024, H = 512, el = document.createElement('canvas'); el.width = W * 2; el.height = H * 2; const c = el.getContext('2d')!;
  for (let v = 0; v < 4; v++) {
    const r = rng(77 + v * 991), t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d')!, puffs: [number, number, number][] = [], peaks = [[.34, .6], [.62, .8], [.48, .35], [.72, .55]][v], base = H * .8;
    for (let i = 0; i < 90; i++) { const u = .08 + r() * .84, hill = Math.max(Math.exp(-(((u - peaks[0]) / .16) ** 2)), .62 * Math.exp(-(((u - peaks[1]) / .2) ** 2)), .22), y = base - r() * hill * H * .56; puffs.push([u * W, y, (.026 + r() ** 2 * .062) * W * (.5 + .6 * hill)]); }
    puffs.sort((a, b) => a[1] - b[1]);
    // red carries the light: dark underside, body, lit tops
    for (const [px, py, pr] of puffs) { x.fillStyle = '#300000'; x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(px, py, pr, 0, 7); x.clip(); x.fillStyle = '#900000'; x.beginPath(); x.arc(px - pr * .1, py - pr * .2, pr * .94, 0, 7); x.fill(); x.fillStyle = '#ff0000'; x.beginPath(); x.arc(px - pr * .24, py - pr * .4, pr * .82, 0, 7); x.fill(); x.restore(); }
    const g = x.createLinearGradient(0, base - H * .16, 0, base + H * .1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, W, H); c.drawImage(t, (v % 2) * W, (v >> 1) * H);
  }
  const t = new CanvasTexture(el); t.anisotropy = 4; return t;
}
/** Far to near by z, so they blend correctly without sorting every frame. They drift sideways, and wrap. */
export function makeClouds() {
  const g = new Group(), tex = cloudSheet(), r = rng(4242), mat = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world, ...sky, tCloud: { value: tex }, uDrift: { value: 0 } },
    vertexShader: `attribute vec4 aPos; attribute vec3 aKind; uniform float uDrift, uSide; varying vec2 vU; varying float vD, vH, vE; void main() { vec3 p = aPos.xyz; p.x = mod(p.x + uDrift * (.6 + aKind.z) - uSide + 260., 520.) - 260.; vE = smoothstep(260., 236., abs(p.x)); vec3 f = normalize(vec3(cameraPosition.x - p.x, 0., cameraPosition.z - p.z)), s = normalize(cross(vec3(0., 1., 0.), f));
      p += s * position.x * aPos.w * aKind.y + vec3(0., position.y * aPos.w * .5, 0.); vH = position.y + .5; vU = (vec2(aKind.x - 2. * floor(aKind.x / 2.), 1. - floor(aKind.x / 2.)) + uv) * .5; vec4 v = viewMatrix * vec4(p, 1.); vD = length(v.xyz); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D tCloud; uniform vec3 uCloudA, uCloudB, uCloudC, uFog; uniform float uDensity; varying vec2 vU; varying float vD, vH, vE; void main() { vec4 t = texture2D(tCloud, vU); if (t.a < .01) discard; float k = t.r / max(t.a, .001); vec3 c = mix(uCloudC, uCloudB, smoothstep(.3, .42, k)); c = mix(c, uCloudA, smoothstep(.68, .8, k)); c = mix(uCloudC, c, smoothstep(.12, .5, vH));
      float g = vD * uDensity * .8; gl_FragColor = vec4(mix(c, uFog, 1. - exp(-g * g)), t.a * vE * smoothstep(8., 34., vD)); }` });
  const zs: number[] = []; for (let z = -900; z < 30; z += 7.4) zs.push(z + r() * 5);
  for (let a = 0; a < zs.length; a += 18) { const part = zs.slice(a, a + 18), n = part.length * 2, pos = new Float32Array(n * 4), kind = new Float32Array(n * 3), geo = new InstancedBufferGeometry(), plane = new PlaneGeometry(1, 1);
    for (let i = 0; i < n; i++) { const z = part[i >> 1], far = i % 3 === 0, w = far ? 70 + r() * 60 : 34 + r() * 34; pos.set([r() * 520 - 260, (far ? -9 : -14.5) + r() * 4, z, w], i * 4); kind.set([Math.floor(r() * 4), r() < .5 ? -1 : 1, r() * .5], i * 3); }
    geo.index = plane.index; geo.setAttribute('position', plane.attributes.position); geo.setAttribute('uv', plane.attributes.uv); geo.setAttribute('aPos', new InstancedBufferAttribute(pos, 4)); geo.setAttribute('aKind', new InstancedBufferAttribute(kind, 3)); geo.instanceCount = n; const m = new Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 10 + a / 18; m.userData.near = part[part.length - 1]; g.add(m); }
  // the floor under them, so no gap shows
  const floor = new Mesh(new PlaneGeometry(2400, 2400), new ShaderMaterial({ uniforms: { ...world, ...sky }, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform vec3 uCloudC, uCloudB, uFog, uHor; uniform float uDensity, uSide; varying vec3 vW; void main() { float g = distance(cameraPosition, vW) * uDensity * .9; vec3 c = mix(mix(uCloudC, uCloudB, .35 + .3 * sin((vW.x + uSide) * .06) * sin(vW.z * .05)), uFog, 1. - exp(-g * g)); c = mix(c, uHor, smoothstep(160., 620., distance(cameraPosition, vW))); gl_FragColor = vec4(c, 1.); }' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -19; g.add(floor);
  return { group: g, drift: mat.uniforms.uDrift, floor };
}

/** Thin streaks of wind that pass the camera: what tells the eye it is flying. */
export function makeWind() {
  const n = 80, r = rng(9), p = new Float32Array(n * 4), geo = new InstancedBufferGeometry(), plane = new PlaneGeometry(1, 1); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 6 + r() * 24; p.set([Math.cos(a) * d, Math.sin(a) * d * .7 + 2, r(), .5 + r()], i * 4); }
  geo.index = plane.index; geo.setAttribute('position', plane.attributes.position); geo.setAttribute('uv', plane.attributes.uv); geo.setAttribute('aPos', new InstancedBufferAttribute(p, 4)); geo.instanceCount = n;
  const u = { uRun: { value: 0 }, uYaw: { value: 0 }, uAt: { value: new Vector3() }, uAmt: { value: .3 } }, m = new Mesh(geo, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: u,
    vertexShader: 'attribute vec4 aPos; uniform float uRun, uYaw; uniform vec3 uAt; varying vec2 vU; varying float vF, vF2; void main() { float t = fract(aPos.z + uRun * aPos.w) * 2. - 1.; vec3 d = vec3(cos(uYaw), 0., -sin(uYaw)), s = vec3(sin(uYaw), 0., cos(uYaw)), c = uAt + d * t * 55. + vec3(0., aPos.y, 0.) + s * aPos.x, v = normalize(cameraPosition - c), k = normalize(cross(d, v)); vec3 p = c + d * position.x * 13. * aPos.w + k * position.y * .035; vU = uv; vF = 1. - abs(t); vF2 = smoothstep(3., 12., distance(cameraPosition, c)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: 'uniform float uAmt; varying vec2 vU; varying float vF, vF2; void main() { gl_FragColor = vec4(vec3(1.), sin(vU.x * 3.1416) * smoothstep(0., .4, vF) * uAmt * vF2); }' })); m.frustumCulled = false; m.renderOrder = 200; return { mesh: m, u };
}
