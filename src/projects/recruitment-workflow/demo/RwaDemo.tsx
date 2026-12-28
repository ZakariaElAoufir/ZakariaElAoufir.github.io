// The recruitment pipeline of Zakaria Corp, replayed in the page: the form, the sheet and its script, Make, Zapier and Gmail.
import { useEffect, useReducer, useRef, useState, type ReactElement } from 'react';
import {
  createEngine, dashboard, pending, processApplications, STATUS_PENDING, submitForm,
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
  { name: 'Amina Rahal', email: 'amina.rahal@example.com', position: 'Technicien CVC', language: 'FR', experience: '4' },
  { name: 'Oliver Brown', email: 'oliver.brown@example.com', position: 'Spécialiste automatisation TI', language: 'ENG', experience: '1' },
  { name: 'Karim Haddad', email: 'karim.haddad.example.com', position: 'Technicien CVC', language: 'FR', experience: '3' },
  { name: 'Léa Moreau', email: 'lea.moreau@example.com', position: 'Data analyst', language: 'FR', experience: '2' },
  { name: 'Nadia Bennani', email: 'nadia.bennani@example.com', position: 'Technicien CVC', language: 'FR', experience: '5' },
  { name: 'Hugo Petit', email: 'hugo.petit@example.com', position: 'Technicien CVC', language: 'FR', experience: '2,5 années' },
  { name: 'Salma Idrissi', email: 'salma.idrissi@example.com', position: 'Technicien CVC', language: 'FR', experience: '6 mois' },
  { name: 'Paul <a href="https://lien.example">Cliquez ici</a>', email: 'paul@example.com', position: 'Technicien CVC', language: 'FR', experience: '3' }
];
const EMPTY: Answer = { name: '', email: '', position: '', language: 'FR', experience: '' };

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (t: number) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const clock = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const statusClass = (s: string) => s === 'Qualifié' ? 'ok' : s === 'À examiner' ? 'review' : s === 'Poste fermé' ? 'closed' : s === 'Doublon' ? 'dup' : s === STATUS_PENDING ? 'wait' : s ? 'err' : '';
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
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!more) return;
    const away = (ev: MouseEvent) => { if (!moreRef.current?.contains(ev.target as Node)) setMore(false); };
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setMore(false); };
    addEventListener('mousedown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('mousedown', away); removeEventListener('keydown', esc); };
  }, [more]);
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
            <div className="more" ref={moreRef}>
              <button className="btn small ghost" aria-expanded={more} aria-haspopup="true" onClick={() => setMore(o => !o)}>{t.more}<span className="caret" aria-hidden="true" /></button>
              {more && (
                <div className="more-panel">
                  <section><h4>{t.sections[0]}</h4>
                    <button onClick={() => { setMore(false); run('menu'); }}>{t.process}<small>{t.processMenu}</small></button>
                    <button onClick={() => { setMore(false); run('hourly'); }}>{t.hourly}<small>{t.hourlyHint}</small></button>
                  </section>
                  <section><h4>{t.sections[1]}</h4>
                    {PRESETS.map((p, i) => <button key={i} onClick={() => { setMore(false); preset(p); }}>{t.presetNames[i]}<small>{p.position} · {p.experience}{/^\d+$/.test(p.experience) ? ` ${t.years(Number(p.experience))}` : ''}</small></button>)}
                  </section>
                  <section><h4>{t.sections[2]}</h4>
                    <label><input type="checkbox" checked={e.makeDown} onChange={ev => { e.makeDown = ev.target.checked; refresh(); }} /> {t.makeDown}</label>
                  </section>
                  <section><h4>{t.sections[3]}</h4>
                    <button onClick={() => { setMore(false); reset(); }}>{t.reset}</button>
                  </section>
                </div>
              )}
            </div>
            {e.makeDown && <span className="down">{t.outage}</span>}
            <span className="stat">{t.pending(pending(e))}</span>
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
        <p>{!e.last ? t.hoodIdle : e.last.processed === 0 ? t.hoodNothing : t.hoodLast(e.last.processed, e.last.sent, e.last.alerts, e.last.waiting, e.last.retries)}</p>
        <div className="pipe">
          {t.stages.map(([title, what], i) => (
            <div key={title} className={`stage${hot && i > 0 ? ' hot' : ''}${i >= 4 && e.last?.alerts ? ' alarm' : ''}`}><h3>{title}</h3><b>{totals[i]}</b><p>{what}</p></div>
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
  const set = (k: keyof Answer, v: string) => setForm({ ...form, [k]: v });
  const submit = () => { if (!form.name.trim()) return; onSent(submitForm(e, form)); setForm(EMPTY); };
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
          <label className="gf-card"><span>Années d'expérience <em>*</em></span><input required value={form.experience} onChange={ev => set('experience', ev.target.value)} placeholder="Votre réponse" /></label>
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
          <Dashboard d={d} />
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

// ---------------------------------------------------------------- the "Tableau de bord" sheet, laid out like the real one
const PIE_COLORS: Record<string, string> = { 'Qualifié': '#4285f4', 'À examiner': '#ea4335', 'Poste fermé': '#fbbc04', 'Doublon': '#34a853', 'Erreurs': '#ff6d01' };
const rate = (x: number) => `${(x * 100).toFixed(2).replace('.', ',')}%`;
function Dashboard({ d }: { d: ReturnType<typeof dashboard> }) {
  const decisions = Object.entries(d.decisions);
  const kpis: [string, string | number][] = [
    ['Exécutions', d.executions], ['Candidatures traitées', d.processed], ['Taux de qualification', rate(d.qualificationRate)],
    ["Taux d'erreur", rate(d.errorRate)], ['Durée moyenne (s)', d.averageDuration.toFixed(4).replace('.', ',')]
  ];
  // one row per sheet row; the columns are A to I like the real sheet
  const cells = (r: number): ReactElement[] => {
    const C = (k: string, v: string | number = '', cls = '') => <td key={k} className={cls}>{v}</td>;
    if (r === 1) return [C('a', 'Tableau de bord – Pipeline candidatures', 'title'), ...'BCDEFGHI'.split('').map(k => C(k))];
    if (r === 3) return [C('a', 'Indicateur', 'h'), C('b', 'Valeur', 'h'), C('c', '', 'h'), C('d', 'Décision', 'h'), C('e', 'Nombre', 'h'), C('f', '', 'h'), C('g', 'Jour', 'h'), C('h', 'Traitées', 'h'), C('i')];
    if (r >= 4 && r <= 8) {
      const k = kpis[r - 4], dec = decisions[r - 4], day = d.days[r - 4];
      return [C('a', k[0], 'kpi'), C('b', k[1], 'num'), C('c'), C('d', dec[0]), C('e', dec[1], 'num'), C('f'), C('g', day?.[0] ?? '', 'num'), C('h', day?.[1] ?? '', 'num'), C('i')];
    }
    return 'ABCDEFGHI'.split('').map(k => C(k));
  };
  return (
    <div className="gs-dash">
      <table className="gs-table dash">
        <colgroup><col className="rn" /><col style={{ width: 300 }} /><col style={{ width: 175 }} /><col style={{ width: 110 }} /><col style={{ width: 210 }} /><col style={{ width: 245 }} /><col style={{ width: 110 }} /><col style={{ width: 100 }} /><col style={{ width: 105 }} /><col style={{ width: 100 }} /></colgroup>
        <thead><tr><th className="rn" />{'ABCDEFGHI'.split('').map(l => <th key={l}>{l}</th>)}</tr></thead>
        <tbody>{Array.from({ length: 30 }, (_, i) => <tr key={i}><td className="rn">{i + 1}</td>{cells(i + 1)}</tr>)}</tbody>
      </table>
      <Pie decisions={decisions} total={decisions.reduce((s, [, v]) => s + v, 0)} />
      <Columns days={d.days} />
    </div>
  );
}

function Pie({ decisions, total }: { decisions: [string, number][]; total: number }) {
  const cx = 250, cy = 180, r = 112;
  let a0 = -Math.PI / 2;
  const slices = decisions.filter(([, v]) => v > 0).map(([k, v]) => {
    const a1 = a0 + (v / total) * Math.PI * 2, mid = (a0 + a1) / 2;
    const p = (a: number, rr = r) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    const path = v === total ? `M${cx} ${cy - r}a${r} ${r} 0 1 1 -0.01 0z` : `M${cx} ${cy}L${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}z`;
    const [ex, ey] = p(mid, r * 0.8), [ox, oy] = p(mid, r + 22), right = Math.cos(mid) >= 0, lx = right ? cx + r + 115 : cx - r - 115;
    a0 = a1;
    return { k, v, path, ex, ey, ox, oy, lx, right };
  });
  return (
    <figure className="gs-chart pie">
      <svg viewBox="0 0 500 345" role="img" aria-label="Nombre par rapport à Décision">
        <text x="18" y="34" className="ttl">Nombre par rapport à Décision</text>
        {total === 0 && <circle cx={cx} cy={cy} r={r} fill="#eee" />}
        <g transform="translate(0 20)">
          {slices.map(s => <path key={s.k} d={s.path} fill={PIE_COLORS[s.k]} stroke="#fff" strokeWidth="1" />)}
          {slices.map(s => (
            <g key={s.k} className="lbl">
              <polyline points={`${s.ex},${s.ey} ${s.ox},${s.oy} ${s.lx},${s.oy}`} />
              <text x={s.lx} y={s.oy - 5} textAnchor={s.right ? 'end' : 'start'}>{s.k}</text>
              <text x={s.lx} y={s.oy + 13} textAnchor={s.right ? 'end' : 'start'} className="pc">{(s.v / total * 100).toFixed(1).replace('.', ',')}%</text>
            </g>
          ))}
        </g>
      </svg>
    </figure>
  );
}

function Columns({ days }: { days: [string, number][] }) {
  const max = Math.max(8, Math.ceil(Math.max(0, ...days.map(([, n]) => n)) / 2) * 2);
  const ticks = [0, 1, 2, 3, 4].map(i => (max / 4) * i);
  const x0 = 46, x1 = 595, yTop = 26, yBot = 306, slot = (x1 - x0) / Math.max(1, days.length);
  const y = (n: number) => yBot - (n / max) * (yBot - yTop);
  return (
    <figure className="gs-chart cols">
      <svg viewBox="0 0 610 345" role="img" aria-label="Traitées par jour">
        {ticks.map(tk => <g key={tk}><line x1={x0} x2={x1} y1={y(tk)} y2={y(tk)} className={tk ? 'grid' : 'axis'} /><text x={x0 - 12} y={y(tk) + 4} textAnchor="end">{tk}</text></g>)}
        {days.map(([day, n], i) => (
          <g key={day}>
            <rect x={x0 + slot * i + slot * 0.2} width={slot * 0.6} y={y(n)} height={yBot - y(n)} fill="#4285f4" />
            <text x={x0 + slot * (i + 0.5)} y={yBot + 22} textAnchor="middle" className="day">{day}</text>
          </g>
        ))}
      </svg>
    </figure>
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

// ---------------------------------------------------------------- Make: the scenario page (diagram, history, usage), drawn after the real one
const ROUTES: { route: Route; nth: string; label: string; module: string; n: number; y: number }[] = [
  { route: 'FR', nth: '1st', label: 'FR', module: 'Gmail FR', n: 3, y: 70 },
  { route: 'EN', nth: '2nd', label: 'EN', module: 'Gmail ENG', n: 4, y: 215 },
  { route: 'Fermé FR', nth: '3rd', label: 'Fermé FR', module: 'Fermé FR', n: 5, y: 360 },
  { route: 'Fermé EN', nth: '4th', label: 'Fermé EN', module: 'Fermé EN', n: 6, y: 505 },
  { route: 'Recruteur', nth: '5th', label: 'Recruteur', module: 'Recruteur', n: 7, y: 650 }
];
const HOOK = { x: 120, y: 360 }, ROUTER = { x: 330, y: 360 }, GX = 600;
const ops = (r: MakeRun) => 1 + r.routes.length;
const bytes = (r: MakeRun) => JSON.stringify(r.payload).length + 190 * r.routes.length;
const makeDate = (t: number) => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const SIDE: [string, string][] = [
  ['Org', 'M4 11 12 4l8 7v9h-5v-6H9v6H4z'], ['Scenarios', 'M6 6m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M18 6m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 18m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M8 8l3 8M16 8l-3 8'],
  ['AI Agents', 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8l2 4-2 4-2-4z'], ['Credentials', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z'],
  ['Webhooks', 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'], ['Data stores', 'M5 6c0-3 14-3 14 0v12c0 3-14 3-14 0zM5 6c0 3 14 3 14 0M5 12c0 3 14 3 14 0'],
  ['Functions', 'M9 4c-3 0-2 4-2 6s-2 2-2 2 2 0 2 2-1 6 2 6M15 4c3 0 2 4 2 6s2 2 2 2-2 0-2 2 1 6-2 6'], ['Devices', 'M7 3h10v18H7zM11 18h2']
];

function MakeView({ e }: { e: Engine }) {
  const [tab, setTab] = useState<'diagram' | 'history' | 'incomplete'>('diagram');
  const [pickId, setPickId] = useState<number | null>(null);
  const [inspect, setInspect] = useState<'hook' | Route | null>(null);
  const runSel: MakeRun | undefined = e.make.find(r => r.id === pickId) ?? e.make[0];
  const taken = new Set(runSel?.routes ?? []);
  const mailOf = (route: Route) => runSel && e.mails.find(m => m.via === 'Make' && m.at === runSel.at && (route === 'Recruteur' ? m.to === runSel.payload.recruiter : m.to === runSel.payload.email.trim()));
  const credits = e.make.reduce((s, r) => s + ops(r), 0);
  const kb = e.make.reduce((s, r) => s + bytes(r), 0) / 1024;
  const pick = (id: number) => { setPickId(id); setInspect(null); setTab('diagram'); };
  return (
    <div className="mk">
      <nav className="mk-nav" aria-label="Make">
        <span className="mk-logo" aria-hidden="true"><i /><i /><i /></span>
        {SIDE.map(([name, d]) => <span key={name} className={name === 'Scenarios' ? 'on' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{name}</span>)}
      </nav>
      <div className="mk-page">
        <header className="mk-head">
          <span className="mk-back" aria-hidden="true">‹</span><h3>Zakaria Corp - Accusé de réception</h3>
          <span className="mk-active"><i />Active</span><span className="mk-edit">Edit</span><span className="mk-help">Help</span>
        </header>
        <div className="mk-tabs" role="tablist">
          {([['diagram', 'Diagram'], ['history', 'History'], ['incomplete', 'Incomplete executions']] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <div className="mk-body">
          <div className="mk-main">
            {tab === 'diagram' && <>
              <div className="mk-stage">
                <svg className="mk-canvas" viewBox="0 0 760 740" role="img" aria-label="Make scenario">
                  <defs>
                    {ROUTES.map(r => (
                      <linearGradient key={r.n} id={`mkg${r.n}`} gradientUnits="userSpaceOnUse" x1={ROUTER.x} y1={ROUTER.y} x2={GX} y2={r.y}>
                        <stop offset="0" stopColor="#7fbf5a" /><stop offset="1" stopColor="#f0675a" />
                      </linearGradient>
                    ))}
                    <linearGradient id="mkg0" gradientUnits="userSpaceOnUse" x1={HOOK.x} x2={ROUTER.x} y1="0" y2="0"><stop offset="0" stopColor="#d6457c" /><stop offset="1" stopColor="#7fbf5a" /></linearGradient>
                  </defs>
                  <line x1={HOOK.x + 50} y1={HOOK.y} x2={ROUTER.x - 52} y2={ROUTER.y} stroke="url(#mkg0)" className={`mk-link${runSel ? ' on' : ''}`} />
                  {ROUTES.map(r => {
                    const on = taken.has(r.route), dx = GX - ROUTER.x, dy = r.y - ROUTER.y, len = Math.hypot(dx, dy);
                    const sx = ROUTER.x + (dx / len) * 50, sy = ROUTER.y + (dy / len) * 50, ex = GX - (dx / len) * 54, ey = r.y - (dy / len) * 54;
                    const fx = ROUTER.x + dx * 0.42, fy = ROUTER.y + dy * 0.42, w = 34 + r.label.length * 7.6 + 28;
                    return (
                      <g key={r.route} className={`mk-route${on ? ' on' : ''}${runSel && !on ? ' off' : ''}`}>
                        <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={`url(#mkg${r.n})`} className="mk-link" />
                        <g transform={`translate(${fx - w / 2} ${fy - 12})`} className="mk-filter">
                          <rect width={w} height="24" rx="12" />
                          <text x="12" y="16" className="nth">{r.nth}</text><text x="34" y="16">{r.label}</text>
                          <path transform={`translate(${w - 20} 7)`} d="M0 0h9l-3.5 4.5V10L3.5 8.5V4.5z" className="fun" />
                        </g>
                        <g className="mk-node gmail" onClick={() => setInspect(r.route)} transform={`translate(${GX} ${r.y})`}>
                          <circle cx="-40" r="17" className="ear" /><circle cx="40" r="17" className="ear" /><text x="49" y="5" className="plus">+</text>
                          <circle r="44" className="body" />
                          <path d="M-17 13V-12L0 3 17-12v25" className="mk-m" />
                          <text y="66" x="-6" className="mk-lbl">{r.module}</text><g transform={`translate(${r.module.length * 3.6 + 2} 55)`}><rect width="14" height="14" rx="2" className="num" /><text x="7" y="11" className="numt">{r.n}</text></g>
                          <text y="82" className="mk-sub">Send an email</text>
                          {on && <g transform="translate(34 -36)"><circle r="13" className="mk-bub" /><text y="4.5" className="mk-bubt">1</text></g>}
                        </g>
                      </g>
                    );
                  })}
                  <g className={`mk-node router${runSel ? ' on' : ''}`} transform={`translate(${ROUTER.x} ${ROUTER.y})`}>
                    <circle r="46" className="body" /><circle r="12" fill="#fff" />
                    <path d="M-34 0h12m-5-5 5 5-5 5M22 0h12m-5-5 5 5-5 5M17 -17l9-9m-7 0h7v7M17 17l9 9m-7 0h7v-7" className="mk-arr" />
                    <text y="70" x="-6" className="mk-lbl">Router</text><g transform="translate(22 59)"><rect width="14" height="14" rx="2" className="num" /><text x="7" y="11" className="numt">2</text></g>
                    {runSel && <g transform="translate(36 -38)"><circle r="13" className="mk-bub" /><text y="4.5" className="mk-bubt">1</text></g>}
                  </g>
                  <g className={`mk-node hook${runSel ? ' on' : ''}`} onClick={() => setInspect('hook')} transform={`translate(${HOOK.x} ${HOOK.y})`}>
                    <circle cx="44" r="17" className="ear" />
                    <circle r="48" className="body" />
                    <g className="mk-hookglyph"><circle cx="0" cy="-13" r="7" /><circle cx="-13" cy="10" r="7" /><circle cx="13" cy="10" r="7" /><path d="M-3 -6-10 4M3 -6l7 10M-6 10h12" /></g>
                    <g transform="translate(-34 34)"><circle r="17" className="bolt-bg" /><path d="M2-10-7 2h6l-2 9 9-12H0z" className="bolt" /></g>
                    <text y="74" x="-8" className="mk-lbl">Nouvelle Candidature</text><g transform="translate(72 63)"><rect width="14" height="14" rx="2" className="num" /><text x="7" y="11" className="numt">1</text></g>
                    <text y="90" className="mk-sub">Custom webhook</text>
                    {runSel && <g transform="translate(38 -40)"><circle r="13" className="mk-bub" /><text y="4.5" className="mk-bubt">1</text></g>}
                  </g>
                </svg>
                {inspect && runSel && (
                  <div className="mk-bundle" role="dialog" aria-label="Operation">
                    <button className="x" onClick={() => setInspect(null)} aria-label="Close">×</button>
                    <h4>{inspect === 'hook' ? 'Nouvelle Candidature · Output · Bundle 1' : `${ROUTES.find(r => r.route === inspect)!.module} · Operation 1`}</h4>
                    {inspect === 'hook' ? <pre>{JSON.stringify(runSel.payload, null, 2)}</pre> : (() => {
                      const m = mailOf(inspect);
                      return m ? <dl><dt>To</dt><dd>{m.to}</dd><dt>Subject</dt><dd>{m.subject}</dd><dt>Content</dt><dd>{m.body[0]} {m.body[1]}</dd></dl> : <p className="none">This route did not run for this bundle: its filter did not pass.</p>;
                    })()}
                  </div>
                )}
                {!inspect && runSel && <p className="mk-hint">Click a module to see the bundle it received or sent.</p>}
              </div>
              <UsageChart e={e} />
            </>}
            {tab !== 'diagram' && (
              <div className="mk-list">
                {tab === 'incomplete' || e.make.length === 0
                  ? <p className="none">{tab === 'incomplete' ? 'No incomplete executions. When Make is down, the webhook never receives the bundle: the application waits in the sheet and goes out on the next run.' : 'No executions yet. Process the applications in the sheet.'}</p>
                  : <table><thead><tr><th>Date</th><th>Status</th><th>Duration</th><th>Operations</th><th>Data transfer</th><th>Bundle</th></tr></thead>
                      <tbody>{e.make.map(r => <tr key={r.id} onClick={() => pick(r.id)}><td>{makeDate(r.at)}</td><td><span className="ok">Success</span></td><td>{r.routes.length} s</td><td>{ops(r)}</td><td>{bytes(r)} B</td><td>{r.payload.id} · {r.payload.decision}</td></tr>)}</tbody></table>}
              </div>
            )}
          </div>
          <aside className="mk-side">
            <section><div className="row"><h4>Scenario Usage</h4><span className="chip">Last 7 days</span></div>
              <p className="mk-big"><b className="cr">{credits}</b> credits</p><p className="mk-big"><b className="kb">{kb.toFixed(2)}</b> <small>KB</small> data transfer</p></section>
            <section><h4>Scenario properties</h4><p className="muted">Scenarios properties not yet created. Ask an organization admin to set them up on your organization dashboard.</p></section>
            <section><h4>Scenario details</h4><p className="muted">Scenario ID: 4815162</p></section>
            <section><h4>Currently active</h4><p className="muted">No run is currently active.</p></section>
            <section className="hist"><h4>History</h4>
              {e.make.length === 0 && <p className="muted">No executions yet. Process the applications in the sheet.</p>}
              <ol>
                {e.make.map(r => (
                  <li key={r.id}><button className={runSel?.id === r.id ? 'on' : ''} onClick={() => pick(r.id)}>
                    <span className="when">{makeDate(r.at)}</span><span className="ok">Success</span>
                    <span className="meta">Instant · {r.routes.length} second{r.routes.length > 1 ? 's' : ''} · {ops(r)} operations · {ops(r)} credits · {bytes(r)} B</span>
                    <span className="meta">{r.payload.id} · {r.payload.decision}</span>
                  </button></li>
                ))}
                <li className="edit">Scenario was edited by Zakaria El Aoufir</li>
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

// operations and data transfer over the last two weeks, like the chart under the real diagram
function UsageChart({ e }: { e: Engine }) {
  const today = new Date(e.now()); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, i) => new Date(today.getTime() - (13 - i) * 86_400_000));
  const per = days.map(d => e.make.filter(r => r.at >= d.getTime() && r.at < d.getTime() + 86_400_000));
  const opsDay = per.map(rs => rs.reduce((s, r) => s + ops(r), 0)), kbDay = per.map(rs => rs.reduce((s, r) => s + bytes(r), 0) / 1024);
  const maxO = Math.max(10, ...opsDay), maxK = Math.max(3.4, ...kbDay);
  const X = (i: number) => 40 + i * (900 / 13), Y = (v: number, m: number) => 112 - (v / m) * 96;
  const line = (vals: number[], m: number) => vals.map((v, i) => `${i ? 'L' : 'M'}${X(i)} ${Y(v, m)}`).join('');
  return (
    <svg className="mk-usage" viewBox="0 0 1000 136" preserveAspectRatio="none" role="img" aria-label="Operations and data transfer">
      {[0, 0.25, 0.5, 0.75, 1].map(f => <line key={f} x1="40" x2="940" y1={Y(f, 1)} y2={Y(f, 1)} className="g" />)}
      <path d={`${line(kbDay, maxK)}L940 112L40 112z`} className="area" />
      <path d={line(opsDay, maxO)} className="op" /><path d={line(kbDay, maxK)} className="kbl" />
      {opsDay.map((v, i) => <circle key={i} cx={X(i)} cy={Y(v, maxO)} r="3" className="dot" />)}
      {days.map((d, i) => <text key={i} x={X(i)} y="130" textAnchor="middle">{d.getDate()}.</text>)}
    </svg>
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
          <button className={`zp-step${step === 1 ? ' on' : ''}`} onClick={() => setStep(1)}><span className="zp-app sheets">Google Sheets</span><b>1. New Spreadsheet Row</b></button>
          <span className="zp-arrow" aria-hidden="true" />
          <button className={`zp-step${step === 2 ? ' on' : ''}`} onClick={() => setStep(2)}><span className="zp-app gmail">Gmail</span><b>2. Send Email</b></button>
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
