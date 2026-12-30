// The review panel shown inside the chat: a port of ui/ in the repository, with the same screens and texts.
import { useState, type ReactNode } from 'react';
import type { PastOutcome, View } from './logic';
import { ACTIONS, PRIORITIES, type Activity, type Classification, type Outcome, type Ticket } from './store';

export type Decide = (token: string, decision: 'approve' | 'reject', tickets?: Classification[]) => Outcome;
interface Decidable { token: string; past?: PastOutcome }
type Of<K extends View['kind']> = Extract<View, { kind: K }>;

const when = (iso: string) => new Date(iso).toLocaleString('en-GB');
const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export function ReviewPanel({ view, tokens, past, decide }: { view: View; tokens: string[]; past: (PastOutcome | undefined)[]; decide: Decide }) {
  const decidables: Decidable[] = tokens.map((token, i) => ({ token, past: past[i] }));
  if (view.kind === 'history') return <HistoryList {...view} decidables={decidables} decide={decide} />;
  if (view.kind === 'publish') return <PublicationList {...view} decidables={decidables} decide={decide} />;
  if (view.kind === 'classify') return <ClassificationReview {...view} {...decidables[0]!} decide={decide} />;
  const count = view.items.length;
  const merge = view.kind === 'merge';
  return (
    <>
      <h3>{!merge ? 'Undo this merge?' : count === 1 ? 'Is this a duplicate?' : `Are these ${count} pairs duplicates?`}</h3>
      {view.items.map((item, i) => (
        <PairReview key={tokens[i]} {...item} {...decidables[i]!} decide={decide} approve={merge ? 'Merge' : 'Separate'} reject={merge ? 'Ignore' : 'Keep merged'} />
      ))}
    </>
  );
}

