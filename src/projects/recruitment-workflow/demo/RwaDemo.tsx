// The recruitment pipeline of Zakaria Corp, replayed in the page: the form, the sheet and its script, Make, Zapier and Gmail.
import { useEffect, useReducer, useRef, useState } from 'react';
import {
  createEngine, dashboard, pending, processApplications, submitForm,
  type Answer, type Engine, type MakeRun, type Route, type Step
} from './logic';
import { strings } from './strings';
import './demo.css';

type Props = { lang: 'fr' | 'en' };
type View = 'form' | 'sheets' | 'script' | 'make' | 'zapier' | 'gmail';
type Tab = 'Candidatures' | 'Postes' | 'Journal' | 'Exécutions' | 'Tableau de bord';
const STEPS: Step[] = ['form', 'process', 'make', 'zapier', 'retry', 'dashboard'];
const URLS: Record<View, string> = {
  form: 'docs.google.com/forms/d/…/viewform',
  sheets: 'docs.google.com/spreadsheets/d/…/edit',
  script: 'script.google.com/home/projects/…/executions',
  make: 'eu2.make.com/…/scenarios/…/edit',
  zapier: 'zapier.com/editor/…',
  gmail: 'mail.google.com/mail/u/0/#sent'
};
const PRESETS: Answer[] = [
  { name: 'Amina Rahal', email: 'amina.rahal@example.com', position: 'Technicien CVC', language: 'FR', experience: 4 },
  { name: 'Oliver Brown', email: 'oliver.brown@example.com', position: 'Spécialiste automatisation TI', language: 'ENG', experience: 1 },
  { name: 'Karim Haddad', email: 'karim.haddad.example.com', position: 'Technicien CVC', language: 'FR', experience: 3 },
  { name: 'Léa Moreau', email: 'lea.moreau@example.com', position: 'Data analyst', language: 'FR', experience: 2 },
  { name: 'Nadia Bennani', email: 'nadia.bennani@example.com', position: 'Technicien CVC', language: 'FR', experience: 5 }
];
const EMPTY: Answer = { name: '', email: '', position: '', language: 'FR', experience: 0 };

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (t: number) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const clock = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const percent = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
const statusClass = (s: string) => s === 'Qualifié' ? 'ok' : s === 'À examiner' ? 'review' : s === 'Poste fermé' ? 'closed' : s === 'Doublon' ? 'dup' : s ? 'err' : '';
const Icon = ({ name }: { name: string }) => <svg className="i" aria-hidden="true"><use href={`/icons.svg#${name}`} /></svg>;

