// Plays the Ticket Triage demo and captures it: the card thumbnail and the screenshots shown on phones.
// Usage: npm run dev, then  npm i --no-save puppeteer-core@23 && node scripts/capture-ticket-triage.mjs [port]
// and copy .captures/ticket-triage/{thumbnail,shot-*}.png into src/projects/ticket-triage-mcp/media/.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const OUT = './.captures/ticket-triage/';
mkdirSync(OUT, { recursive: true });
const port = process.argv[2] ?? '4321';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${port}/projets/ticket-triage-mcp/`, { waitUntil: 'load' });
await page.waitForFunction(() => document.querySelector('.ttm .ch-composer') !== null, { timeout: 30000 });
await page.addStyleTag({ content: 'header.top, astro-dev-toolbar { display: none !important; }' });

const wait = ms => new Promise(r => setTimeout(r, ms));
/** Clicks the last enabled button whose text starts with the given one. */
const click = async (scope, text) => {
  const found = await page.evaluate((scope, text) => {
    const b = [...document.querySelectorAll(`.ttm ${scope}`)].filter(b => b.textContent.trim().startsWith(text) && !b.disabled).at(-1);
    b?.click(); return !!b;
  }, scope, text);
  if (!found) problems.push(`no button "${text}" in ${scope}`);
  await wait(80);
};
const settled = () => page.waitForFunction(() => !document.querySelector('.ttm .ch-busy'), { timeout: 15000 }).then(() => wait(150));
const ask = async text => { await click('.ch-composer button', text); await settled(); };
const scenario = async text => { await click('.more > button', 'Autres'); await click('.more-panel :is(button, label)', text); await settled(); };
const shot = async (name, sel = '.window') => { await wait(150); await (await page.$(`.ttm ${sel}`)).screenshot({ path: `${OUT}${name}.png` }); };
const say = async (name, sel) => console.log(name.padEnd(11), await page.evaluate(sel => [...document.querySelectorAll(`.ttm ${sel}`)].at(-1)?.textContent, sel));

await shot('empty');
await ask('Montre-moi'); await shot('recent');
await ask('Classe'); await shot('shot-classify', '.ch');
// correct one priority, leave one ticket out
await page.select('.ttm .pr li:nth-child(1) select:last-of-type', 'high');
await click('.pr li:nth-child(5) input', '');
await click('.pr button', 'Classify'); await say('classified', '.pr-approved');
await ask('Trouve'); await shot('shot-merge', '.ch'); await shot('thumbnail');
await click('.pr-item:first-of-type button', 'Merge'); await say('merged', '.pr-approved');
await click('.pr-item:nth-of-type(2) button', 'Ignore'); await say('ignored', '.pr-rejected');
await scenario('Le ticket change'); await click('.pr-item:nth-of-type(3) button', 'Merge'); await say('changed', '.pr-failed');
await page.evaluate(() => { const t = document.querySelector('.ttm .ch-thread'); t.scrollTop = t.scrollHeight; }); await shot('shot-refused', '.ch');
await ask('Montre l’historique'); await shot('history');
await click('.pr-history button', 'Undo'); await click('.pr-history button', 'Confirm undo'); await say('undone', '.pr-undo .pr-approved');
await scenario('L’assistant approuve seul'); await shot('alone');
await scenario('Une fusion interdite'); await say('forbidden', '.ch-say blockquote');
await click('.in-tabs button', 'Base SQLite'); await click('.db-names button', 'history'); await shot('database');
await click('.more > button', 'Autres'); await shot('menu'); await click('.more > button', 'Autres');
// other clients
await scenario('Formulaire seulement'); await ask('Trouve'); await shot('form');
await click('.ch-form input', ''); await click('.ch-form button', 'Envoyer'); await say('form', '.ch-say blockquote');
await scenario('Ni l’un ni l’autre'); await ask('Classe'); await say('read-only', '.ch-say blockquote');
await scenario('Panneau dans le chat');
// GitHub
await click('.btab', 'Issues GitHub'); await wait(200);
await ask('Trouve'); await click('.pr-item:first-of-type button', 'Merge'); await say('merged', '.pr-approved');
await ask('Classe'); await click('.pr button', 'Classify');
await click('.in-tabs button', 'GitHub');
await ask('Montre ce qui'); await shot('publish-before');
await scenario('L’issue est modifiée'); await click('.pr button', 'Publish'); await say('edited', '.pr-failed');
await ask('Montre ce qui'); await click('.pr button', 'Publish'); await say('published', '.pr-decision > p');
await click('.gh-tabs button', ''); await shot('shot-publish', '.ch');
await ask('Montre ce qui'); await say('left', '.pr-ticket .pr-failed');
await scenario('GitHub ne répond pas'); await click('.pr-publications input', ''); await click('.pr button', 'Publish'); await say('down', '.pr-ticket .pr-failed');
await scenario('GitHub ne répond pas'); await click('.pr-publications input', ''); await click('.pr button', 'Publish'); await say('again', '.pr-decision > p');
// coming back: the panels are rebuilt, and show what was decided
await click('.btab', 'Support'); await wait(200); await click('.btab', 'Issues'); await wait(300);
console.log('came back  ', await page.$$eval('.ttm .pr-approved', l => l.length), 'decisions shown');
console.log('steps done ', await page.$$eval('.ttm .steps li.done', l => l.length), 'of 6 | problems', problems);
await shot('hood', '.hood');
// without full screen on a small laptop, then full screen
await page.setViewport({ width: 1100, height: 700, deviceScaleFactor: 1 }); await wait(200); await shot('laptop');
await click('.more > button', 'Autres'); await shot('laptop-menu'); await click('.more > button', 'Autres');
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 }); await click('.full-btn', 'Plein'); await wait(200); await page.screenshot({ path: `${OUT}full.png` });
await browser.close();
