// The recruitment pipeline replayed in the page: the rules of Main.js, Validate.js, Sheets.js and Make.js, ported as they are.
// Everything is invented (company, people, e-mails) and nothing leaves the page: Make, Zapier and Gmail are simulated.

export type Lang = 'fr' | 'en';
export type Position = { name: string; status: string; minExperience: number; recruiter: string };
export type Row = {
  submittedAt: number; name: string; email: string; position: string; language: string; experience: number | string;
  status: string; processedAt: number | null;
};
export type JournalRow = { date: number; id: string; error: string };
export type RunRow = { date: number; duration: number; processed: number; qualified: number; toReview: number; closed: number; duplicate: number; errors: number };
export type Payload = { id: string; name: string; email: string; position: string; language: string; decision: string; recruiter: string; experience: number | string };
export type Route = 'FR' | 'EN' | 'Fermé FR' | 'Fermé EN' | 'Recruteur';
export type MakeRun = { id: number; at: number; payload: Payload; routes: Route[] };
export type Mail = { id: number; at: number; via: 'Make' | 'Zapier'; to: string; subject: string; body: string[]; read: boolean };
export type ZapRun = { id: number; at: number; row: JournalRow; to: string };
export type LogLine = { level: 'info' | 'warn' | 'error'; text: string };
export type Execution = { id: number; at: number; trigger: 'menu' | 'hourly'; duration: number; lines: LogLine[]; status: 'done' | 'skipped' };
export type Step = 'form' | 'process' | 'make' | 'zapier' | 'retry' | 'dashboard';

export type Engine = {
  positions: Position[]; rows: Row[]; journal: JournalRow[]; runs: RunRow[];
  make: MakeRun[]; zaps: ZapRun[]; mails: Mail[]; executions: Execution[];
  makeDown: boolean; steps: Set<Step>;
  /** what the last run changed, for the panel under the demo */
  last: { processed: number; sent: number; waiting: number; alerts: number; retries: number } | null;
  now: () => number;
};

// ---------------------------------------------------------------- Config.js
export const SHEET_APPLICATIONS = 'Candidatures', SHEET_POSITIONS = 'Postes', SHEET_LOG = 'Journal', SHEET_RUNS = 'Exécutions';
export const MAX_ATTEMPTS = 3, BASE_DELAY_MS = 1000;
/** Apps Script kills a run after 6 minutes: the script stops before, the next run takes the rest. */
export const MAX_RUN_MS = 4.5 * 60 * 1000;
/** Decided but not delivered to Make yet: picked up again by the next run. */
export const STATUS_PENDING = "En attente d'envoi";
export const HR_ADDRESS = 'rh@zakaria-corp.example';

const H = 3600_000, MIN = 60_000;
const seed = (now: number): Pick<Engine, 'positions' | 'rows' | 'journal' | 'runs'> => {
  const y = now - 26 * H; // yesterday's run
  const row = (minutesAgo: number, name: string, email: string, position: string, language: string, experience: number | string, status = '', processedAt: number | null = null): Row =>
    ({ submittedAt: now - minutesAgo * MIN, name, email, position, language, experience, status, processedAt });
  return {
    positions: [
      { name: 'Technicien CVC', status: 'Ouvert', minExperience: 2, recruiter: 'recrutement.cvc@zakaria-corp.example' },
      { name: 'Spécialiste automatisation TI', status: 'Ouvert', minExperience: 3, recruiter: 'recrutement.ti@zakaria-corp.example' },
      { name: 'Agent service client', status: 'Fermé', minExperience: 0, recruiter: 'recrutement.client@zakaria-corp.example' }
    ],
    rows: [
      // already processed yesterday
      row(1700, 'Inès Lambert', 'ines.lambert@example.com', 'Spécialiste automatisation TI', 'FR', 4, 'Qualifié', y),
      row(1660, 'Thomas Girard', 'thomas.girard@example.com', 'Technicien CVC', 'FR', 1, 'À examiner', y),
      row(1620, 'Sofia Rossi', 'sofia.rossi@example.com', 'Agent service client', 'ENG', 2, 'Poste fermé', y),
      row(1600, 'Marc Dubois', 'marc.dubois.example.com', 'Technicien CVC', 'FR', 3, 'Email invalide (m***)', y),
      // arrived since, waiting for the next run
      row(95, 'Nadia Bennani', 'nadia.bennani@example.com', 'Technicien CVC', 'FR', 5),
      row(70, 'James Walker', 'james.walker@example.com', 'Spécialiste automatisation TI', 'ENG', 1),
      row(42, 'Inès Lambert', 'Ines.Lambert@example.com ', 'Spécialiste automatisation TI', 'FR', 4),
      row(15, 'Lucas Martin', 'lucas.martin@example.com', 'Comptable', 'FR', 6)
    ],
    journal: [{ date: y, id: 'CAND-005', error: 'Email invalide (m***)' }],
    runs: [{ date: y, duration: 0.912, processed: 4, qualified: 1, toReview: 1, closed: 1, duplicate: 0, errors: 1 }]
  };
};

