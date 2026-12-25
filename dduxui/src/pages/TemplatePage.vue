<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { active, activeTokens, api, download, FIT, fileId, groupOf, has, kb, KIND, oops, s, say, templateOf, toggleTemplate } from '../store';
import { sim } from '../sim';
import { themeCss } from '../../shared/tokens.ts';
import Card from '../ui/Card.vue'; import Frame from '../ui/Frame.vue'; import Icon from '../ui/Icon.vue'; import Md from '../ui/Md.vue';
const route = useRoute(), router = useRouter(), id = computed(() => String(route.params.id)), t = computed(() => templateOf(id.value)), themed = ref(false), guide = ref(''), busy = ref(false), frame = ref<InstanceType<typeof Frame>>();
const css = computed(() => (t.value && themed.value ? themeCss(activeTokens.value, t.value.map) : '')), g = computed(() => groupOf(t.value?.group || '')), more = computed(() => { const l = s.templates.filter((x) => x.group === t.value?.group && x.id !== id.value), i = s.templates.filter((x) => x.group === t.value?.group).findIndex((x) => x.id === id.value); return [...l.slice(Math.max(0, i)), ...l].filter((x, k, a) => a.indexOf(x) === k).slice(0, 4); });
watch(id, async (v) => { guide.value = ''; themed.value = false; if (v && t.value?.guide) try { const r = await api(`/templates/${encodeURIComponent(fileId(v))}/guide`); if (v === id.value) guide.value = r.text; } catch { /* the page works without its guide */ } }, { immediate: true });
async function get() { busy.value = true; try { say(`ดาวน์โหลด ${await download('/export/template', { template: id.value, standard: s.active })} แล้ว`); } catch (e) { oops(e); } busy.value = false; }
function open() { sim.template = id.value; void router.push('/simulate'); }
async function erase() { if (!confirm(`ลบแบบร่าง ${t.value!.title} ถาวร กู้คืนไม่ได้`)) return; try { await api(`/drafts/${id.value.replace('draft:', '')}`, undefined, 'DELETE'); void router.replace('/catalog'); } catch (e) { oops(e); } }
</script>
<template>
  <div v-if="t" class="page">
    <RouterLink class="up" :to="{ path: '/catalog', query: { group: t.group } }"><Icon name="back" />{{ g.label }}</RouterLink>
    <div class="cols">
      <div class="stage"><div class="view" :class="{ phone: t.platform === 'mobile' }"><Frame ref="frame" :key="t.id" :t="t" :css="css" :w="t.platform === 'mobile' ? 480 : 1360" :h="t.platform === 'mobile' ? 900 : 850" :max-h="t.platform === 'mobile' ? 680 : undefined" @link="say('ลิงก์ในตัวอย่างไม่พาออกไปหน้าอื่น')" /></div>
        <div class="row under"><div v-if="t.fit !== 'own'" class="seg" role="group" aria-label="สีของตัวอย่าง"><button :aria-pressed="!themed" @click="themed = false">สีเดิม</button><button :aria-pressed="themed" @click="themed = true">{{ active.name }}</button></div><span v-else class="dim small">แบบนี้กำหนดสีไว้ในตัว จึงไม่เปลี่ยนตามธีม</span>
          <div v-if="t.kind === 'deck'" class="row r"><button class="btn icon quiet" aria-label="สไลด์ก่อนหน้า" @click="frame?.key('ArrowLeft')"><Icon name="back" /></button><button class="btn icon quiet" aria-label="สไลด์ถัดไป" @click="frame?.key('ArrowRight')"><Icon name="next" /></button></div></div></div>
      <div class="info"><h1>{{ t.title }}</h1><p class="use">{{ t.use }}</p>
        <div class="acts"><button class="btn go" @click="open"><Icon name="sim" />ลองในโหมดจำลอง</button><button class="btn" :class="{ on: has(t.id) }" :aria-pressed="has(t.id)" @click="toggleTemplate(t)"><Icon :name="has(t.id) ? 'check' : 'plus'" />{{ has(t.id) ? 'อยู่ในชุดแล้ว' : 'เพิ่มเข้าชุดมาตรฐาน' }}</button><button class="btn quiet" :disabled="busy" @click="get"><Icon name="download" />ดาวน์โหลดพร้อมธีม</button><RouterLink class="btn quiet" :to="{ path: '/crew', query: { q: `ปรับ template \`${t.id}\` ให้เหมาะกับงานของฉัน: ` } }"><Icon name="crew" />ให้ทีม AI ปรับให้</RouterLink><RouterLink v-if="!t.draft" class="btn quiet" :to="`/show/${encodeURIComponent(t.id)}`"><Icon name="launch" />ดูหน้า Landing ของแบบนี้</RouterLink></div>
        <dl><div><dt>กลุ่ม</dt><dd>{{ g.label }}</dd></div><div><dt>ชนิด</dt><dd>{{ KIND[t.kind] }}{{ t.platform === 'mobile' ? ' มือถือ' : '' }}</dd></div><div><dt>ธีม</dt><dd>{{ FIT[t.fit] }}</dd></div><div><dt>ขนาดหน้า</dt><dd class="num">{{ kb(t.bytes) }}</dd></div><div><dt>อินเทอร์เน็ต</dt><dd>{{ t.online ? 'ต้องใช้ โหลดฟอนต์หรือสคริปต์จากภายนอก' : 'ไม่ต้องใช้' }}</dd></div><div><dt>รหัส</dt><dd class="mono">{{ t.id }}</dd></div></dl><button v-if="t.draft" class="btn quiet bad" @click="erase"><Icon name="trash" />ลบแบบร่าง</button></div>
    </div>
    <details v-if="guide" class="panel guide"><summary>คู่มือของ template นี้<span class="dim small">ภาษาอังกฤษ</span></summary><Md :text="guide" /></details>
    <section v-if="more.length"><h2>แบบอื่นในกลุ่มนี้</h2><div class="grid"><Card v-for="x in more" :key="x.id" :t="x" /></div></section>
  </div>
  <div v-else class="empty"><h2>ไม่พบ template นี้</h2><RouterLink class="btn go" to="/catalog">กลับไปคลัง</RouterLink></div>
</template>
<style scoped>
.up { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--dim); text-decoration: none; margin: -12px 0 8px -4px; } .up:hover { color: var(--text); } .cols { display: grid; grid-template-columns: minmax(0, 1fr) 350px; gap: 36px; align-items: start; } .view { view-transition-name: pod; border-radius: 10px; } .phone { background: var(--hull); padding: 20px; border: 1px solid var(--line); } .under { margin-top: 14px; min-height: 46px; } .r { margin-left: auto; } .use { color: var(--dim); font-size: 1.0625rem; margin: 6px 0 22px; } h1 { font-size: 1.75rem; } .acts { display: grid; gap: 10px; } dl { margin: 24px 0; } dl div { display: grid; grid-template-columns: 104px 1fr; gap: 12px; padding: 9px 0; border-top: 1px solid var(--line); } dt { color: var(--dim); } dd { overflow-wrap: anywhere; } .guide { margin-top: 32px; } summary { padding: 16px 20px; cursor: pointer; font: 600 1.0625rem var(--display); } summary span { margin-left: 10px; font-family: var(--body); font-weight: 400; } .guide .md { padding: 0 20px 24px; max-width: 80ch; } section { margin-top: 48px; } section h2 { margin-bottom: 18px; }
@media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); gap: 22px; } }
</style>
