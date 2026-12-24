<script setup lang="ts">
/* The planet behind the home page, drawn on the GPU at half size and 30 frames a second. If the computer cannot keep up it drops the resolution, then holds a still picture. */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { motion } from '../store';
const c = ref<HTMLCanvasElement>(), ok = ref(false);
const FRAG = `precision highp float;uniform vec2 r;uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
float stars(vec2 p,float g){vec2 i=floor(p*g),f=fract(p*g)-.5;float k=h(i);vec2 o=(vec2(h(i+3.1),h(i+7.7))-.5)*.7;return step(.93,k)*smoothstep(.09,.0,length(f-o))*max(.15,.5+.5*sin(t*(.4+k)+k*60.));}
void main(){vec2 u=(gl_FragCoord.xy-.5*r)/r.y;float wide=min(1.,r.x/r.y/1.5);
vec2 C=vec2(0.,-1.90);float R=1.62;vec2 p=u-C;float d=length(p)-R;
vec3 col=mix(vec3(.036,.031,.090),vec3(.075,.056,.175),smoothstep(.6,-.45,u.y));
float a=.30*wide;vec2 S=C+R*vec2(sin(a),cos(a));float sd=length(u-S);
if(d>0.){float neb=fbm(u*1.7+vec2(t*.004,2.));col+=vec3(.13,.06,.20)*smoothstep(.42,.85,neb)*.55;
col+=vec3(.86,.88,1.)*(stars(u,22.)+.6*stars(u+3.3,41.))*smoothstep(-.35,.1,u.y)*.8;
col+=vec3(.27,.31,.95)*exp(-d*10.)*.42;col+=vec3(1.,.48,.17)*exp(-d*13.)*exp(-sd*1.9)*1.05;col+=vec3(1.,.72,.45)*exp(-sd*15.)*.95;
}else{float z=sqrt(max(R*R-dot(p,p),0.));vec3 q=vec3(p,z)/R;vec2 g=vec2(atan(q.x,q.z)+t*.006,asin(q.y));
float land=smoothstep(.46,.62,fbm(g*7.));col=mix(vec3(.030,.027,.082),vec3(.058,.047,.125),land);
float city=pow(n(g*150.),9.)*smoothstep(.5,.75,n(g*20.))*land;col+=vec3(1.,.62,.30)*city*2.2;
col+=vec3(.26,.30,.9)*exp(d*26.)*.40+vec3(1.,.5,.2)*exp(d*30.)*exp(-sd*1.7)*1.1+vec3(1.,.55,.25)*exp(-sd*9.)*.35;}
col+=(h(gl_FragCoord.xy+fract(t))-.5)/200.;gl_FragColor=vec4(col,1.);}`;
let gl: WebGLRenderingContext | null = null, raf = 0, q = .5, uT: WebGLUniformLocation | null, uR: WebGLUniformLocation | null, last = 0, seen = 0, slow = 0, frozen = false, ro: ResizeObserver | undefined; const born = performance.now();
function size() { const el = c.value!, w = Math.round(el.clientWidth * q), h = Math.round(el.clientHeight * q); if (el.width !== w || el.height !== h) { el.width = w; el.height = h; gl!.viewport(0, 0, w, h); } }
function draw(now: number) { size(); gl!.uniform2f(uR, c.value!.width, c.value!.height); gl!.uniform1f(uT, (now - born) / 1000 + 20); gl!.drawArrays(gl!.TRIANGLES, 0, 3); }
let prev = 0;
function tick(now: number) {
  raf = requestAnimationFrame(tick); const gap = now - prev; prev = now;
  if (gap < 250) { seen++; if (gap > 26) slow++; if (seen >= 60) { if (slow > 20) { if (q > .3) q = .28; else { frozen = true; stop(); return; } } seen = slow = 0; } }
  if (now - last < 32) return; last = now; draw(now);
}
const start = () => { if (gl && !raf && !frozen && motion.value && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(tick); } };
const stop = () => { cancelAnimationFrame(raf); raf = 0; };
const seenPage = () => { if (document.hidden) stop(); else start(); };
onMounted(() => {
  gl = c.value!.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return;
  const sh = (type: number, src: string) => { const s = gl!.createShader(type)!; gl!.shaderSource(s, src); gl!.compileShader(s); return s; };
  const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  uT = gl.getUniformLocation(pr, 't'); uR = gl.getUniformLocation(pr, 'r'); draw(performance.now()); ok.value = true; start();
  document.addEventListener('visibilitychange', seenPage); ro = new ResizeObserver(() => { if (gl) draw(performance.now()); }); ro.observe(c.value!);
});
watch(motion, (v) => (v ? start() : stop()));
onBeforeUnmount(() => { stop(); ro?.disconnect(); document.removeEventListener('visibilitychange', seenPage); gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; });
</script>
<template><div class="sky" aria-hidden="true"><canvas ref="c" :class="{ ok }" /></div></template>
<style scoped>
.sky { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(60% 40% at 62% 88%, rgba(255, 140, 60, .35), transparent 70%), linear-gradient(#0a0918, #15112d); } canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity .6s; } canvas.ok { opacity: 1; }
</style>
