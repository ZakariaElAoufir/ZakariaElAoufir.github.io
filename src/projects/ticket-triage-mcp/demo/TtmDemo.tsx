// Ticket Triage MCP replayed in the page: a chat with a scripted assistant, the real review panel, and what goes through the server.
import { useEffect, useReducer, useRef, useState } from 'react';
import { Session, type ChatItem, type Client, type LogEntry, type Request, type Step, type Workspace } from './logic';
import { ReviewPanel } from './Panels';
import { strings } from './strings';
import './demo.css';

type Lang = 'fr' | 'en';
type Tab = 'log' | 'db' | 'github';
type T = (typeof strings)['fr'];
const STEPS: Step[] = ['classify', 'merge', 'undo', 'error', 'publish', 'client'];
const TITLES: Record<string, string> = {
  list_tickets: 'List tickets', list_history: 'Show the history', propose_classification: 'Propose a classification', propose_merges: 'Propose merging duplicates',
  propose_unmerge: 'Propose undoing a merge', show_unpublished: 'Show unpublished changes', resolve_proposal: "Apply the user's decision"
};
const label = (t: T, s: Session, r: Request, id?: number) => r === 'unmerge' ? `${t.requests[r]} ${id}` : r === 'duplicates' && s.github ? t.allDuplicates : t.requests[r];
const Icon = ({ name }: { name: string }) => <svg className="i" aria-hidden="true"><use href={`/icons.svg#${name}`} /></svg>;
const clock = (t: number) => new Date(t).toLocaleTimeString('en-GB');
const pretty = (text: string) => { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; } };
const cut = (text: string, max = 1400) => text.length > max ? `${text.slice(0, max)}\n…` : text;

