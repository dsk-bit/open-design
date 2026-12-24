# DDUXUI

A self-contained app inside the OpenDesign fork. It reads `../design-templates`, `../plugins/_official/examples` and `../design-systems` and never writes to them. It is not part of the pnpm workspace: use npm here, and leave upstream files alone so the fork keeps merging cleanly.

- `server/` Node 24 runs the TypeScript directly: erasable syntax only, `.ts` in imports. No framework. `index.ts` holds every route.
- `shared/tokens.ts` token names, colour maths, mapping a template's own variables to theme roles, token writers. Used by server and browser.
- `src/` Vue 3 with plain CSS. `store.ts` app state, `sim.ts` Simulator state, `ui/Frame.vue` the live preview, `ui/Planet.vue` the home shader.
- `catalog/` groups with Thai names (`groups.json`), crew (`crew.json`, `crew/*.md`), rendered thumbnails.
- `data/` the user's database, drafts and backups. Never commit it, never delete it.

Rules
- Everything the user reads is Thai: plain words, no ครับ/ค่ะ, a space between Thai and English.
- Previews are untrusted: keep `sandbox` without `allow-same-origin` on the iframe and in the response header. Themes travel by postMessage (`server/bridge.ts`).
- The server has no sign-in. Keep 127.0.0.1, the Host allow-list and the `x-dduxui` header check.
- AI tools only read, or add things inside `data/`. `runner.decide` is the only path from a proposal to a project file, and it runs once.
- Smoothness: animate transform and opacity only, no backdrop-filter, no layout work in pointer handlers, thumbnails instead of live iframes in lists. The planet runs only on the home page. Everything honours the motion switch (`data-motion`).
- Orange is for actions, ice blue for data and selection.

Check with `npm run typecheck`, `npm test`, `npm run build`, then look at the page.
