import { createApp, nextTick } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import '@fontsource/chakra-petch/500.css'; import '@fontsource/chakra-petch/600.css'; import '@fontsource/chakra-petch/700.css';
import '@fontsource/ibm-plex-sans-thai/400.css'; import '@fontsource/ibm-plex-sans-thai/500.css'; import '@fontsource/ibm-plex-sans-thai/600.css';
import './base.css';
import App from './App.vue';
import Home from './pages/Home.vue';
import { boot, listen, motion } from './store';

const router = createRouter({
  history: createWebHashHistory(), scrollBehavior: (to, from, saved) => saved || (to.path === from.path ? false : { top: 0 }),
  routes: [
    { path: '/', component: Home, meta: { title: 'หน้าหลัก' } },
    { path: '/catalog', component: () => import('./pages/Catalog.vue'), meta: { title: 'คลัง Template' } },
    { path: '/catalog/:id', component: () => import('./pages/TemplatePage.vue'), meta: { title: 'Template' } },
    { path: '/themes', component: () => import('./pages/Themes.vue'), meta: { title: 'ธีม' } },
    { path: '/themes/:id', component: () => import('./pages/ThemePage.vue'), meta: { title: 'ธีม' } },
    { path: '/simulate', component: () => import('./pages/Simulate.vue'), meta: { title: 'จำลอง', wide: true } },
    { path: '/standard', component: () => import('./pages/StandardPage.vue'), meta: { title: 'ชุดมาตรฐาน' } },
    { path: '/export', component: () => import('./pages/Export.vue'), meta: { title: 'ส่งออก' } },
    { path: '/crew/:id?', component: () => import('./pages/Crew.vue'), meta: { title: 'ทีม AI', wide: true } },
    { path: '/:rest(.*)', redirect: '/' },
  ],
});
// Page changes cross-fade through the browser's own view transition: it animates two still pictures, so a heavy page cannot make it stutter
let finish: (() => void) | null = null;
router.beforeResolve((to, from) => {
  if (!motion.value || !document.startViewTransition || !from.matched.length || to.path === from.path || (to.path.startsWith('/crew') && from.path.startsWith('/crew'))) return;
  return new Promise<void>((go) => { document.startViewTransition(() => new Promise<void>((done) => { finish = done; go(); setTimeout(done, 400); })); });
});
router.afterEach((to) => { document.title = to.path === '/' ? 'DDUXUI' : `${to.meta.title} · DDUXUI`; void nextTick(() => { finish?.(); finish = null; }); });
void boot().then(listen);
createApp(App).use(router).mount('#app');
