<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { active, api, boot, drop, motionWant, oops, s, toasts, tokensOf, useStandard } from './store';
import { hexOf } from '../shared/tokens.ts';
import Icon from './ui/Icon.vue';
import Palette from './ui/Palette.vue';
const route = useRoute(), palette = ref(false), menu = ref(''), nav = ref<HTMLElement>(), ink = ref({ x: 0, w: 0 });
const NAV = [['/home', 'หน้าหลัก', 'home'], ['/catalog', 'คลัง Template', 'grid'], ['/themes', 'ธีม', 'drop'], ['/simulate', 'จำลอง', 'sim'], ['/export', 'ส่งออก', 'launch'], ['/crew', 'ทีม AI', 'crew']];
const here = (to: string) => route.path.startsWith(to);
const mark = () => nextTick(() => { const el = nav.value?.querySelector<HTMLElement>('[aria-current]'); ink.value = el ? { x: el.offsetLeft, w: el.offsetWidth } : { ...ink.value, w: 0 }; });
watch(() => [route.path, s.ready], mark, { immediate: true, flush: 'post' });
const swatch = (x: any) => { const t = tokensOf(x); return ['bg', 'surface', 'fg', 'accent'].map((k) => hexOf(t[k], t) || t[k]); };
const engine = computed(() => { const e = s.engine; return !e?.checked && !e?.use ? { ok: false, text: 'กำลังตรวจ AI' } : e.use === 'claude-code' ? { ok: true, text: `Claude Code ${e.claudeCode.version}` } : e.use === 'api' ? { ok: true, text: `Claude API ${e.model}` } : { ok: false, text: 'ยังไม่มี AI พร้อมใช้' }; });
async function set(b: object) { try { s.engine = await api('/settings', b); } catch (e) { oops(e); } }
async function recheck() { try { s.engine = await api('/engine'); } catch (e) { oops(e); } }
const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.value = !palette.value; } if (e.key === 'Escape') menu.value = ''; };
const away = (e: PointerEvent) => { if (menu.value && !(e.target as Element).closest('.pop, .popbtn')) menu.value = ''; };
onMounted(() => { addEventListener('keydown', key); addEventListener('pointerdown', away); addEventListener('resize', mark); void document.fonts.ready.then(mark); }); onBeforeUnmount(() => { removeEventListener('keydown', key); removeEventListener('pointerdown', away); removeEventListener('resize', mark); });
watch(() => route.path, () => { menu.value = ''; });
</script>
<template>
  <a class="skip" href="#main" @click.prevent="($refs.main as HTMLElement).focus()">ข้ามไปเนื้อหา</a>
  <header v-if="!route.meta.bare" class="bar">
    <RouterLink to="/home" class="brand" aria-label="DDUXUI หน้าหลัก"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="16" cy="16" r="5.500" fill="var(--sun)" /><ellipse class="ring" cx="16" cy="16" rx="13" ry="4.600" fill="none" stroke="var(--ice)" stroke-width="1.900" transform="rotate(-24 16 16)" /></svg><b>DDUXUI</b></RouterLink>
    <nav ref="nav" aria-label="เมนูหลัก"><i class="ink" :style="{ transform: `translateX(${ink.x}px) scaleX(${ink.w})` }" /><RouterLink v-for="[to, label, icon] in NAV" :key="to" :to="to" :aria-current="here(to) ? 'page' : undefined"><Icon :name="icon" :size="20" /><span>{{ label }}</span><i v-if="to === '/crew' && s.running.length" class="live" title="ทีมกำลังทำงาน" /></RouterLink></nav>
    <div v-if="s.ready" class="side">
      <button class="kbd" aria-label="ค้นหาทั้งระบบ" @click="palette = true"><Icon name="search" /><span class="mono">Ctrl K</span></button>
      <button class="popbtn std" :aria-expanded="menu === 'std'" @click="menu = menu === 'std' ? '' : 'std'"><span class="sw"><i v-for="(c, i) in swatch(active)" :key="i" :style="{ background: c }" /></span><span class="nm">{{ active.name }}</span><Icon name="down" :size="15" /></button>
      <button class="popbtn gear" :aria-expanded="menu === 'set'" aria-label="การตั้งค่า" @click="menu = menu === 'set' ? '' : 'set'"><Icon name="gear" /><i class="dot" :class="{ ok: engine.ok }" /></button>
      <Transition name="fade"><div v-if="menu === 'std'" class="pop"><p class="dim small">ชุดมาตรฐานที่ใช้อยู่</p><button v-for="x in s.standards" :key="x.id" class="opt" :aria-pressed="x.id === s.active" @click="useStandard(x.id); menu = ''"><span class="sw"><i v-for="(c, i) in swatch(x)" :key="i" :style="{ background: c }" /></span><span class="nm">{{ x.name }}</span><Icon v-if="x.id === s.active" name="check" /></button><RouterLink to="/standard" class="btn quiet" @click="menu = ''">จัดการชุดมาตรฐาน</RouterLink></div></Transition>
      <Transition name="fade"><div v-if="menu === 'set' && s.engine" class="pop wide"><p class="now"><i class="dot" :class="{ ok: engine.ok }" />{{ engine.text }}<button class="lnk small" @click="recheck">ตรวจอีกครั้ง</button></p>
        <label class="field"><span>AI ที่ใช้</span><select class="input" :value="s.engine.want" @change="set({ engine: ($event.target as HTMLSelectElement).value })"><option value="auto">เลือกให้อัตโนมัติ</option><option value="claude-code">Claude Code บนเครื่องนี้</option><option value="api">Claude API</option></select></label>
        <p v-if="!s.engine.api" class="dim small">Claude API ใช้ได้เมื่อใส่ ANTHROPIC_API_KEY ในไฟล์ .env.local แล้วเปิดระบบใหม่</p>
        <label class="field"><span>ภาพเคลื่อนไหว</span><select v-model="motionWant" class="input"><option value="auto">ตามการตั้งค่าของเครื่อง</option><option value="on">เปิด</option><option value="off">ปิด</option></select></label><RouterLink to="/" class="btn quiet" @click="menu = ''">เปิดหน้าเปิดตัว</RouterLink><p class="dim small num">DDUXUI {{ s.version }}</p></div></Transition>
    </div>
  </header>
  <main id="main" ref="main" tabindex="-1" :class="{ bare: route.meta.bare }">
    <div v-if="s.lost && !s.ready" class="empty"><h2>เชื่อมต่อระบบไม่ได้</h2><p>{{ s.lost }}</p><button class="btn go" @click="boot">ลองอีกครั้ง</button></div>
    <div v-else-if="!s.ready" class="boot" role="status"><i /><span class="sr">กำลังโหลด</span></div>
    <RouterView v-else />
  </main>
  <Palette v-if="palette && s.ready" @close="palette = false" />
  <TransitionGroup name="fade" tag="div" class="toasts" role="status"><div v-for="t in toasts" :key="t.id" class="toast" :class="{ bad: t.bad }"><span>{{ t.text }}</span><button v-if="t.go" class="lnk" @click="t.go.run(); drop(t.id)">{{ t.go.label }}</button><button class="tx" aria-label="ปิดข้อความ" @click="drop(t.id)"><Icon name="x" :size="16" /></button></div></TransitionGroup>