export default function TtmDemo({ lang }: { lang: Lang }) {
  const t = strings[lang] as T;
  const sessions = useRef<Record<Workspace, Session> | null>(null);
  const [ready, setReady] = useState(false);
  if (ready && !sessions.current) sessions.current = { support: new Session('support', lang), github: new Session('github', lang) };
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [where, setWhere] = useState<Workspace>('support');
  const [shown, setShown] = useState(0);
  const [tab, setTab] = useState<Tab>('log');
  const [full, setFull] = useState(false);
  const [more, setMore] = useState(false);
  const [notice, setNotice] = useState('');
  const moreRef = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!more) return;
    const away = (e: MouseEvent) => { if (!moreRef.current?.contains(e.target as Node)) setMore(false); };
    addEventListener('mousedown', away);
    return () => removeEventListener('mousedown', away);
  }, [more]);
  useEffect(() => {
    document.body.classList.toggle('demo-locked', full);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (more) setMore(false); else setFull(false); } };
    addEventListener('keydown', esc);
    return () => { removeEventListener('keydown', esc); document.body.classList.remove('demo-locked'); };
  }, [full, more]);

  const s = sessions.current?.[where];
  const total = s?.chat.length ?? 0;
  // The answer arrives piece by piece, with the last question kept at the top of the chat.
  useEffect(() => {
    const box = thread.current;
    const questions = box?.querySelectorAll<HTMLElement>('.ch-user');
    const last = questions?.[questions.length - 1];
    if (box && last) box.scrollTo({ top: last.offsetTop - 16 });
    if (shown >= total) return;
    const timer = setTimeout(() => setShown(n => n + 1), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420);
    return () => clearTimeout(timer);
  }, [shown, total, where]);

  if (!s || !sessions.current) return <div className="ttm"><div className="wide"><div className="window waiting" /></div></div>;
  const busy = shown < total;
  const items = s.chat.slice(0, shown);
  const log = busy ? s.log.slice(0, items.at(-1)?.log ?? 0) : s.log;

  const ask = (request: Request) => { if (busy) return; setMore(false); setNotice(''); s.ask(request); setShown(n => n + 1); refresh(); };
  const go = (w: Workspace) => {
    if (w === where) return;
    const next = sessions.current![w];
    next.reopen();
    setWhere(w); setShown(next.chat.length); setNotice('');
    if (w === 'support' && tab === 'github') setTab('log');
  };
  const incident = (kind: 'elsewhere' | 'edit', run: () => number | undefined) => { const id = run(); setMore(false); if (id) setNotice(t.happened[kind](id)); refresh(); };
  const reset = () => { sessions.current = { support: new Session('support', lang), github: new Session('github', lang) }; setWhere('support'); setShown(0); setTab('log'); setNotice(''); setMore(false); refresh(); };
  const both = Object.values(sessions.current);
  const done = new Set(both.flatMap(x => [...x.steps]));
  const count = (f: (l: LogEntry) => boolean) => both.reduce((n, x) => n + x.log.filter(f).length, 0);
  const totals = [
    both.reduce((n, x) => n + new Set(x.log.filter(l => l.name === 'list_tickets').flatMap(l => { try { return (JSON.parse(l.answer).tickets as { id: number }[]).map(i => i.id); } catch { return []; } })).size, 0),
    both.reduce((n, x) => n + x.chat.reduce((m, i) => m + (i.kind === 'form' || (i.kind === 'panel' && i.tool.startsWith('propose')) ? i.tokens.length : 0), 0), 0),
    count(l => l.from === 'panel' && l.name === 'resolve_proposal') + count(l => l.from === 'form'),
    both.reduce((n, x) => n + x.store.historyRows.length, 0),
    sessions.current.github.store.historyRows.filter(h => h.action === 'published').length
  ];
  const tabs: Tab[] = where === 'github' ? ['log', 'db', 'github'] : ['log', 'db'];

  return (
    <div className="ttm">
      <div className="wide">
        <div className={`window${full ? ' max' : ''}`}>
          <div className="chrome">
            <span className="dots"><i /><i /><i /></span>
            <div className="btabs" role="tablist">
              {(['support', 'github'] as const).map(w => (
                <button key={w} className="btab" role="tab" aria-selected={where === w} disabled={busy} onClick={() => go(w)}>
                  <i style={{ ['--logo' as string]: `url(/logos/${w === 'github' ? 'github' : 'document'}.svg)` }} />{t.conversations[w]}
                </button>
              ))}
            </div>
            <button className="btn small ghost full-btn" aria-pressed={full} onClick={() => setFull(f => !f)}><Icon name="layers" />{full ? t.exitFullscreen : t.fullscreen}</button>
          </div>

          <div className="ctrl">
            <span className="lab">{t.scenario}</span>
            <div className="more" ref={moreRef}>
              <button className="btn small ghost" aria-expanded={more} aria-haspopup="true" onClick={() => setMore(o => !o)}>{t.more}<span className="caret" aria-hidden="true" /></button>
              {more && (
                <div className="more-panel">
                  <section><h4>{t.sections[0]}</h4>
                    <button disabled={busy || !s.canChangeElsewhere()} onClick={() => incident('elsewhere', () => s.changeElsewhere())}>{t.incidents.elsewhere[0]}<small>{s.canChangeElsewhere() ? t.incidents.elsewhere[1] : t.incidents.elsewhereNone}</small></button>
                    <button disabled={busy} onClick={() => ask('forbidden')}>{t.incidents.forbidden[0]}<small>{t.incidents.forbidden[1]}</small></button>
                    <button disabled={busy} onClick={() => ask('alone')}>{t.incidents.alone[0]}<small>{t.incidents.alone[1]}</small></button>
                    {s.github && <>
                      <button disabled={busy || !s.canEditIssue()} onClick={() => incident('edit', () => s.editIssue())}>{t.incidents.edit[0]}<small>{s.canEditIssue() ? t.incidents.edit[1] : t.incidents.editNone}</small></button>
                      <label><input type="checkbox" checked={s.github.down} onChange={e => { s.github!.down = e.target.checked; setMore(false); refresh(); }} /><span>{t.incidents.down[0]}<small>{t.incidents.down[1]}</small></span></label>
                    </>}
                  </section>
                  <section><h4>{t.sections[1]}</h4>
                    {(['panel', 'form', 'none'] as Client[]).map(c => (
                      <label key={c}><input type="radio" name="ttm-client" checked={s.client === c} disabled={busy} onChange={() => { both.forEach(x => { x.client = c; }); setMore(false); refresh(); }} /><span>{t.clients[c][0]}<small>{t.clients[c][1]}</small></span></label>
                    ))}
                  </section>
                  <section><h4>{t.sections[2]}</h4><button onClick={reset}>{t.reset}</button></section>
                </div>
              )}
            </div>
            {s.client !== 'panel' && <span className="flag">{t.clients[s.client][0]}</span>}
            {s.github?.down && <span className="flag">{t.incidents.down[0]}</span>}
            <span className="stat">{t.conversationHint[where]}</span>
          </div>

          <div className="app">
            <div className="ch">
              <div className="ch-thread" ref={thread} aria-live="polite">
                {items.length === 0 && <div className="ch-empty"><h3>{t.emptyTitle}</h3><p>{t.emptyText[where]}</p></div>}
                {items.map((item, i) => <Item key={'key' in item && item.kind !== 'say' ? item.key : `${where}${i}`} item={item} s={s} t={t} onChange={() => { setNotice(''); refresh(); }} onAnswer={() => { setShown(s.chat.length); refresh(); }} />)}
                {busy && <div className="ch-busy" aria-hidden="true"><i /><i /><i /></div>}
              </div>
              {notice && <p className="ch-notice" role="status">{notice}</p>}
              <div className="ch-composer">
                <span>{t.ask}</span>
                <div>{s.available().map(r => <button key={r} disabled={busy} onClick={() => ask(r)}>{label(t, s, r, s.lastMerged())}</button>)}</div>
              </div>
            </div>
            <div className="in">
              <div className="in-tabs" role="tablist">{tabs.map(x => <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)}>{t.tabs[x]}</button>)}</div>
              {tab === 'log' && <Log key={where} log={log} t={t} />}
              {tab === 'db' && <Database key={where} s={s} t={t} />}
              {tab === 'github' && s.github && <GitHub s={s} t={t} />}
            </div>
          </div>
        </div>
      </div>

      <section className="hood" aria-live="polite">
        <h2>{t.hoodTitle}</h2>
        <p>{t.hood}</p>
        <div className="pipe">{t.stages.map(([title, what], i) => <div key={title} className={`stage${totals[i] ? ' hot' : ''}`}><h3>{title}</h3><b>{totals[i]}</b><p>{what}</p></div>)}</div>
        <h2 className="try-title">{t.tryTitle}</h2>
        <ol className="steps">{STEPS.map(x => <li key={x} className={done.has(x) ? 'done' : ''}><h3><i />{t.steps[x][0]}</h3><p>{t.steps[x][1]}</p></li>)}</ol>
        <p className="note">{t.note[0]}<b>{t.note[1]}</b>{t.note[2]}</p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- the chat