function PairReview({ duplicate, original, reason, token, past, decide, approve, reject }: Decidable & { duplicate: Ticket; original: Ticket; reason?: string; decide: Decide; approve: string; reject: string }) {
  const label = `Tickets ${duplicate.id} and ${original.id}`;
  return (
    <section className="pr-item" aria-label={label}>
      <div className="pr-pair">
        <TicketCard ticket={original} position="Original, kept" />
        <TicketCard ticket={duplicate} position="Duplicate" />
      </div>
      {reason && <p className="pr-muted"><strong>Assistant's reason:</strong> {reason}</p>}
      <Decision label={label} approve={approve} reject={reject} past={past} onDecide={decision => decide(token, decision)} />
    </section>
  );
}

const TicketCard = ({ ticket, position }: { ticket: Ticket; position: string }) => (
  <article>
    <Expandable ticket={ticket}>
      <span className="pr-muted">#{ticket.id} · {position}</span>
      <strong>{ticket.title}</strong>
      <span className="pr-muted">{ticket.requester}, {when(ticket.createdAt)}</span>
    </Expandable>
  </article>
);

/** Shows the essentials of a ticket. Clicking them reveals its description. */
const Expandable = ({ ticket, children }: { ticket: Ticket; children: ReactNode }) => (
  <details>
    <summary><span className="pr-essentials">{children}</span></summary>
    <div className="pr-description"><p>{ticket.description || 'No description.'}</p></div>
  </details>
);

function ClassificationReview({ items, categories, token, past, decide }: Of<'classify'> & Decidable & { decide: Decide }) {
  const [rows, setRows] = useState(() => items.map(({ proposed }) => ({ proposed, kept: true })));
  const [locked, setLocked] = useState(past !== undefined);
  const kept = rows.filter(r => r.kept).map(r => r.proposed);
  const update = (index: number, change: { kept?: boolean; proposed?: Classification }) => setRows(rows.map((r, i) => i === index ? { ...r, ...change } : r));
  return (
    <>
      <h3>{items.length === 1 ? 'Classify this ticket?' : `Classify ${items.length} tickets?`}</h3>
      <ul>
        {items.map(({ ticket }, i) => {
          const { proposed, kept } = rows[i]!;
          return (
            <li key={ticket.id} className={kept ? '' : 'skipped'}>
              <div className="pr-ticket">
                {!past && <input type="checkbox" aria-label={`Classify ticket ${ticket.id}`} checked={kept} disabled={locked} onChange={e => update(i, { kept: e.target.checked })} />}
                <Expandable ticket={ticket}>
                  <strong>#{ticket.id} {ticket.title}</strong>
                  <span className="pr-muted">{past ? 'Before' : 'Now'}: {ticket.category ? `${ticket.category}, ${ticket.priority}` : 'not classified'}</span>
                </Expandable>
              </div>
              {!past && <>
                <Choice label={`Category of ticket ${ticket.id}`} options={categories} value={proposed.category} disabled={locked || !kept} onChange={category => update(i, { proposed: { ...proposed, category } })} />
                <Choice label={`Priority of ticket ${ticket.id}`} options={PRIORITIES} value={proposed.priority} disabled={locked || !kept} onChange={priority => update(i, { proposed: { ...proposed, priority } })} />
              </>}
            </li>
          );
        })}
      </ul>
      <Decision label="Classification" approve={kept.length === 1 ? 'Classify 1 ticket' : `Classify ${kept.length} tickets`} reject="Reject all" past={past} canApprove={kept.length > 0}
        onDecide={decision => { setLocked(true); return decide(token, decision, decision === 'approve' ? kept : undefined); }} />
    </>
  );
}

const Choice = <T extends string>({ label, options, value, disabled, onChange }: { label: string; options: readonly T[]; value: T; disabled: boolean; onChange: (v: T) => void }) => (
  <select aria-label={label} value={value} disabled={disabled} onChange={e => onChange(e.target.value as T)}>{options.map(o => <option key={o}>{o}</option>)}</select>
);

function Decision({ label, approve, reject, canApprove = true, past, onDecide }: { label: string; approve: string; reject: string; canApprove?: boolean; past?: PastOutcome; onDecide: (d: 'approve' | 'reject') => Outcome }) {
  const [outcome, setOutcome] = useState<PastOutcome | undefined>(past);
  return (
    <div className="pr-decision" aria-live="polite">
      {outcome ? <p className={`pr-${outcome.status}`}>{outcome.message}</p> : <>
        <button className="primary" disabled={!canApprove} aria-label={`${approve}: ${label}`} onClick={() => setOutcome(onDecide('approve'))}>{approve}</button>
        <button aria-label={`${reject}: ${label}`} onClick={() => setOutcome(onDecide('reject'))}>{reject}</button>
      </>}
    </div>
  );
}

// ---------------------------------------------------------------- history
const PAGE_SIZE = 10;
const dayOf = (e: Activity) => new Date(e.createdAt).toDateString();
const formatDay = (day: string) => new Date(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function HistoryList({ total, entries, decidables, decide }: Of<'history'> & { decidables: Decidable[]; decide: Decide }) {
  const [filter, setFilter] = useState({ search: '', action: '', day: '' });
  const [page, setPage] = useState(0);
  if (entries.length === 0) return <p>No changes to show.</p>;
  const update = (change: Partial<typeof filter>) => { setFilter({ ...filter, ...change }); setPage(0); };
  const words = filter.search.toLowerCase().split(/\s+/);
  const found = entries.filter(e => (!filter.action || e.action === filter.action) && (!filter.day || filter.day === 'week' || dayOf(e) === filter.day)
    && words.every(w => `#${e.ticketId} ${e.title} ${e.action} ${e.detail}`.toLowerCase().includes(w)));
  const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const start = page * PAGE_SIZE;
  const visible = new Set(found.slice(start, start + PAGE_SIZE));
  const days = [...new Set(entries.map(dayOf))].map(day => [day, entries.filter(e => dayOf(e) === day)] as const);
  const decidableOf = new Map(entries.map((e, i) => [e.id, decidables[i]]));
  return (
    <>
      <h3>{total === 1 ? '1 change' : `${total} changes`}</h3>
      {decidables.some(d => d.past?.expired) && <p className="pr-muted">This list is from earlier. To undo a change, ask the assistant to show the history again.</p>}
      <div className="pr-filters">
        <label>Search<input type="search" placeholder="#47, printer…" value={filter.search} onChange={e => update({ search: e.target.value })} /></label>
        <label>Action<select value={filter.action} onChange={e => update({ action: e.target.value })}><option value="">All</option>{ACTIONS.map(a => <option key={a} value={a}>{capitalize(a)}</option>)}</select></label>
        <label>Date<select value={filter.day} onChange={e => update({ day: e.target.value })}><option value="">Any day</option><option value="week">Last 7 days</option>{days.map(([day, list]) => <option key={day} value={day}>{formatDay(day)} ({list.length})</option>)}</select></label>
      </div>
      {/* Rows are hidden rather than removed, so they keep the result of their undo. */}
      {days.map(([day, list]) => (
        <section key={day} className="pr-day" aria-label={formatDay(day)} hidden={!list.some(e => visible.has(e))}>
          <h4>{formatDay(day)}</h4>
          <ol className="pr-history">
            {list.map(e => (
              <li key={e.id} hidden={!visible.has(e)}>
                <span className="pr-action">{capitalize(e.action)}</span>
                <span className="pr-change"><strong>#{e.ticketId} {e.title}</strong><span>{e.detail}</span><time className="pr-muted" dateTime={e.createdAt}>{new Date(e.createdAt).toLocaleTimeString('en-GB')}</time></span>
                {e.undone ? <span className="pr-muted">Undone</span> : decidableOf.get(e.id)?.token && !decidableOf.get(e.id)?.past?.expired && <Undo {...decidableOf.get(e.id)!} label={`${e.action}, ticket ${e.ticketId}`} decide={decide} />}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <nav className="pr-pages" aria-label="Pages">
        <p className="pr-muted" aria-live="polite">{found.length === 0 ? 'No change matches.' : `${start + 1}–${start + visible.size} of ${found.length}`}</p>
        {pages > 1 && <><button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><button disabled={page === pages - 1} onClick={() => setPage(page + 1)}>Next</button></>}
      </nav>
    </>
  );
}

function Undo({ token, past, label, decide }: Decidable & { label: string; decide: Decide }) {
  const [asking, setAsking] = useState(false);
  const [outcome, setOutcome] = useState<PastOutcome | undefined>(past);
  return (
    <div className="pr-undo" aria-live="polite">
      {outcome ? <p className={`pr-${outcome.status}`}>{outcome.message}</p> : <>
        {asking && <button className="primary" aria-label={`Confirm undo: ${label}`} onClick={() => setOutcome(decide(token, 'approve'))}>Confirm undo</button>}
        {/* Turns into Cancel in the same place, so a double click cannot undo anything. */}
        <button aria-label={`${asking ? 'Cancel undo' : 'Undo'}: ${label}`} onClick={() => setAsking(!asking)}>{asking ? 'Cancel' : 'Undo'}</button>
      </>}
    </div>
  );
}

// ---------------------------------------------------------------- publishing
function PublicationList({ repository, total, items, decidables, decide }: Of<'publish'> & { decidables: Decidable[]; decide: Decide }) {
  // An issue edited since the decision must be read again, so it is left out at first.
  const [rows, setRows] = useState<{ selected: boolean; outcome?: PastOutcome }[]>(() => items.map(({ edited }, i) => {
    const past = decidables[i]?.past;
    return { selected: past ? past.status === 'approved' : !edited, outcome: past };
  }));
  if (items.length === 0) return <p>Everything is already published on GitHub.</p>;
  const isDone = (i: number) => rows[i]?.outcome?.status === 'approved';
  const selected = items.flatMap((_, i) => rows[i]?.selected && !isDone(i) ? [i] : []);
  const remaining = items.filter((_, i) => !isDone(i)).length;
  /** One ticket at a time, and stops at the first problem. */
  const publish = () => {
    const next = [...rows];
    for (const i of selected) {
      const outcome = decide(decidables[i]!.token, 'approve');
      next[i] = { outcome, selected: outcome.status === 'approved' };
      if (outcome.status === 'failed') break;
    }
    setRows(next);
  };
  return (
    <>
      <h3>{total === 1 ? 'Publish this change?' : `Publish ${total} changes?`}</h3>
      <p className="pr-muted">They will be visible to everyone who can see {repository}, and GitHub may notify people.</p>
      <ul className="pr-publications">
        {items.map(({ ticket, steps, edited }, i) => {
          const outcome = rows[i]?.outcome;
          return (
            <li key={ticket.id}>
              <div className="pr-ticket">
                <input type="checkbox" aria-label={`Publish ticket ${ticket.id}`} checked={rows[i]!.selected} disabled={isDone(i) || decidables[i]?.past !== undefined}
                  onChange={e => setRows(rows.map((r, j) => j === i ? { ...r, selected: e.target.checked } : r))} />
                <Expandable ticket={ticket}>
                  <strong>#{ticket.id} {ticket.title}</strong>
                  {steps.map(s => <span key={s}>{capitalize(s)}</span>)}
                  {edited && !outcome && <span className="pr-failed">Edited on GitHub since your decision. Read it again.</span>}
                  {outcome && <span className={`pr-${outcome.status}`}>{outcome.status === 'approved' ? 'Published' : outcome.message}</span>}
                </Expandable>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="pr-decision">
        <p className="pr-muted" aria-live="polite">{remaining === 0 ? 'All published.' : 'What you leave out stays waiting.'}</p>
        {remaining > 0 && <button className="primary" disabled={selected.length === 0} onClick={publish}>Publish {selected.length} to GitHub</button>}
      </div>
    </>
  );
}
