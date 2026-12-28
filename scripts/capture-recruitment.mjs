// Plays the recruitment demo and captures it: the card thumbnail and the screenshots shown on phones.
// Usage: npm run dev, then  npm i --no-save puppeteer-core@23 && node scripts/capture-recruitment.mjs [port]
// and copy .captures/recruitment/*.png into src/projects/recruitment-workflow/media/.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const OUT = './.captures/recruitment/';
mkdirSync(OUT, { recursive: true });
const port = process.argv[2] ?? '4321';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const page = await browser.newPage();
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${port}/projets/recruitment-workflow/`, { waitUntil: 'load' });
await page.waitForSelector('.rwa .btab');
await page.addStyleTag({ content: 'header.top, astro-dev-toolbar { display: none !important; } .rwa .gs-table tr.fresh td { animation: none !important; }' });

const wait = ms => new Promise(r => setTimeout(r, ms));
await page.evaluate(() => {
  const click = (sel, txt) => [...document.querySelectorAll(sel)].find(b => b.textContent.trim().startsWith(txt)).click();
  window.tab = n => click('.rwa .btab', n);
  window.process = () => click('.rwa .ctrl > .btn', 'Traiter');
  window.menu = () => document.querySelector('.rwa .more > button').click();
  window.preset = n => click('.rwa .more-panel section:nth-child(2) button', n);
  window.outage = () => document.querySelector('.rwa .more-panel input').click();
  window.send = () => document.querySelector('.rwa .gf-submit').click();
  window.statuses = () => [...document.querySelectorAll('.rwa .gs-table tbody tr:not(.empty) td.st')].map(td => td.textContent).join(' / ');
  window.panel = () => document.querySelector('.rwa .hood > p').textContent;
});
const run = async (fn, ...args) => { const r = await page.evaluate(fn, ...args); await wait(120); return r; };
const shot = async name => { await wait(200); await (await page.$('.rwa .window')).screenshot({ path: `${OUT}${name}.png` }); };
const apply = async name => { await run(() => menu()); await run(n => preset(n), name); await run(() => send()); };

// 1. an outage: the application waits, and the Journal reports it once
await run(() => menu()); await shot('menu'); await run(() => outage()); await run(() => menu());
await run(() => process()); await run(() => tab('Google Sheets'));
console.log('outage   ', await run(() => statuses()), '|', await run(() => panel()));
await shot('shot-retry');
// 2. Make is back: the waiting applications go out
await run(() => menu()); await run(() => outage()); await run(() => menu()); await run(() => process());
console.log('recovered', await run(() => statuses()), '|', await run(() => panel()));
await shot('shot-sheet');
await run(() => tab('Make')); await shot('shot-make'); await shot('thumbnail');
// 3. experience as text, unreadable experience, HTML in the name
for (const name of ['Expérience en texte', 'Expérience illisible', 'Lien caché']) await apply(name);
await run(() => process()); await run(() => tab('Google Sheets'));
console.log('texts    ', await run(() => statuses()), '|', await run(() => panel()));
await run(() => tab('Make'));
await run(() => document.querySelector('.rwa .mk-node.hook').dispatchEvent(new MouseEvent('click', { bubbles: true })));
console.log('cleaned  ', await run(() => JSON.parse(document.querySelector('.rwa .mk-bundle pre').textContent).name));
await run(() => tab('Apps Script')); await shot('script');
await run(() => tab('Zapier')); await run(() => tab('Gmail')); await run(() => tab('Google Sheets'));
console.log('steps done', await run(() => document.querySelectorAll('.rwa .steps li.done').length), '| problems', problems);
await browser.close();