function Item({ item, s, t, onChange, onAnswer }: { item: ChatItem; s: Session; t: T; onChange: () => void; onAnswer: () => void }) {
  switch (item.kind) {
    case 'user': return <p className="ch-user">{label(t, s, item.request, item.id)}</p>;
    case 'call': return <p className={`ch-call${item.isError ? ' bad' : ''}`}><b>{TITLES[item.tool]}</b> {item.isError ? t.failedCall : t.called}</p>;
    case 'say': return (
      <div className="ch-say">
        <p>{t.say[item.key](item.count ?? 0)}</p>
        {item.tickets && <ul>{item.tickets.map(x => <li key={x.id}><b>#{x.id}</b> {x.title}<small>{x.status === 'new' ? 'new' : `${x.status}${x.category ? `, ${x.category}` : ''}`}</small></li>)}</ul>}
        {item.text && <blockquote>{item.text}</blockquote>}
      </div>
    );
    case 'panel': return (
      <div className="ch-widget">
        <p className="ch-call"><b>{TITLES[item.tool]}</b> ticket-triage</p>
        <div className="pr"><ReviewPanel view={item.view} tokens={item.tokens} past={item.past} decide={(...args) => { const outcome = s.decide(...args); onChange(); return outcome; }} /></div>
      </div>
    );
    case 'form': return <Form item={item} t={t} onSubmit={answers => { s.answer(item.key, answers); onAnswer(); }} />;
  }
}

function Form({ item, t, onSubmit }: { item: Extract<ChatItem, { kind: 'form' }>; t: T; onSubmit: (answers: boolean[]) => void }) {
  const [answers, setAnswers] = useState(() => item.questions.map(() => false));
  const sent = item.answer !== undefined;
  return (
    <form className="ch-form" onSubmit={e => { e.preventDefault(); onSubmit(answers); }}>
      <h3>{t.form.title}</h3>
      {item.questions.map((q, i) => (
        <fieldset key={i} disabled={sent}>
          <p>{q}</p>
          <label><input type="checkbox" checked={answers[i]} onChange={e => setAnswers(answers.map((a, j) => j === i ? e.target.checked : a))} />{t.form.approve}</label>
        </fieldset>
      ))}
      {sent ? <p className="ch-sent">{t.form.sent}</p> : <button>{t.form.submit}</button>}
    </form>
  );
}

// ---------------------------------------------------------------- behind the chat
function Log({ log, t }: { log: LogEntry[]; t: T }) {
  const [toggled, setToggled] = useState<Set<number>>(new Set());
  if (log.length === 0) return <p className="in-empty">{t.logEmpty}</p>;
  const spotlight = log.filter(l => l.tokens?.some(Boolean) || l.isError).at(-1)?.id;
  return (
    <ol className="lg">
      {[...log].reverse().map(l => {
        const open = toggled.has(l.id) !== (l.id === spotlight);
        const tokens = l.tokens?.filter(Boolean) ?? [];
        return (
          <li key={l.id} className={`${l.from}${l.isError ? ' bad' : ''}`}>
            <button aria-expanded={open} onClick={() => setToggled(old => { const next = new Set(old); if (!next.delete(l.id)) next.add(l.id); return next; })}>
              <span className="lg-from">{t.from[l.from]}</span><time>{clock(l.time)}</time>
              <code>{l.method} <b>{l.name}</b></code>
              {tokens.length > 0 && <span className="lg-lock"><Icon name="lock" />{tokens.length}</span>}
            </button>
            {open && <div className="lg-body">
              {l.args !== undefined && <><h4>{t.args}</h4><pre>{cut(JSON.stringify(l.args, null, 2))}</pre></>}
              <h4>{l.from === 'assistant' ? t.seen : t.seenPanel}</h4><pre>{cut(pretty(l.answer))}</pre>
              {tokens.length > 0 && <div className="lg-secret"><h4><Icon name="lock" />{t.secret(tokens.length)}</h4><p>{t.secretHint}</p><pre>{cut(tokens.join('\n'), 200)}</pre></div>}
            </div>}
          </li>
        );
      })}
    </ol>
  );
}

function Database({ s, t }: { s: Session; t: T }) {
  const names = ['tickets', 'history', 'outcomes', ...(s.github ? ['published'] : [])];
  const [table, setTable] = useState('tickets');
  type Cell = string | number | null;
  let head: string[], rows: Cell[][];
  if (table === 'tickets') {
    head = ['id', 'title', 'status', 'category', 'priority', 'duplicate_of', ...(s.github ? ['closed_at'] : [])];
    rows = [...s.store.tickets].sort((a, b) => b.id - a.id).map(x => [x.id, x.title, x.status, x.category, x.priority, x.duplicateOf, ...(s.github ? [x.closedAt?.slice(0, 16) ?? null] : [])]);
  } else if (table === 'history') {
    head = ['id', 'ticket_id', 'action', 'detail', 'undoes', 'previous_category', 'previous_priority'];
    rows = [...s.store.historyRows].reverse().map(h => [h.id, h.ticketId, h.action, h.detail, h.undoes, h.previousCategory, h.previousPriority]);
  } else if (table === 'outcomes') {
    head = ['token', 'status', 'message'];
    rows = [...s.store.outcomes].reverse().map(([token, o]) => [token, o.status, o.message]);
  } else {
    head = ['ticket_id', 'category', 'priority', 'duplicate_of', 'labels'];
    rows = [...s.store.publishedRows].map(([id, p]) => [id, p.category, p.priority, p.duplicateOf, JSON.stringify(p.labels)]);
  }
  return (
    <div className="db">
      <div className="db-names">{names.map(n => <button key={n} aria-pressed={table === n} onClick={() => setTable(n)}>{n}</button>)}<span>{t.rows(rows.length)}</span></div>
      {rows.length === 0 ? <p className="in-empty">{t.noRows}</p> : <div className="db-scroll"><table>
        <thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={String(r[0])} className={table === 'tickets' && r[2] === 'merged' ? 'gone' : ''}>{r.map((c, i) => <td key={i} className={c === null ? 'null' : ''}>{c ?? 'NULL'}</td>)}</tr>)}</tbody>
      </table></div>}
    </div>
  );
}

function GitHub({ s, t }: { s: Session; t: T }) {
  const [closed, setClosed] = useState(false);
  const issues = s.github!.issues;
  const count = (c: boolean) => issues.filter(i => (i.closedAt !== null) === c).length;
  const list = issues.filter(i => (i.closedAt !== null) === closed).sort((a, b) => b.number - a.number);
  return (
    <div className="gh">
      <h3>{s.github!.repository}</h3>
      <div className="gh-tabs">{[false, true].map(c => <button key={String(c)} aria-pressed={closed === c} onClick={() => setClosed(c)}>{count(c)} {(c ? t.issue.closed : t.issue.open)(count(c))}</button>)}</div>
      {list.length === 0 && <p className="in-empty">{t.issue.none}</p>}
      <ul>{list.map(i => (
        <li key={i.number}><details>
          <summary><b>{i.title}</b>{i.labels.map(l => <span key={l} className={`gh-label ${l.split(':')[0]!.replace(/ /g, '-')}`}>{l}</span>)}<small>#{i.number}, {i.user}{i.duplicateOf ? `, ${t.issue.duplicate(i.duplicateOf)}` : ''}</small></summary>
          {i.body.split(/(<!--[\s\S]*?-->)/g).filter(x => x.trim()).map((part, k) => part.startsWith('<!--')
            ? <div key={k} className="gh-hidden"><pre>{part}</pre><p>{t.issue.hidden}</p></div> : <p key={k}>{part.trim()}</p>)}
        </details></li>
      ))}</ul>
    </div>
  );
}