export default function RwaDemo({ lang }: Props) {
  const t = strings[lang];
  const [ready, setReady] = useState(false);
  const engine = useRef<Engine | null>(null);
  if (ready && !engine.current) engine.current = createEngine();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [view, setView] = useState<View>('sheets');
  const [full, setFull] = useState(false);
  const [form, setForm] = useState<Answer>(EMPTY);
  const [sent, setSent] = useState<string | null>(null);
  const [hot, setHot] = useState(false);
  const [seen, setSeen] = useState({ make: 0, zapier: 0 });
  useEffect(() => setReady(true), []);
  useEffect(() => {
    document.body.classList.toggle('demo-locked', full);
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setFull(false); };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); document.body.classList.remove('demo-locked'); };
  }, [full]);

  if (!engine.current) return <div className="rwa"><div className="wide"><div className="window waiting" /></div></div>;
  const e = engine.current;

  const run = (trigger: 'menu' | 'hourly') => {
    processApplications(e, trigger);
    setHot(true); setTimeout(() => setHot(false), 900);
    refresh();
  };
  const open = (v: View) => {
    setView(v);
    if (v === 'make') setSeen(s => ({ ...s, make: e.make.length }));
    if (v === 'zapier') setSeen(s => ({ ...s, zapier: e.zaps.length }));
  };
  const preset = (a: Answer) => { setForm(a); setSent(null); open('form'); };
  const reset = () => { engine.current = createEngine(); setForm(EMPTY); setSent(null); setSeen({ make: 0, zapier: 0 }); setView('sheets'); refresh(); };
  const unread = e.mails.filter(m => !m.read).length;
  const badge: Partial<Record<View, number>> = { gmail: unread, make: e.make.length - seen.make, zapier: e.zaps.length - seen.zapier, sheets: pending(e) };
  const TABS: [View, string, string][] = [
    ['form', 'document', 'Formulaire'], ['sheets', 'database', 'Google Sheets'], ['script', 'javascript', 'Apps Script'],
    ['make', 'bolt', 'Make'], ['zapier', 'filter', 'Zapier'], ['gmail', 'mail', 'Gmail']
  ];
  const totals = [e.rows.length, e.runs.reduce((s, r) => s + r.processed, 0), e.make.length, e.mails.length, e.journal.length, e.zaps.length];

  return (
    <div className="rwa">
      <div className="wide">
        <div className={`window${full ? ' max' : ''}`}>
          <div className="chrome">
            <span className="dots"><i /><i /><i /></span>
            <div className="btabs" role="tablist">
              {TABS.map(([v, logo, label]) => (
                <button key={v} className="btab" role="tab" aria-selected={view === v} onClick={() => open(v)}>
                  <i style={{ ['--logo' as string]: `url(/logos/${logo}.svg)` }} />{label}
                  {!!badge[v] && view !== v && <span className="n">{badge[v]}</span>}
                </button>
              ))}
            </div>
            <button className="btn small ghost full-btn" aria-pressed={full} onClick={() => setFull(f => !f)}><Icon name="layers" />{full ? t.exitFullscreen : t.fullscreen}</button>
          </div>

          <div className="ctrl">
            <span className="lab">{t.scenario}</span>
            <button className="btn small" onClick={() => run('menu')}><Icon name="play" />{t.process}</button>
            <button className="btn small ghost" onClick={() => run('hourly')}>{t.hourly}</button>
            <label><input type="checkbox" checked={e.makeDown} onChange={ev => { e.makeDown = ev.target.checked; refresh(); }} /> {t.makeDown}</label>
            <span className="presets">{t.presets}{PRESETS.map((p, i) => <button key={i} className="chip" onClick={() => preset(p)}>{t.presetNames[i]}</button>)}</span>
            <span className="stat">{t.pending(pending(e))}</span>
            <button className="btn small ghost" onClick={reset}><Icon name="arrow" />{t.reset}</button>
          </div>

          <div className="urlbar"><span>{URLS[view]}</span></div>
          <div className="app">
            {view === 'form' && <FormView e={e} form={form} setForm={setForm} sent={sent} onSent={id => { setSent(id); refresh(); }} />}
            {view === 'sheets' && <SheetsView e={e} onRun={() => run('menu')} onDashboard={() => { e.steps.add('dashboard'); refresh(); }} />}
            {view === 'script' && <ScriptView e={e} />}
            {view === 'make' && <MakeView e={e} />}
            {view === 'zapier' && <ZapierView e={e} />}
            {view === 'gmail' && <GmailView e={e} onRead={refresh} />}
          </div>
        </div>
      </div>

      <section className="hood" aria-live="polite">
        <h2>{t.hoodTitle}</h2>
        <p>{!e.last ? t.hoodIdle : e.last.processed === 0 ? t.hoodNothing : t.hoodLast(e.last.processed, e.last.sent, e.last.errors, e.last.alerts, e.last.retries)}</p>
        <div className="pipe">
          {t.stages.map(([title, what], i) => (
            <div key={title} className={`stage${hot && i > 0 ? ' hot' : ''}${i >= 4 && e.last?.errors ? ' alarm' : ''}`}><h3>{title}</h3><b>{totals[i]}</b><p>{what}</p></div>
          ))}
        </div>
        <h2 className="try-title">{t.tryTitle}</h2>
        <ol className="steps">
          {STEPS.map(s => <li key={s} className={e.steps.has(s) ? 'done' : ''}><h3><i />{t.steps[s][0]}</h3><p>{t.steps[s][1]}</p></li>)}
        </ol>
        <p className="note">{t.note[0]}<b>{t.note[1]}</b>{t.note[2]}</p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- Google Forms
function FormView({ e, form, setForm, sent, onSent }: { e: Engine; form: Answer; setForm: (a: Answer) => void; sent: string | null; onSent: (id: string) => void }) {
  const set = (k: keyof Answer, v: string | number) => setForm({ ...form, [k]: v });
  const submit = () => { if (!form.name.trim()) return; onSent(submitForm(e, { ...form, experience: Number(form.experience) || 0 })); setForm(EMPTY); };
  return (
    <div className="gf" lang="fr">
      <div className="gf-card head"><h1>Candidature – Zakaria Corp</h1><p>Postulez à l’une de nos offres. Vous recevrez une réponse par e-mail.</p><small>* Indique une question obligatoire</small></div>
      {sent ? (
        <div className="gf-card"><h2>Candidature – Zakaria Corp</h2><p>Votre réponse a été enregistrée.</p><button className="gf-link" onClick={() => onSent('')}>Envoyer une autre réponse</button><small className="gf-row">Ligne ajoutée à la feuille : {sent}</small></div>
      ) : (
        <form onSubmit={ev => { ev.preventDefault(); submit(); }}>
          <label className="gf-card"><span>Nom complet <em>*</em></span><input required value={form.name} onChange={ev => set('name', ev.target.value)} placeholder="Votre réponse" /></label>
          <label className="gf-card"><span>Email <em>*</em></span><input value={form.email} onChange={ev => set('email', ev.target.value)} placeholder="Votre réponse" /></label>
          <label className="gf-card"><span>Poste <em>*</em></span><input list="rwa-positions" value={form.position} onChange={ev => set('position', ev.target.value)} placeholder="Votre réponse" />
            <datalist id="rwa-positions">{e.positions.map(p => <option key={p.name} value={p.name} />)}</datalist></label>
          <fieldset className="gf-card"><legend>Langue / Language <em>*</em></legend>
            {['FR', 'ENG'].map(l => <label key={l} className="gf-radio"><input type="radio" name="lang" checked={form.language === l} onChange={() => set('language', l)} />{l}</label>)}
          </fieldset>
          <label className="gf-card"><span>Années d'expérience <em>*</em></span><input type="number" min={0} max={40} value={form.experience} onChange={ev => set('experience', ev.target.value)} /></label>
          <div className="gf-actions"><button className="gf-submit">Envoyer</button><button type="button" className="gf-link" onClick={() => setForm(EMPTY)}>Effacer le formulaire</button></div>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Google Sheets
function SheetsView({ e, onRun, onDashboard }: { e: Engine; onRun: () => void; onDashboard: () => void }) {
  const [tab, setTab] = useState<Tab>('Candidatures');
  const [menu, setMenu] = useState(false);
  const lastRun = e.runs.at(-1)?.date ?? 0;
  const pick = (tb: Tab) => { setTab(tb); if (tb === 'Tableau de bord') onDashboard(); };
  const d = dashboard(e);
  type Cell = string | number | { v: string | number; c?: string };
  let head: string[] = [], rows: { cells: Cell[]; fresh?: boolean }[] = [];
  if (tab === 'Candidatures') {
    head = ['Horodateur', 'Nom complet', 'Email', 'Poste', 'Langue / Language', "Années d'expérience", 'Statut', 'Traité le'];
    rows = e.rows.map(r => ({ fresh: r.processedAt === lastRun && !!lastRun && e.last !== null,
      cells: [stamp(r.submittedAt), r.name, r.email, r.position, r.language, r.experience, { v: r.status, c: statusClass(r.status) }, r.processedAt ? stamp(r.processedAt) : ''] }));
  } else if (tab === 'Postes') {
    head = ['Poste', 'Statut', 'Expérience min', 'Recruteur'];
    rows = e.positions.map(p => ({ cells: [p.name, { v: p.status, c: p.status === 'Fermé' ? 'closed' : 'ok' }, p.minExperience, p.recruiter] }));
  } else if (tab === 'Journal') {
    head = ['Date', 'ID', 'Erreur'];
    rows = e.journal.map(j => ({ fresh: j.date === lastRun && e.last !== null, cells: [stamp(j.date), j.id, { v: j.error, c: 'err' }] }));
  } else if (tab === 'Exécutions') {
    head = ['Date', 'Durée (s)', 'Traitées', 'Qualifié', 'À examiner', 'Poste fermé', 'Doublon', 'Erreurs'];
    rows = e.runs.map(r => ({ fresh: r.date === lastRun && e.last !== null, cells: [stamp(r.date), r.duration.toFixed(3).replace('.', ','), r.processed, r.qualified, r.toReview, r.closed, r.duplicate, r.errors] }));
  }
  const letters = 'ABCDEFGHIJ';
  return (
    <div className="gs" lang="fr">
      <div className="gs-top">
        <span className="gs-logo" aria-hidden="true" />
        <div><p className="gs-title">Zakaria Corp - Pipeline candidatures</p>
          <nav className="gs-menu">
            {['Fichier', 'Édition', 'Affichage', 'Insertion', 'Format', 'Données', 'Outils', 'Extensions', 'Aide'].map(m => <span key={m}>{m}</span>)}
            <span className="drop">
              <button aria-expanded={menu} onClick={() => setMenu(o => !o)}>Automatisation</button>
              {menu && <span className="gs-dd"><button onClick={() => { setMenu(false); onRun(); }}>Traiter les candidatures</button></span>}
            </span>
          </nav>
        </div>
      </div>
      <div className="gs-bar"><span className="fx">fx</span><span>{tab === 'Tableau de bord' ? '=SUM(Exécutions!C2:C)' : ''}</span></div>
      <div className="gs-grid">
        {tab === 'Tableau de bord' ? (
          <div className="gs-dash">
            <h3>Tableau de bord – Pipeline candidatures</h3>
            <div className="gs-dash-row">
              <table><thead><tr><th>Indicateur</th><th>Valeur</th></tr></thead><tbody>
                <tr><td>Exécutions</td><td>{d.executions}</td></tr>
                <tr><td>Candidatures traitées</td><td>{d.processed}</td></tr>
                <tr><td>Taux de qualification</td><td>{percent(d.qualificationRate)}</td></tr>
                <tr><td>Taux d'erreur</td><td>{percent(d.errorRate)}</td></tr>
                <tr><td>Durée moyenne (s)</td><td>{d.averageDuration.toFixed(3).replace('.', ',')}</td></tr>
              </tbody></table>
              <table><thead><tr><th>Décision</th><th>Nombre</th><th /></tr></thead><tbody>
                {Object.entries(d.decisions).map(([k, v]) => (
                  <tr key={k}><td>{k}</td><td>{v}</td><td className="barc"><i className={statusClass(k === 'Erreurs' ? 'x' : k)} style={{ width: `${d.processed ? (v / d.processed) * 100 : 0}%` }} /></td></tr>
                ))}
              </tbody></table>
            </div>
          </div>
        ) : (
          <table className="gs-table">
            <thead><tr><th className="rn" />{head.map((_, i) => <th key={i}>{letters[i]}</th>)}</tr></thead>
            <tbody>
              <tr className="hdr"><td className="rn">1</td>{head.map(h => <td key={h}>{h}</td>)}</tr>
              {rows.map((r, i) => (
                <tr key={i} className={r.fresh ? 'fresh' : ''}><td className="rn">{i + 2}</td>
                  {r.cells.map((c, k) => typeof c === 'object' ? <td key={k} className={`st ${c.c ?? ''}`}>{c.v}</td> : <td key={k} className={typeof c === 'number' ? 'num' : ''}>{c}</td>)}
                </tr>
              ))}
              {Array.from({ length: Math.max(0, 14 - rows.length) }, (_, i) => <tr key={`e${i}`} className="empty"><td className="rn">{rows.length + i + 2}</td>{head.map(h => <td key={h} />)}</tr>)}
            </tbody>
          </table>
        )}
      </div>
      <div className="gs-tabs">
        {(['Candidatures', 'Postes', 'Journal', 'Exécutions', 'Tableau de bord'] as Tab[]).map(tb => <button key={tb} className={tab === tb ? 'on' : ''} onClick={() => pick(tb)}>{tb}</button>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Apps Script: the executions page
function ScriptView({ e }: { e: Engine }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = open ?? e.executions[0]?.id ?? null;
  return (
    <div className="as" lang="fr">
      <aside className="as-side"><p className="as-name">Pipeline candidatures</p>
        {['Vue d’ensemble', 'Éditeur', 'Déclencheurs', 'Exécutions', 'Paramètres du projet'].map(x => <span key={x} className={x === 'Exécutions' ? 'on' : ''}>{x}</span>)}
      </aside>
      <div className="as-main">
        <h2>Exécutions</h2>
        <p className="as-trig">Déclencheur : <b>processApplications</b> · Basé sur le temps · Toutes les heures · Propriété du script <code>MAKE_WEBHOOK_URL</code> définie</p>
        <table className="as-table">
          <thead><tr><th>Déploiement</th><th>Fonction</th><th>Type</th><th>Heure de début</th><th>Durée</th><th>État</th></tr></thead>
          <tbody>
            {e.executions.length === 0 && <tr><td colSpan={6} className="none">Aucune exécution pour le moment : lancez le traitement.</td></tr>}
            {e.executions.map(x => (
              <tr key={x.id} className={shown === x.id ? 'on' : ''} onClick={() => setOpen(x.id)}>
                <td>Head</td><td>processApplications</td><td>{x.trigger === 'menu' ? 'Menu' : 'Déclencheur temporel'}</td><td>{stamp(x.at)}</td><td>{x.duration.toFixed(3).replace('.', ',')} s</td>
                <td><span className="as-ok">Terminé</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {e.executions.filter(x => x.id === shown).map(x => (
          <div key={x.id} className="as-log">
            <p><span className="tm">{clock(x.at)}</span><span className="lv info">Avis</span>Exécution démarrée</p>
            {x.lines.map((l, i) => <p key={i}><span className="tm">{clock(x.at)}</span><span className={`lv ${l.level}`}>{l.level === 'warn' ? 'Avertissement' : l.level === 'error' ? 'Erreur' : 'Infos'}</span>{l.text}</p>)}
            <p><span className="tm">{clock(x.at)}</span><span className="lv info">Avis</span>Exécution terminée</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Make: the scenario canvas and its history
const ROUTES: { route: Route; label: string; module: string; y: number }[] = [
  { route: 'FR', label: '1st  FR', module: 'Gmail FR', y: 80 },
  { route: 'EN', label: '2nd  EN', module: 'Gmail ENG', y: 230 },
  { route: 'Fermé FR', label: '3rd  Fermé FR', module: 'Fermé FR', y: 380 },
  { route: 'Fermé EN', label: '4th  Fermé EN', module: 'Fermé EN', y: 530 },
  { route: 'Recruteur', label: '5th  Recruteur', module: 'Recruteur', y: 680 }
];
function MakeView({ e }: { e: Engine }) {
  const [pickId, setPickId] = useState<number | null>(null);
  const [inspect, setInspect] = useState<'hook' | Route | null>(null);
  const runSel: MakeRun | undefined = e.make.find(r => r.id === pickId) ?? e.make[0];
  const taken = new Set(runSel?.routes ?? []);
  const mailOf = (route: Route) => runSel && e.mails.find(m => m.via === 'Make' && m.at === runSel.at && (route === 'Recruteur' ? m.to === runSel.payload.recruiter : m.to === runSel.payload.email.trim()));
  return (
    <div className="mk">
      <div className="mk-top"><span className="mk-logo" aria-hidden="true" /><b>Zakaria Corp - Pipeline candidatures</b><span className="mk-on"><i />ON</span><span className="mk-sched">Immediately as data arrives</span></div>
      <div className="mk-body">
        <svg className="mk-canvas" viewBox="0 0 760 760" role="img" aria-label="Make scenario">
          {ROUTES.map(r => {
            const on = taken.has(r.route);
            return (
              <g key={r.route}>
                <path d={`M334 380 C 440 380 480 ${r.y} 586 ${r.y}`} className={`mk-link${on ? ' on' : ''}`} />
                <g transform={`translate(${436 + (r.y - 380) * 0.04} ${(380 + r.y) / 2 - 12})`}><rect width="104" height="24" rx="12" className="mk-filter" /><text x="12" y="16">{r.label}</text></g>
                <g className={`mk-node gmail${on ? ' on' : ''}`} onClick={() => setInspect(r.route)} transform={`translate(620 ${r.y})`}>
                  <circle r="34" /><path d="M-16 -11h32v22h-32z M-16 -11l16 12 16-12" className="mk-m" />
                  <text y="54" className="mk-lbl">{r.module}</text><text y="70" className="mk-sub">Send an email</text>
                  {on && <g transform="translate(26 -28)"><circle r="12" className="mk-bub" /><text y="4" className="mk-bubt">1</text></g>}
                </g>
              </g>
            );
          })}
          <path d="M148 380 H 246" className={`mk-link${runSel ? ' on' : ''}`} />
          <g className={`mk-node hook${runSel ? ' on' : ''}`} onClick={() => setInspect('hook')} transform="translate(100 380)">
            <circle r="48" /><path d="M-12 -14a10 10 0 1 1 9 15l9 14M-18 12a10 10 0 1 1 6-17M12 10a10 10 0 1 1-17 6" className="mk-m" />
            <text y="72" className="mk-lbl">Nouvelle Candidature</text><text y="88" className="mk-sub">Custom webhook</text>
            {runSel && <g transform="translate(36 -40)"><circle r="12" className="mk-bub" /><text y="4" className="mk-bubt">1</text></g>}
          </g>
          <g className={`mk-node router${runSel ? ' on' : ''}`} transform="translate(290 380)">
            <circle r="44" /><circle r="12" className="mk-hole" /><text y="68" className="mk-lbl">Router</text>
          </g>
        </svg>
        <aside className="mk-side">
          <h3>History</h3>
          {e.make.length === 0 && <p className="none">No executions yet. Process the applications in the sheet.</p>}
          <ol>
            {e.make.map(r => (
              <li key={r.id}><button className={runSel?.id === r.id ? 'on' : ''} onClick={() => { setPickId(r.id); setInspect(null); }}>
                <span className="ok">Success</span><b>{r.payload.id} · {r.payload.decision}</b><small>{clock(r.at)} · {r.routes.join(' + ')}</small>
              </button></li>
            ))}
          </ol>
          {inspect && runSel && (
            <div className="mk-bundle">
              <h4>{inspect === 'hook' ? 'Webhook · Output bundle' : `${ROUTES.find(r => r.route === inspect)!.module} · Operation 1`}</h4>
              {inspect === 'hook' ? <pre>{JSON.stringify(runSel.payload, null, 2)}</pre> : (() => {
                const m = mailOf(inspect);
                return m ? <dl><dt>To</dt><dd>{m.to}</dd><dt>Subject</dt><dd>{m.subject}</dd></dl> : <p className="none">This route did not run for this bundle: its filter did not pass.</p>;
              })()}
            </div>
          )}
          {!inspect && runSel && <p className="hint">Click a module to see what it received or sent.</p>}
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Zapier: the Zap and its runs
function ZapierView({ e }: { e: Engine }) {
  const [step, setStep] = useState<1 | 2 | null>(null);
  return (
    <div className="zp">
      <div className="zp-top"><span className="zp-logo" aria-hidden="true" /><span>Zaps</span><span className="zp-crumb">Zakaria El Ao… / <b>Zakaria Corp - Alerte erreurs</b></span><span className="zp-toggle"><i /></span><span className="zp-ver">v1. is in use</span></div>
      <div className="zp-body">
        <div className="zp-canvas">
          <button className={`zp-step${step === 1 ? ' on' : ''}`} onClick={() => setStep(1)}><span className="app sheets">Google Sheets</span><b>1. New Spreadsheet Row</b></button>
          <span className="zp-arrow" aria-hidden="true" />
          <button className={`zp-step${step === 2 ? ' on' : ''}`} onClick={() => setStep(2)}><span className="app gmail">Gmail</span><b>2. Send Email</b></button>
          {step && (
            <dl className="zp-cfg">
              {step === 1 ? <><dt>Spreadsheet</dt><dd>Zakaria Corp - Pipeline candidatures</dd><dt>Worksheet</dt><dd>Journal</dd><dt>Trigger</dt><dd>New row (polling)</dd></>
                : <><dt>To</dt><dd>rh@zakaria-corp.example</dd><dt>Subject</dt><dd>Erreur de traitement : {'{{ID}}'}</dd><dt>Body</dt><dd>{'{{ID}}'} · {'{{Erreur}}'}</dd></>}
            </dl>
          )}
        </div>
        <div className="zp-runs">
          <h3>Zap runs</h3>
          <table>
            <thead><tr><th>Status</th><th>Data in</th><th>Time</th></tr></thead>
            <tbody>
              {e.zaps.length === 0 && <tr><td colSpan={3} className="none">No runs yet. An error in the Journal sheet will trigger this Zap.</td></tr>}
              {e.zaps.map(z => <tr key={z.id}><td><span className="ok">Success</span></td><td><b>{z.row.id}</b> {z.row.error}</td><td>{clock(z.at)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Gmail: the sent box of the recruiting account
function GmailView({ e, onRead }: { e: Engine; onRead: () => void }) {
  const [openId, setOpenId] = useState<number | null>(null);
  const mail = e.mails.find(m => m.id === openId);
  const show = (id: number) => { setOpenId(id); const m = e.mails.find(x => x.id === id); if (m) m.read = true; onRead(); };
  return (
    <div className="gm" lang="fr">
      <aside className="gm-side"><span className="gm-logo">Gmail</span><span>Boîte de réception</span><span className="on">Messages envoyés <b>{e.mails.length}</b></span><span>Brouillons</span><p className="gm-acc">recrutement@zakaria-corp.example</p></aside>
      <div className="gm-main">
        {!mail ? (
          <ul className="gm-list">
            {e.mails.length === 0 && <li className="none">Aucun message envoyé : traitez les candidatures dans la feuille.</li>}
            {e.mails.map(m => (
              <li key={m.id}><button className={m.read ? '' : 'unread'} onClick={() => show(m.id)}>
                <span className="to">À : {m.to}</span><span className="sub"><b>{m.subject}</b> – {m.body[1]}</span><span className={`via ${m.via.toLowerCase()}`}>{m.via}</span><span className="tm">{clock(m.at)}</span>
              </button></li>
            ))}
          </ul>
        ) : (
          <article className="gm-mail">
            <button className="gm-back" onClick={() => setOpenId(null)}>← Retour</button>
            <h2>{mail.subject}</h2>
            <p className="gm-meta"><b>Zakaria Corp Recrutement</b> &lt;recrutement@zakaria-corp.example&gt;<br />à {mail.to} · {stamp(mail.at)} · envoyé par {mail.via === 'Make' ? 'le scénario Make' : 'le Zap Zapier'}</p>
            {mail.body.map((l, i) => <p key={i}>{l}</p>)}
          </article>
        )}
      </div>
    </div>
  );
}