</template>
<style scoped>
.skip { position: fixed; left: 12px; top: -60px; z-index: 60; background: var(--sun); color: var(--on-sun); padding: 10px 16px; border-radius: 8px; } .skip:focus { top: 10px; } main { outline: 0; padding-top: var(--bar); } main.bare { padding-top: 0; }
.bar { position: fixed; inset: 0 0 auto; height: var(--bar); z-index: 40; display: flex; align-items: center; gap: 28px; padding: 0 var(--pad); background: var(--void); border-bottom: 1px solid var(--line); view-transition-name: bar; }
.brand { display: flex; align-items: center; gap: 9px; color: var(--text); text-decoration: none; font: 700 1.1875rem var(--display); letter-spacing: .04em; } .ring { transform-box: fill-box; transition: transform .5s var(--out); } @media (hover: hover) { .brand:hover .ring { transform: rotate(156deg); transform-origin: center; } }
nav { position: relative; display: flex; height: 100%; flex: 1; } nav a { position: relative; display: flex; align-items: center; gap: 8px; padding: 0 14px; color: var(--dim); text-decoration: none; transition: color .16s; white-space: nowrap; } nav a svg { display: none; } nav a[aria-current] { color: var(--text); } nav a:focus-visible { outline-offset: -4px; } .ink { position: absolute; left: 0; bottom: -1px; width: 1px; height: 2px; background: var(--sun); transform-origin: 0 0; transition: transform .24s var(--out); } .live { width: 8px; height: 8px; border-radius: 50%; background: var(--sun); animation: blink 1.4s infinite; }
.side { position: relative; display: flex; align-items: center; gap: 6px; } .side > button { min-height: 44px; padding: 0 10px; border-radius: 9px; display: flex; align-items: center; gap: 9px; color: var(--dim); transition: background-color .16s, color .16s; } .std .nm { color: var(--text); max-width: 150px; } .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gear { position: relative; } .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--warn); flex: none; } .dot.ok { background: var(--good); } .gear .dot { position: absolute; right: 6px; top: 9px; box-shadow: 0 0 0 2px var(--void); }
.pop { position: absolute; right: 0; top: calc(100% + 6px); width: 300px; padding: 14px; display: grid; gap: 8px; background: var(--hull-2); border: 1px solid var(--line-2); border-radius: 12px; } .pop.wide { width: 330px; gap: 14px; } .opt { display: flex; align-items: center; gap: 11px; min-height: 44px; padding: 0 8px; border-radius: 8px; } .opt .nm { flex: 1; } .now { display: flex; align-items: center; gap: 9px; } .now .lnk { margin-left: auto; } .lnk { color: var(--ice); text-decoration: underline; text-underline-offset: 3px; min-height: 32px; white-space: nowrap; }
@media (hover: hover) { nav a:hover { color: var(--text); } .side > button:hover, .opt:hover { background: var(--hull-3); color: var(--text); } }
.boot { min-height: 60vh; display: grid; place-items: center; } .boot i { width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--line-2); border-top-color: var(--sun); animation: spin .9s linear infinite; }
.toasts { position: fixed; right: 20px; top: calc(var(--bar) + 14px); z-index: 70; display: grid; gap: 10px; justify-items: end; } .toast { display: flex; align-items: center; gap: 14px; max-width: min(440px, calc(100vw - 32px)); padding: 8px 8px 8px 18px; background: var(--hull-3); border: 1px solid var(--line-2); border-radius: 10px; } .toast.bad { background: #46192a; border-color: #7d3148; } .tx { width: 34px; height: 34px; display: grid; place-items: center; color: var(--dim); }
@media (max-width: 1180px) { .kbd .mono { display: none; } nav a { padding: 0 10px; } .bar { gap: 16px; } .std .nm { display: none; } }
@media (max-width: 860px) { .bar { justify-content: space-between; } nav { position: fixed; inset: auto 0 0; height: calc(62px + env(safe-area-inset-bottom)); padding-bottom: env(safe-area-inset-bottom); background: var(--void); border-top: 1px solid var(--line); } nav a { flex: 1; min-width: 0; flex-direction: column; justify-content: center; gap: 2px; padding: 0; font-size: .75rem; } nav a svg { display: block; } nav a[aria-current] svg { color: var(--sun); } .ink { display: none; } .live { position: absolute; top: 8px; right: 26%; } .toasts { right: 16px; } .pop { max-width: calc(100vw - 32px); } }
</style>
