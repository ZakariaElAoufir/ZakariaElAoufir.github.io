import { describe, expect, it } from 'vitest';
import { candidateId, cleanText, createEngine, dashboard, maskEmail, parseExperience, pending, processApplications, routesFor, STATUS_PENDING, submitForm, type Engine } from '../src/projects/recruitment-workflow/demo/logic';

const fresh = () => createEngine(() => 1_800_000_000_000);
const status = (e: Engine, name: string) => e.rows.filter(r => r.name === name).at(-1)!.status;

describe('recruitment demo, the rules of the Apps Script', () => {
  it('masks e-mails like maskEmail', () => {
    expect(maskEmail('john.doe@email.test')).toBe('j***@email.test');
    expect(maskEmail('john.doe.email.test')).toBe('j***');
  });

  it('numbers applications from their row, like toCandidate', () => {
    expect(candidateId(0)).toBe('CAND-002');
    expect(candidateId(10)).toBe('CAND-012');
  });

  it('processes only the rows without a status, and gives each its decision', () => {
    const e = fresh();
    expect(pending(e)).toBe(4);
    processApplications(e);
    expect(pending(e)).toBe(0);
    expect(status(e, 'Nadia Bennani')).toBe('Qualifié');
    expect(status(e, 'James Walker')).toBe('À examiner');
    expect(status(e, 'Inès Lambert')).toBe('Doublon'); // same e-mail and position as row 2, despite case and spaces
    expect(status(e, 'Lucas Martin')).toBe('Poste inconnu (Comptable)');
    expect(e.rows[0].status).toBe('Qualifié'); // untouched rows keep their old values
  });

  it('sends to Make only the qualified, to-review and closed-position decisions', () => {
    const e = fresh();
    processApplications(e);
    expect(e.make.map(r => r.payload.decision).sort()).toEqual(['Qualifié', 'À examiner']);
    expect(e.make.find(r => r.payload.decision === 'Qualifié')!.routes).toEqual(['FR', 'Recruteur']);
    expect(e.make.find(r => r.payload.decision === 'À examiner')!.routes).toEqual(['EN']);
    expect(e.mails.filter(m => m.via === 'Make')).toHaveLength(3);
  });

  it('logs errors in the Journal and Zapier alerts HR for each new row', () => {
    const e = fresh();
    processApplications(e);
    expect(e.journal.at(-1)).toMatchObject({ id: 'CAND-009', error: 'Poste inconnu (Comptable)' });
    expect(e.zaps).toHaveLength(1);
    expect(e.mails.filter(m => m.via === 'Zapier')[0]).toMatchObject({ to: 'rh@zakaria-corp.example', subject: 'Erreur de traitement : CAND-009' });
  });

  it('routes closed positions by language', () => {
    const base = { id: 'X', name: 'A B', email: 'a@example.com', position: 'Agent service client', recruiter: 'r@example.com', experience: 1 };
    expect(routesFor({ ...base, language: 'FR', decision: 'Poste fermé' })).toEqual(['Fermé FR']);
    expect(routesFor({ ...base, language: 'ENG', decision: 'Poste fermé' })).toEqual(['Fermé EN']);
  });

  it('checks the e-mail before the position', () => {
    const e = fresh();
    submitForm(e, { name: 'Sans Arobase', email: 'karim.haddad.example.com', position: 'Comptable', language: 'FR', experience: '3' });
    submitForm(e, { name: 'Sans Email', email: '  ', position: 'Technicien CVC', language: 'FR', experience: '3' });
    processApplications(e);
    expect(status(e, 'Sans Arobase')).toBe('Email invalide (k***)');
    expect(status(e, 'Sans Email')).toBe('Email manquant');
  });

  it('retries twice on a Make outage, then keeps the application waiting', () => {
    const e = fresh();
    e.makeDown = true;
    const run = processApplications(e);
    expect(run.lines.filter(l => l.level === 'warn').map(l => l.text)).toEqual([
      'Retry 1/3 for CAND-006 (HTTP 503)', 'Retry 2/3 for CAND-006 (HTTP 503)', 'Retry 1/3 for CAND-007 (HTTP 503)', 'Retry 2/3 for CAND-007 (HTTP 503)'
    ]);
    expect(status(e, 'Nadia Bennani')).toBe(STATUS_PENDING);
    expect(e.journal.find(j => j.id === 'CAND-006')!.error).toBe('Envoi Make échoué après 3 tentatives ( HTTP 503 )');
    expect(pending(e)).toBe(2);
    expect(e.make).toHaveLength(0);
    expect(e.zaps).toHaveLength(3);
    expect(run.duration).toBeGreaterThan(6);
  });

  it('reports a waiting application once, then sends it when Make is back', () => {
    const e = fresh();
    e.makeDown = true;
    processApplications(e);
    const journal = e.journal.length;
    processApplications(e, 'hourly');
    expect(e.journal).toHaveLength(journal);
    expect(e.steps.has('retry')).toBe(false);
    e.makeDown = false;
    processApplications(e, 'hourly');
    expect(status(e, 'Nadia Bennani')).toBe('Qualifié');
    expect(e.make).toHaveLength(2);
    expect(e.steps.has('retry')).toBe(true);
    expect(pending(e)).toBe(0);
  });

  it('reads experience written as text, and reports what it cannot read', () => {
    expect([3, '3', '3 ans', '2,5 années', '1 year'].map(parseExperience)).toEqual([3, 3, 3, 2.5, 1]);
    expect(['6 mois', 'beaucoup', ''].map(parseExperience)).toEqual([null, null, null]);
    const e = fresh();
    submitForm(e, { name: 'Hugo', email: 'hugo@example.com', position: 'Technicien CVC', language: 'FR', experience: '2,5 années' });
    submitForm(e, { name: 'Salma', email: 'salma@example.com', position: 'Technicien CVC', language: 'FR', experience: '6 mois' });
    processApplications(e);
    expect(status(e, 'Hugo')).toBe('Qualifié');
    expect(status(e, 'Salma')).toBe('À examiner');
    expect(e.journal.at(-1)!.error).toBe('Expérience illisible (6 mois)');
  });

  it('cleans the candidate’s texts before Make', () => {
    expect(cleanText('Paul <b>x</b>\nfin')).toBe('Paul  b x /b  fin');
    expect(cleanText('a'.repeat(150))).toHaveLength(100);
    expect(cleanText(4)).toBe(4);
  });

  it('ignores the failed sends of the first version when it looks for duplicates', () => {
    const e = fresh();
    e.rows[4].status = 'Envoi Make échoué après 3 tentatives ( HTTP 503 )';
    submitForm(e, { name: 'Nadia encore', email: 'nadia.bennani@example.com', position: 'Technicien CVC', language: 'FR', experience: '5' });
    processApplications(e);
    expect(status(e, 'Nadia encore')).toBe('Qualifié');
  });

  it('stops before the Apps Script time limit and leaves the rest to the next run', () => {
    const e = fresh();
    e.makeDown = true;
    for (let i = 0; i < 100; i++) submitForm(e, { name: `C${i}`, email: `c${i}@example.com`, position: 'Technicien CVC', language: 'FR', experience: '3' });
    const run = processApplications(e);
    expect(run.lines.at(-1)!.text).toBe('Time limit reached, the next run will continue');
    expect(run.duration).toBeLessThan(280);
    expect(e.rows.at(-1)!.status).toBe('');
  });

  it('writes one metrics row per run and skips an empty run', () => {
    const e = fresh();
    processApplications(e);
    expect(e.runs.at(-1)).toMatchObject({ processed: 4, qualified: 1, toReview: 1, closed: 0, duplicate: 1, errors: 1 });
    const again = processApplications(e);
    expect(again.status).toBe('skipped');
    expect(e.runs).toHaveLength(2);
    const d = dashboard(e);
    expect(d).toMatchObject({ executions: 2, processed: 8 });
    expect(d.qualificationRate).toBeCloseTo(2 / 8);
  });
});
