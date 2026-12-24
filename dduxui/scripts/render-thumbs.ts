/* Renders one small still per template into catalog/thumbs, so the catalogue never has to run 200 live pages.
   Start the server first, then: npm run thumbs            (only the missing ones)
                                 npm run thumbs -- --all   (everything)   or template ids to redo
   --wait=6000 gives pages with a long intro more time */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { fileId, templates } from '../server/catalog.ts';
import { PORT, THUMBS } from '../server/env.ts';

const args = process.argv.slice(2), every = args.includes('--all'), wait = Number(args.find((a) => a.startsWith('--wait='))?.slice(7)) || 0, only = args.filter((a) => !a.startsWith('--'));
fs.mkdirSync(THUMBS, { recursive: true });
const out = (id: string) => path.join(THUMBS, `${fileId(id)}.webp`);
const queue = [...templates.values()].filter((t) => (only.length ? only.includes(t.id) : every || !fs.existsSync(out(t.id))));
const total = queue.length, failed: string[] = [];
const browser = await chromium.launch({ channel: process.env.DDUX_BROWSER || 'msedge', args: ['--enable-unsafe-swiftshader', '--hide-scrollbars'] });
async function worker() {
  for (let t = queue.shift(); t; t = queue.shift()) {
    const phone = t.platform === 'mobile', size = phone ? { width: 480, height: 900 } : { width: 1280, height: 800 };
    const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 }), page = await ctx.newPage();
    try {
      await page.goto(`http://127.0.0.1:${PORT}/t/${fileId(t.id)}/${t.entry}`, { waitUntil: 'load', timeout: 15_000 }).catch(() => {}); // a slow web font should not cost the picture
      await page.waitForTimeout(wait || (t.group === 'webgl' || t.group === 'motion' ? 3200 : 1100));
      const cdp = await ctx.newCDPSession(page);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 72, clip: { x: 0, y: 0, ...size, scale: (phone ? 300 : 560) / size.width } });
      fs.writeFileSync(out(t.id), Buffer.from(shot.data, 'base64'));
    } catch (e) { failed.push(`${t.id}: ${(e as Error).message.split('\n')[0]}`); }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
console.log(`${total - failed.length}/${total} thumbnails${failed.length ? `\n${failed.join('\n')}` : ''}`);
if (failed.length) process.exitCode = 1;