export function createEngine(now: () => number = Date.now): Engine {
  return { ...seed(now()), make: [], zaps: [], mails: [], executions: [], makeDown: false, steps: new Set(), last: null, now };
}

// ---------------------------------------------------------------- Sheets.js and Validate.js
type Candidate = { id: string; name: string; email: string; position: string; language: string; experience: number | string; status: string };
/** toCandidate: the id comes from the row number, "CAND-" + (index + 2) on three digits. */
export const candidateId = (index: number) => 'CAND-' + String(index + 2).padStart(3, '0');
const toCandidate = (r: Row, index: number): Candidate =>
  ({ id: candidateId(index), name: r.name, email: r.email.trim(), position: r.position.trim(), language: r.language, experience: r.experience, status: r.status.trim() });

/** maskEmail: j***@domain, or j*** when there is no @. */
export function maskEmail(email: string) {
  const first = email[0];
  const domain = email.split('@')[1];
  return domain ? `${first}***@${domain}` : `${first}***`;
}

export function validateApplication(c: Candidate, positions: Position[]) {
  if (!c.email?.trim()) throw new Error('Email manquant');
  if (!c.email.includes('@')) throw new Error('Email invalide (' + maskEmail(c.email) + ')');
  const matched = positions.find(p => p.name.toLowerCase().trim() === c.position.toLowerCase().trim());
  if (!matched) throw new Error(`Poste inconnu (${c.position})`);
  return matched;
}

/** An earlier row with the same e-mail and position, except the "Envoi Make ..." rows of the first version: nobody was answered. */
export function isDuplicate(c: Candidate, index: number, all: Candidate[]) {
  return all.some((other, i) => i < index
    && !other.status.startsWith('Envoi Make')
    && other.email.toLowerCase().trim() === c.email.toLowerCase().trim()
    && other.position.toLowerCase().trim() === c.position.toLowerCase().trim());
}

/** Years of experience as a number: 3, "3 ans", "2,5 années". Anything else returns null: a person must read it. */
export function parseExperience(value: number | string) {
  if (typeof value === 'number') return value;
  const match = String(value ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(?:ans?|années?|years?)?$/i);
  return match ? Number(match[1].replace(',', '.')) : null;
}

export function qualifyCandidate(c: Candidate, p: Position) {
  if (p.status.toLowerCase().trim() === 'fermé') return 'Poste fermé';
  if (!p.minExperience) return 'Qualifié';
  const experience = parseExperience(c.experience);
  return experience !== null && experience >= p.minExperience ? 'Qualifié' : 'À examiner';
}

/** The form is public and Make puts these values in HTML e-mails: no tags, no line breaks, 100 characters at most. */
export function cleanText<T extends string | number>(value: T): T {
  return (typeof value === 'string' ? value.replace(/[<>\r\n]/g, ' ').trim().slice(0, 100) : value) as T;
}

// ---------------------------------------------------------------- the Make scenario (webhook, router, five Gmail modules)
const french = (language: string) => language.trim().toUpperCase() === 'FR';
/** The router's filters: one reply to the candidate in their language, and a notice to the recruiter for a qualified profile. */
export function routesFor(p: Payload): Route[] {
  const routes: Route[] = p.decision === 'Poste fermé' ? [french(p.language) ? 'Fermé FR' : 'Fermé EN'] : [french(p.language) ? 'FR' : 'EN'];
  if (p.decision === 'Qualifié') routes.push('Recruteur');
  return routes;
}

