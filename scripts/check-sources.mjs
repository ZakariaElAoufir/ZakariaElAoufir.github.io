// Tells which demos are behind their source repository.
// Usage: node scripts/check-sources.mjs                 compares every public project with GitHub
//        node scripts/check-sources.mjs --mark <slug>   once its demo is up to date: records the repository's current commit
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';

const run = promisify(execFile);
const FILE = new URL('./sources.json', import.meta.url); // slug -> last commit its demo was built from
const PROJECTS = new URL('../src/projects/', import.meta.url);
const known = JSON.parse(readFileSync(FILE, 'utf8'));
const mark = process.argv[2] === '--mark' ? process.argv[3] : null;
const projectFile = slug => new URL(`${slug}/project.json`, PROJECTS);

if (process.argv.length > 2 && !(mark && existsSync(projectFile(mark)))) {
  console.error('Usage: node scripts/check-sources.mjs [--mark <slug of an existing project>]');
  process.exit(2);
}

const head = async repo => (await run('git', ['ls-remote', repo, 'HEAD'], { timeout: 20000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })).stdout.split('\t')[0];

const lines = await Promise.all((mark ? [mark] : readdirSync(PROJECTS)).map(async slug => {
  const { repo, hasDemo } = JSON.parse(readFileSync(projectFile(slug), 'utf8'));
  if (!hasDemo) return `-          ${slug}: no demo`;
  if (!repo) return `-          ${slug}: private repository, compare by hand`;
  let now;
  try { now = await head(repo); } catch { now = ''; }
  if (!now) return `UNREADABLE ${slug}: ${repo}`;
  if (mark) { known[slug] = now; return `marked     ${slug} at ${now.slice(0, 7)}`; }
  if (!known[slug]) return `UNKNOWN    ${slug}: never marked, run --mark ${slug} once its demo is checked`;
  return known[slug] === now ? `ok         ${slug}` : `BEHIND     ${slug}: ${repo}/compare/${known[slug].slice(0, 10)}...${now.slice(0, 10)}`;
}));
if (mark && lines[0].startsWith('marked')) writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(known).sort()), null, 2) + '\n');
console.log(lines.join('\n'));
if (lines.some(l => /^[A-Z]/.test(l))) process.exitCode = 1;
