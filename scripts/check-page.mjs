// Opens a project's demo and architecture pages, in French and English, on a computer and on phones, and reports what is broken.
// Usage: npm run dev, then  npm i --no-save puppeteer-core@23 && node scripts/check-page.mjs <slug> [port]
// It does not play the demo: scripts/capture-<name>.mjs does. The full-page screenshots go to .captures/check/<slug>/.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const slug = process.argv[2], port = process.argv[3] ?? '4321';
if (!slug) { console.error('Usage: node scripts/check-page.mjs <slug> [port]'); process.exit(2); }
const OUT = `./.captures/check/${slug}/`;
mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage(); // one tab only: screenshots of background tabs hang
let errors = [], failed = 0;
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });

for (const [view, width, height] of [['pc', 1440, 900], ['laptop', 1100, 700], ['phone', 390, 844], ['small', 360, 640]]) {
  const phone = width < 1024;
  await page.setViewport({ width, height, isMobile: phone, hasTouch: phone });
  for (const lang of ['fr', 'en']) for (const kind of ['demo', 'architecture']) {
    errors = [];
    const path = `${lang === 'en' ? '/en' : ''}/projets/${slug}/${kind === 'demo' ? '' : 'architecture/'}`;
    const response = await page.goto(`http://localhost:${port}${path}`, { waitUntil: 'load' });
    if (kind === 'demo' && !phone) await page.waitForFunction(() => document.querySelector('.desktop astro-island:not([ssr])') !== null, { timeout: 8000 }).catch(() => {});
    // every section and picture visible at once, so that all of them can be measured
    await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important; } *, ::before, ::after { animation: none !important; transition: none !important; } .reveal { opacity: 1 !important; transform: none !important; }' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter(i => i.getClientRects().length).map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
    });
    const found = await page.evaluate((kind, phone) => {
      const out = [];
      const box = e => e.getBoundingClientRect();
      const extra = document.documentElement.scrollWidth - innerWidth;
      if (extra > 0) out.push(`page ${extra}px too wide`);
      for (const i of document.images) if (i.getClientRects().length && !i.naturalWidth) out.push(`broken picture ${i.src}`);
      if (kind === 'demo') {
        const ready = !!document.querySelector('.desktop astro-island:not([ssr])');
        if (!phone && !ready) out.push('the demo did not start');
        if (phone && ready) out.push('the demo is loaded on a phone');
        if (phone && !document.querySelectorAll('.gallery .shot').length) out.push('no screenshot gallery');
      } else {
        // overview: an arrow label hidden by a box, or a text wider than its box
        const nodes = [...document.querySelectorAll('.overview .node')].map(n => ({ n, r: box(n.querySelector('rect')) }));
        for (const t of document.querySelectorAll('.overview .lbl text')) {
          const a = box(t);
          if (nodes.some(({ r }) => a.left < r.right - 1 && a.right > r.left + 1 && a.top < r.bottom - 1 && a.bottom > r.top + 1)) out.push(`arrow label under a box: ${t.textContent}`);
        }
        for (const { n, r } of nodes) for (const t of n.querySelectorAll('text')) if (box(t).right > r.right + 1) out.push(`text wider than its box: ${t.textContent}`);
      }
      return out;
    }, kind, phone);
    if (kind === 'architecture' && !phone) {
      // the diagrams are one section at a time: open each from the menu
      const count = await page.$$eval('.menu a', a => a.length);
      for (let i = 0; i < count; i++) found.push(...await page.evaluate(i => {
        document.querySelectorAll('.menu a')[i].click();
        return [...document.querySelectorAll('.mermaid foreignObject')].filter(f => f.getClientRects().length && f.firstElementChild
          && f.firstElementChild.getBoundingClientRect().width > f.getBoundingClientRect().width + 2).map(f => `cut diagram text: ${f.textContent.trim()}`);
      }, i));
      if (count) await page.evaluate(() => document.querySelector('.menu a').click());
    }
    if (response.status() !== 200) found.unshift(`HTTP ${response.status()}`);
    found.push(...errors);
    if (found.length) failed++;
    console.log(`${found.length ? 'PROBLEM' : 'ok     '} ${view} ${width}px ${path}${[...new Set(found)].map(f => `\n        ${f}`).join('')}`);
    await page.screenshot({ path: `${OUT}${view}-${lang}-${kind}.png`, fullPage: true });
  }
}
await browser.close();
console.log(failed ? `${failed} page view(s) with a problem` : 'All good');
process.exitCode = failed ? 1 : 0;