const years = (x: number | string) => typeof x === 'number' ? `${x} an${x > 1 ? 's' : ''}` : x;
function mailFor(route: Route, p: Payload): Omit<Mail, 'id' | 'at' | 'read'> {
  const first = p.name.split(' ')[0];
  const reply = (fr: boolean, lines: string[], subject: string) => ({ via: 'Make' as const, to: p.email.trim(), subject, body: [fr ? `Bonjour ${first},` : `Hello ${first},`, ...lines, fr ? 'L’équipe recrutement de Zakaria Corp' : 'The Zakaria Corp recruiting team'] });
  switch (route) {
    case 'FR': return reply(true, p.decision === 'Qualifié'
      ? [`Merci pour votre candidature au poste de ${p.position}. Votre profil correspond à nos critères : un recruteur vous contactera très prochainement.`]
      : [`Merci pour votre candidature au poste de ${p.position}. Nous l’étudions avec attention et revenons vers vous rapidement.`], `Votre candidature – ${p.position}`);
    case 'EN': return reply(false, p.decision === 'Qualifié'
      ? [`Thank you for applying for the ${p.position} position. Your profile matches our criteria: a recruiter will contact you shortly.`]
      : [`Thank you for applying for the ${p.position} position. We are reviewing it carefully and will get back to you soon.`], `Your application – ${p.position}`);
    case 'Fermé FR': return reply(true, [`Merci pour votre intérêt. Le poste de ${p.position} n’est plus ouvert, mais nous gardons votre profil pour nos prochaines offres.`], `Votre candidature – ${p.position}`);
    case 'Fermé EN': return reply(false, [`Thank you for your interest. The ${p.position} position is no longer open, but we will keep your profile for future openings.`], `Your application – ${p.position}`);
    case 'Recruteur': return { via: 'Make', to: p.recruiter, subject: `Candidat qualifié : ${p.name} (${p.id})`,
      body: ['Bonjour,', `${p.name} a postulé au poste de ${p.position} avec cette expérience : ${years(p.experience)}. Elle atteint le minimum demandé.`, `Contact : ${p.email.trim()}`, 'Envoi automatique, scénario Make'] };
  }
}

// ---------------------------------------------------------------- Main.js: processApplications
export class MakeError extends Error { constructor(message: string, readonly waited: number) { super(message); } }

/** Make.js: three attempts at most, waiting 1 s then 2 s, only for 429 and 5xx; returns the seconds spent waiting. */
function sendToMake(e: Engine, p: Payload, log: LogLine[]): number {
  const code: number = e.makeDown ? 503 : 200;
  let waited = 0;
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    if (code >= 200 && code <= 299) {
      const run: MakeRun = { id: e.make.length + 1, at: e.now(), payload: p, routes: routesFor(p) };
      e.make.unshift(run);
      for (const route of run.routes) e.mails.unshift({ id: e.mails.length + 1, at: e.now(), read: false, ...mailFor(route, p) });
      return waited;
    }
    if (code !== 429 && code < 500) throw new MakeError(`Envoi Make refusé ( HTTP ${code} )`, waited);
    if (i === MAX_ATTEMPTS - 1) throw new MakeError(`Envoi Make échoué après ${MAX_ATTEMPTS} tentatives ( HTTP ${code} )`, waited);
    log.push({ level: 'warn', text: `Retry ${i + 1}/${MAX_ATTEMPTS} for ${p.id} (HTTP ${code})` });
    waited += (BASE_DELAY_MS * 2 ** i) / 1000;
  }
  return waited;
}

type Outcome = { status: string; isError: boolean; logMessage?: string; sent: boolean; waited: number };
/** processCandidate: decides for one application and sends it to Make when the candidate must get an answer. */
function processCandidate(e: Engine, candidate: Candidate, index: number, all: Candidate[], log: LogLine[]): Outcome {
  let position: Position;
  try {
    position = validateApplication(candidate, e.positions);
  } catch (error) {
    const message = (error as Error).message;
    return { status: message, isError: true, logMessage: message, sent: false, waited: 0 };
  }
  if (isDuplicate(candidate, index, all)) return { status: 'Doublon', isError: false, sent: false, waited: 0 };
  const decision = qualifyCandidate(candidate, position);
  const experience = cleanText(candidate.experience);
  let waited = 0;
  try {
    waited = sendToMake(e, { id: candidate.id, name: cleanText(candidate.name), email: candidate.email, position: candidate.position,
      language: cleanText(candidate.language), decision, recruiter: position.recruiter, experience }, log);
  } catch (error) {
    return { status: STATUS_PENDING, isError: true, logMessage: (error as Error).message, sent: false, waited: error instanceof MakeError ? error.waited : 0 };
  }
  const unreadable = decision === 'À examiner' && parseExperience(experience) === null;
  return { status: decision, isError: false, logMessage: unreadable ? `Expérience illisible (${experience})` : undefined, sent: true, waited };
}

