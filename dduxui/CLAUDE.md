# DDUXUI

A self-contained app inside the OpenDesign fork. It reads `../design-templates`, `../plugins/_official/examples` and `../design-systems` and never writes to them. It is not part of the pnpm workspace: use npm here, and leave upstream files alone so the fork keeps merging cleanly.

- `server/` Node 24 runs the TypeScript directly: erasable syntax only, `.ts` in imports. No framework. `index.ts` holds every route.
- `shared/tokens.ts` token names, colour maths, mapping a template's own variables to theme roles, token writers. Used by server and browser.
- `src/` Vue 3 with plain CSS. `store.ts` app state, `sim.ts` Simulator state, `ui/Frame.vue` the live preview, `ui/Planet.vue` the home shader.
- `src/landing/` the front page's 3D flight (three.js, loaded only there): `toon.ts` cel shading, `pilot.ts` the character, `sky.ts`, `places.ts`, `stage.ts` camera path, time of day and rendering, `sound.ts` the synthesised soundtracks (add one to `TUNES`; set `level` so its loudness matches the others), `mood.ts` a template's colours read from its thumbnail. `pages/Landing.vue` serves both `/` (the tour) and `/show/:id` (one template) with the same scene; the live template is an iframe behind the canvas, seen through a hole in the 3D screen and placed by a matrix every frame (`glue`). At stop 1 every template hangs on an endless curved river (`makeGallery` in `places.ts`): the camera stays, and `st.side` moves the pictures, clouds, city and decks past it, so there is nothing to fly back from. No model, texture or audio files. `public/landing.webp` is the still shown while it loads or without WebGL.
- `catalog/` groups with Thai names (`groups.json`), crew (`crew.json`, `crew/*.md`), rendered thumbnails.
- `data/` the user's database, drafts and backups. Never commit it, never delete it.

Rules
- Everything the user reads is Thai: plain words, no ครับ/ค่ะ, a space between Thai and English.
- Previews are untrusted: keep `sandbox` without `allow-same-origin` on the iframe and in the response header. Themes travel by postMessage (`server/bridge.ts`).
- The server has no sign-in. Keep 127.0.0.1, the Host allow-list and the `x-dduxui` header check.
- AI tools only read, or add things inside `data/`. `runner.decide` is the only path from a proposal to a project file, and it runs once.
- Smoothness: animate transform and opacity only, no backdrop-filter, no layout work in pointer handlers, thumbnails instead of live iframes in lists. The planet runs only on the home page, the 3D scene only on the landing page; both lower their resolution before they drop frames. Everything honours the motion switch (`data-motion`), which is on by default whatever Windows says: this user's Windows has animation effects off, so test with `reducedMotion: null`, not Playwright's default, and never rely on the browser's own smooth scrolling.
- Sound: only on the landing page, only after a click or key, always with a visible stop button; the choice is remembered.
- Orange is for actions, ice blue for data and selection.

Check with `npm run typecheck`, `npm test`, `npm run build`, then look at the page.