export function processApplications(e: Engine, trigger: Execution['trigger'] = 'menu'): Execution {
  const now = e.now();
  const log: LogLine[] = [];
  const candidates = e.rows.map(toCandidate);
  const outcomes: Outcome[] = [];
  const newJournal: JournalRow[] = [];
  let elapsed = 0.48, resumed = 0; // seconds, simulated: the page does not really wait

  for (const [index, candidate] of candidates.entries()) {
    const previous = candidate.status;
    if (previous && previous !== STATUS_PENDING) continue;
    if (elapsed * 1000 > MAX_RUN_MS) { log.push({ level: 'info', text: 'Time limit reached, the next run will continue' }); break; }
    const outcome = processCandidate(e, candidate, index, candidates, log);
    // written right after each send, so an interrupted run does not send everything again
    e.rows[index].status = outcome.status;
    e.rows[index].processedAt = now;
    // a waiting application is retried every hour: reported only the first time
    if (outcome.logMessage && previous !== STATUS_PENDING) newJournal.push({ date: now, id: candidate.id, error: outcome.logMessage });
    if (previous === STATUS_PENDING && outcome.sent) resumed++;
    elapsed += 0.11 + outcome.waited;
    outcomes.push(outcome);
  }

  const execution: Execution = { id: e.executions.length + 1, at: now, trigger, duration: 0.4, lines: log, status: 'done' };
  e.executions.unshift(execution);
  if (outcomes.length === 0) {
    log.push({ level: 'info', text: 'Nothing to process' });
    execution.status = 'skipped';
    e.last = { processed: 0, sent: 0, waiting: 0, alerts: 0, retries: 0 };
    return execution;
  }
  e.journal.push(...newJournal);
  const count = (s: string) => outcomes.filter(o => o.status === s).length;
  execution.duration = Math.round(elapsed * 1000) / 1000;
  e.runs.push({ date: now, duration: execution.duration, processed: outcomes.length, qualified: count('Qualifié'), toReview: count('À examiner'), closed: count('Poste fermé'), duplicate: count('Doublon'), errors: outcomes.filter(o => o.isError).length });

  // Zapier polls the Journal sheet: one alert per new row
  for (const row of newJournal) {
    e.zaps.unshift({ id: e.zaps.length + 1, at: now, row, to: HR_ADDRESS });
    e.mails.unshift({ id: e.mails.length + 1, at: now, read: false, via: 'Zapier', to: HR_ADDRESS, subject: `Erreur de traitement : ${row.id}`,
      body: ['Une candidature demande votre attention.', `Identifiant : ${row.id}`, `Erreur : ${row.error}`, 'Voir l’onglet Journal du Google Sheet.', 'Envoi automatique, Zap « Zakaria Corp - Alerte erreurs »'] });
  }
  const sent = outcomes.filter(o => o.sent).length;
  e.last = { processed: outcomes.length, sent, waiting: count(STATUS_PENDING), alerts: newJournal.length, retries: log.filter(l => l.level === 'warn').length };
  e.steps.add('process');
  if (sent > 0) e.steps.add('make');
  if (newJournal.length > 0) e.steps.add('zapier');
  if (resumed > 0) e.steps.add('retry');
  return execution;
}

// ---------------------------------------------------------------- Google Forms: a new answer becomes a new row
export type Answer = { name: string; email: string; position: string; language: string; experience: string };
/** Like Google Sheets, a plain number typed in the form becomes a number cell; anything else stays text. */
export function submitForm(e: Engine, a: Answer) {
  e.rows.push({ submittedAt: e.now(), name: a.name, email: a.email, position: a.position, language: a.language, experience: /^\d+$/.test(a.experience.trim()) ? Number(a.experience) : a.experience, status: '', processedAt: null });
  e.steps.add('form');
  return candidateId(e.rows.length - 1);
}

// ---------------------------------------------------------------- the "Tableau de bord" sheet: formulas over Exécutions
export function dashboard(e: Engine) {
  const sum = (k: keyof RunRow) => e.runs.reduce((s, r) => s + (r[k] as number), 0);
  const processed = sum('processed');
  // the "Jour / Traitées" table that feeds the column chart: applications processed per calendar day
  const days = new Map<string, number>();
  for (const r of e.runs) {
    const d = new Date(r.date);
    const key = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    days.set(key, (days.get(key) ?? 0) + r.processed);
  }
  return {
    days: [...days.entries()],
    executions: e.runs.length, processed,
    qualificationRate: processed ? sum('qualified') / processed : 0,
    errorRate: processed ? sum('errors') / processed : 0,
    averageDuration: e.runs.length ? sum('duration') / e.runs.length : 0,
    decisions: { 'Qualifié': sum('qualified'), 'À examiner': sum('toReview'), 'Poste fermé': sum('closed'), 'Doublon': sum('duplicate'), 'Erreurs': sum('errors') }
  };
}

export const pending = (e: Engine) => e.rows.filter(r => !r.status.trim() || r.status === STATUS_PENDING).length;
