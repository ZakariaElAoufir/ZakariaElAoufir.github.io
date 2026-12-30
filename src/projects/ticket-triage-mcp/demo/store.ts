// The rules of the real server, without SQLite: tickets, history, approval desk and publisher.
// Same names, order of checks and messages as src/ticket-store.ts, approval-desk.ts, github.ts and publisher.ts in the repository.

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export const ACTIONS = ['classified', 'merged', 'unmerged', 'published'] as const;
export type Priority = (typeof PRIORITIES)[number];
export type Action = (typeof ACTIONS)[number];

export interface Ticket {
  id: number; title: string; description: string; requester: string; createdAt: string;
  status: 'new' | 'triaged' | 'merged'; category: string | null; priority: Priority | null;
  duplicateOf: number | null; closedAt: string | null;
}
export interface Classification { id: number; category: string; priority: Priority }
export type Change =
  | { kind: 'classify'; tickets: Classification[] }
  | { kind: 'merge'; duplicateId: number; originalId: number }
  | { kind: 'unmerge'; id: number }
  | { kind: 'undo'; entryId: number; ticketId: number };
export interface HistoryRow { id: number; ticketId: number; action: Action; detail: string; createdAt: string; previousCategory: string | null; previousPriority: Priority | null; undoes: number | null }
export interface Activity { id: number; ticketId: number; title: string; action: Action; detail: string; createdAt: string; undone: boolean; undoable: boolean }
export interface Published { category: string | null; priority: Priority | null; duplicateOf: number | null; labels: string[] }
export interface Outcome { status: 'approved' | 'rejected' | 'failed'; message: string }
export type Synced = Pick<Ticket, 'id' | 'title' | 'description' | 'requester' | 'createdAt' | 'closedAt'>;

/** A request that breaks a rule. The message is meant for the assistant or the user. */
export class TicketError extends Error {}
/** The issue is not the one the user saw, so trying again is not enough. */
class OutdatedError extends TicketError {}

export const NO_LONGER_OPEN = 'This is no longer open. Ask the assistant to show it again.';
const RECEIVED = 'received duplicate ticket';
const RELEASED = 'released ticket';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Looks like the real random tokens. Nothing here needs protecting, so Math.random is enough. */
export const randomToken = () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

export class TicketStore {
  tickets: Ticket[] = [];
  historyRows: HistoryRow[] = [];
  outcomes = new Map<string, Outcome>();
  publishedRows = new Map<number, Published>();
  private editedAt = new Map<number, string>();

  constructor(readonly now: () => number) {}

  private stamp = () => new Date(this.now()).toISOString();

  list(filter: { status?: Ticket['status'] }): Ticket[] {
    return this.tickets.filter(t => t.closedAt === null && (!filter.status || t.status === filter.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id).map(t => ({ ...t }));
  }
  get(id: number): Ticket | undefined { const t = this.tickets.find(t => t.id === id); return t && { ...t }; }
  require(id: number): Ticket {
    const t = this.get(id);
    if (!t) throw new TicketError(`Ticket ${id} does not exist.`);
    return t;
  }
  private requireOpen(id: number): Ticket {
    const t = this.require(id);
    if (t.closedAt !== null) throw new TicketError(`Ticket ${id} is closed on GitHub.`);
    return t;
  }
  duplicatesOf(id: number): number[] { return this.tickets.filter(t => t.duplicateOf === id).map(t => t.id).sort((a, b) => a - b); }

  /** Changes made to all tickets, newest first. A merge is listed once, under the duplicate. */
  activity(): Activity[] {
    return this.historyRows.filter(h => !mirrored(h)).reverse().map(({ id, ticketId, action, detail, createdAt }) => ({
      id, ticketId, title: this.require(ticketId).title, action, detail, createdAt,
      undone: this.isUndone(id), undoable: id === this.latestChange(ticketId)
    }));
  }
  private isUndone(id: number) { return this.historyRows.some(h => h.undoes === id); }
  /** The one change of a ticket that can be undone: its latest, leaving out undone ones. */
  private latestChange(ticketId: number): number | undefined {
    return this.historyRows.filter(h => h.ticketId === ticketId && h.action !== 'published' && h.undoes === null && !mirrored(h) && !this.isUndone(h.id)).at(-1)?.id;
  }

  /** Checks that a change is allowed, without making it. Returns the tickets it involves. */
  preview(change: Change): Ticket[] {
    const before = this.involved(change);
    const saved = this.save();
    try { this.perform(change, 'preview'); } finally { this.restore(saved); }
    return before;
  }
  /** Makes a change the user approved: completely, or not at all. */
  apply(change: Change, before: Ticket[], approvedIn: string): void {
    for (const t of before) if (!same(this.get(t.id), t)) throw new TicketError(`Ticket ${t.id} has changed since this was shown.`);
    const saved = this.save();
    try { this.perform(change, approvedIn); } catch (error) { this.restore(saved); throw error; }
  }
  private save() { return { tickets: this.tickets.map(t => ({ ...t })), historyRows: [...this.historyRows] }; }
  private restore(s: ReturnType<TicketStore['save']>) { this.tickets = s.tickets; this.historyRows = s.historyRows; }

  private involved(change: Change): Ticket[] {
    switch (change.kind) {
      case 'classify': return change.tickets.map(({ id }) => this.require(id));
      case 'merge': return [this.require(change.duplicateId), this.require(change.originalId)];
      case 'unmerge': { const t = this.require(change.id); return t.duplicateOf === null ? [t] : [t, this.require(t.duplicateOf)]; }
      case 'undo': return [this.require(change.ticketId)];
    }
  }
  private perform(change: Change, approvedIn: string): void {
    switch (change.kind) {
      case 'classify': return this.classify(change.tickets, approvedIn);
      case 'merge': return this.merge(change.duplicateId, change.originalId, approvedIn);
      case 'unmerge': return this.unmerge(change.id, approvedIn);
      case 'undo': return this.undo(change.entryId, change.ticketId, approvedIn);
    }
  }
  private update(id: number, change: Partial<Ticket>) { this.tickets = this.tickets.map(t => t.id === id ? { ...t, ...change } : t); }

  private classify(list: Classification[], approvedIn: string): void {
    for (const { id, category, priority } of list) {
      const t = this.requireOpen(id);
      if (t.duplicateOf !== null) throw new TicketError(`Ticket ${id} is merged into ticket ${t.duplicateOf}. Classify that one instead.`);
      if (t.category === category && t.priority === priority) continue;
      this.update(id, { status: 'triaged', category, priority });
      this.record(id, 'classified', `${t.category ? `${t.category}, ${t.priority}` : 'unclassified'} -> ${category}, ${priority}`, approvedIn, t);
    }
  }
  private merge(duplicateId: number, originalId: number, approvedIn: string): void {
    if (duplicateId === originalId) throw new TicketError('A ticket cannot be merged into itself.');
    const duplicate = this.requireOpen(duplicateId);
    const original = this.requireOpen(originalId);
    if (duplicate.duplicateOf !== null) throw new TicketError(`Ticket ${duplicateId} is already merged into ticket ${duplicate.duplicateOf}.`);
    if (original.duplicateOf !== null) throw new TicketError(`Ticket ${originalId} is itself merged into ticket ${original.duplicateOf}. Use that one as the original.`);
    const attached = this.duplicatesOf(duplicateId);
    if (attached.length > 0) throw new TicketError(`Ticket ${duplicateId} is the original of ${attached.join(', ')}. Merge in the other direction, or undo those merges first.`);
    this.update(duplicateId, { status: 'merged', duplicateOf: originalId });
    this.record(duplicateId, 'merged', `merged into ticket ${originalId}`, approvedIn);
    this.record(originalId, 'merged', `${RECEIVED} ${duplicateId}`, approvedIn);
  }
  private unmerge(id: number, approvedIn: string): void {
    const t = this.require(id);
    if (t.duplicateOf === null) throw new TicketError(`Ticket ${id} is not merged.`);
    const undoes = this.latestChange(id) ?? null;
    this.update(id, { status: t.category ? 'triaged' : 'new', duplicateOf: null });
    this.record(id, 'unmerged', `separated from ticket ${t.duplicateOf}`, approvedIn, undefined, undoes);
    this.record(t.duplicateOf, 'unmerged', `${RELEASED} ${id}`, approvedIn);
  }
  /** Reverses the latest change of a ticket and records it: the original entry stays. */
  private undo(entryId: number, ticketId: number, approvedIn: string): void {
    if (this.latestChange(ticketId) !== entryId) throw new TicketError(`This change to ticket ${ticketId} was already undone, or a later one must be undone first.`);
    const t = this.require(ticketId);
    if (t.duplicateOf !== null) return this.unmerge(ticketId, approvedIn);
    const entry = this.historyRows.find(h => h.id === entryId);
    const category = entry?.previousCategory ?? null, priority = entry?.previousPriority ?? null;
    this.update(ticketId, { status: category ? 'triaged' : 'new', category, priority });
    this.record(ticketId, 'classified', `undone, back to ${category ? `${category}, ${priority}` : 'unclassified'}`, approvedIn, t, entryId);
  }
  private record(ticketId: number, action: Action, detail: string, approvedIn: string, previous?: Ticket, undoes: number | null = null): void {
    this.historyRows = [...this.historyRows, {
      id: (this.historyRows.at(-1)?.id ?? 0) + 1, ticketId, action, detail: `${detail} (approved in ${approvedIn})`, createdAt: this.stamp(),
      previousCategory: previous?.category ?? null, previousPriority: previous?.priority ?? null, undoes
    }];
  }

  // ---- GitHub
  /** Updates the copy of the issues. Classifications, merges and history stay as they are. */
  sync(list: Synced[]): void {
    for (const s of list) {
      const known = this.get(s.id);
      if (!known) {
        // An issue closed before it was ever loaded needs no triage.
        if (s.closedAt === null) this.tickets = [...this.tickets, { ...s, status: 'new', category: null, priority: null, duplicateOf: null }];
        continue;
      }
      if (known.title !== s.title || known.description !== s.description) this.editedAt.set(s.id, this.stamp());
      this.update(s.id, s);
    }
  }
  published(id: number): Published {
    const row = this.publishedRows.get(id);
    return row ? { ...row, labels: [...row.labels] } : { category: null, priority: null, duplicateOf: null, labels: [] };
  }
  /** Tickets whose decisions differ from what GitHub was last told, oldest first. */
  unpublished() {
    return [...this.tickets].sort((a, b) => a.id - b.id).filter(t => {
      const p = this.published(t.id);
      return (t.category !== p.category || t.priority !== p.priority || t.duplicateOf !== p.duplicateOf) && (t.closedAt === null || p.duplicateOf !== null);
    }).map(t => ({ ticket: { ...t }, published: this.published(t.id), edited: this.editedSinceDecision(t) }));
  }
  private editedSinceDecision(t: Ticket): boolean {
    const edits = [t.id, t.duplicateOf].map(id => (id === null ? undefined : this.editedAt.get(id)) ?? '').sort().at(-1)!;
    const decided = this.historyRows.filter(h => h.ticketId === t.id && h.action !== 'published').map(h => h.createdAt).sort().at(-1);
    return decided !== undefined && edits > decided;
  }
  saveLabels(id: number, labels: string[]): void { this.publishedRows.set(id, { ...this.published(id), labels }); }
  markPublished(id: number, published: Published, detail: string): void {
    this.publishedRows.set(id, published);
    this.record(id, 'published', detail, 'the review panel');
  }
}
/** How the original ticket records a merge or its undoing. The duplicate has its own entry. */
const mirrored = (h: HistoryRow) => h.detail.startsWith(`${RECEIVED} `) || h.detail.startsWith(`${RELEASED} `);

/** Holds proposed changes until the user decides. This is the only way to change a ticket. */
export class ApprovalDesk {
  private pending = new Map<string, { change: Change; before: Ticket[] }>();
  constructor(private store: TicketStore, readonly reach = '') {}

  submit(change: Change): { token: string; before: Ticket[] } {
    const before = this.store.preview(change);
    const token = randomToken();
    this.pending.set(token, { change, before });
    return { token, before };
  }
  approve(token: string, approvedIn: string, corrected?: Classification[]): Change {
    const { change, before } = this.take(token);
    const approved = withCorrections(change, corrected);
    this.store.apply(approved, before, approvedIn);
    return approved;
  }
  reject(token: string): void { this.take(token); }
  holds(token: string): boolean { return this.pending.has(token); }
  /** A single-use token: taken once, whatever happens next. */
  private take(token: string) {
    const proposal = this.pending.get(token);
    if (!proposal) throw new TicketError(NO_LONGER_OPEN);
    this.pending.delete(token);
    return proposal;
  }
}
/** What the user kept and possibly edited: tickets can be left out, never added. */
function withCorrections(change: Change, kept?: Classification[]): Change {
  if (!kept) return change;
  if (change.kind !== 'classify') throw new TicketError('Only classifications can be corrected.');
  const proposed = new Set(change.tickets.map(t => t.id));
  if (!kept.every(t => proposed.has(t.id))) throw new TicketError('Only the proposed tickets can be approved.');
  return { kind: 'classify', tickets: kept };
}

export function summarize(change: Change, reach: string): string {
  const outcome = change.kind === 'classify' ? `Approved. Classified: ${change.tickets.map(t => `${t.id} (${t.category}, ${t.priority})`).join(', ')}.`
    : change.kind === 'merge' ? `Approved. Ticket ${change.duplicateId} is merged into ticket ${change.originalId}.`
    : change.kind === 'unmerge' ? `Approved. Ticket ${change.id} is separated from its original.`
    : `Undone. Ticket ${change.ticketId} is back to how it was before that change.`;
  return [outcome, reach].filter(Boolean).join(' ');
}

// ---------------------------------------------------------------- GitHub, simulated in the page
export interface Issue { number: number; title: string; body: string; user: string; createdAt: string; closedAt: string | null; duplicateOf: number | null; labels: string[] }

/** Removes what GitHub does not display: HTML comments and invisible "tag" characters. */
export const visibleText = (text: string) => text.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/[\u{E0000}-\u{E007F}]/gu, '').trim();

export class FakeGitHub {
  down = false;
  constructor(readonly repository: string, public issues: Issue[], private now: () => number, private log: (method: string, path: string, body: object | undefined, answer: string) => void) {}

  private send(method: string, path: string, body?: object) {
    this.log(method, path, body, this.down ? 'no answer' : '200');
    if (this.down) throw new TicketError('GitHub could not be reached.');
  }
  private find(number: number) { return this.issues.find(i => i.number === number)!; }
  private patch(number: number, change: Partial<Issue>) { this.issues = this.issues.map(i => i.number === number ? { ...i, ...change } : i); }

  list(): Issue[] { this.send('GET', '/issues?state=all&sort=updated'); return this.issues; }
  read(number: number): Issue { this.send('GET', `/issues/${number}`); return this.find(number); }
  addLabels(number: number, labels: string[]) { this.send('POST', `/issues/${number}/labels`, { labels }); this.patch(number, { labels: [...this.find(number).labels, ...labels] }); }
  removeLabel(number: number, label: string) { this.send('DELETE', `/issues/${number}/labels/${encodeURIComponent(label)}`); this.patch(number, { labels: this.find(number).labels.filter(l => l !== label) }); }
  close(number: number, original: number) {
    this.send('PATCH', `/issues/${number}`, { state: 'closed', state_reason: 'duplicate' });
    this.patch(number, { closedAt: new Date(this.now()).toISOString(), duplicateOf: original });
  }
  reopen(number: number) { this.send('PATCH', `/issues/${number}`, { state: 'open', state_reason: 'reopened' }); this.patch(number, { closedAt: null, duplicateOf: null }); }
  /** Someone edits the issue on the website. */
  edit(number: number, addition: string) { this.patch(number, { body: `${this.find(number).body}\n\n${addition}` }); }
}

export const toTicket = (i: Issue): Synced => ({ id: i.number, title: visibleText(i.title), description: visibleText(i.body), requester: i.user, createdAt: i.createdAt, closedAt: i.closedAt });

const labelsOf = ({ category, priority }: Pick<Ticket, 'category' | 'priority'>) => category && priority ? [category, `priority: ${priority}`] : [];
const includes = (labels: string[], label: string) => labels.some(l => l.toLowerCase() === label.toLowerCase());

/** What will happen on GitHub, in plain words. */
function describe(ticket: Ticket, published: Published): string[] {
  const wanted = labelsOf(ticket), before = labelsOf(published);
  const added = wanted.filter(l => !includes(before, l));
  const removed = published.labels.filter(l => !includes(wanted, l));
  const quote = (labels: string[]) => labels.map(l => `"${l}"`).join(' and ');
  const steps: string[] = [];
  if (added.length) steps.push(`label ${quote(added)}`);
  if (removed.length) steps.push(`remove label ${quote(removed)}`);
  if (ticket.duplicateOf !== published.duplicateOf) steps.push(ticket.duplicateOf === null ? `reopen, no longer a duplicate of #${published.duplicateOf}` : `close as a duplicate of #${ticket.duplicateOf}`);
  return steps.length ? steps : ['nothing left to change'];
}

/** Sends approved changes to GitHub, one ticket at a time, when the user clicks. */
export class Publisher {
  private pending = new Map<string, { ticket: Ticket; published: Published }>();
  constructor(private github: FakeGitHub, private store: TicketStore) {}

  propose() {
    return this.store.unpublished().map(({ ticket, published, edited }) => {
      const token = randomToken();
      this.pending.set(token, { ticket, published });
      return { token, ticket, steps: describe(ticket, published), edited };
    });
  }
  holds(token: string) { return this.pending.has(token); }
  discard(token: string) { this.pending.delete(token); }

  publish(token: string): string {
    const pending = this.pending.get(token);
    if (!pending) throw new TicketError(NO_LONGER_OPEN);
    this.pending.delete(token);
    const { ticket, published } = pending;
    if (!same(this.store.get(ticket.id), ticket) || !same(this.store.published(ticket.id), published)) throw new TicketError(`Ticket ${ticket.id} has changed since this was shown.`);
    try {
      const issue = this.readUnchanged(ticket, published);
      const steps = describe(ticket, published);
      const labels = this.publishLabels(issue, ticket, published);
      if (ticket.duplicateOf !== published.duplicateOf) {
        if (ticket.duplicateOf === null) this.github.reopen(ticket.id);
        else { this.github.read(ticket.duplicateOf); this.github.close(ticket.id, ticket.duplicateOf); }
      }
      this.store.markPublished(ticket.id, { category: ticket.category, priority: ticket.priority, duplicateOf: ticket.duplicateOf, labels }, `on GitHub: ${steps.join(', ')}`);
      return `Published ticket ${ticket.id}: ${steps.join(', ')}.`;
    } catch (error) {
      // The user can try again, unless the ticket itself is the problem.
      if (!(error instanceof OutdatedError)) this.pending.set(token, { ticket, published: this.store.published(ticket.id) });
      throw error;
    }
  }
  /** Refuses to act on an issue that is no longer the one the user saw. */
  private readUnchanged(ticket: Ticket, published: Published): Issue {
    const issue = this.github.read(ticket.id);
    const { title, description, closedAt } = toTicket(issue);
    if (title !== ticket.title || description !== ticket.description) throw new OutdatedError(`Ticket ${ticket.id} was just edited on GitHub. Not published: ask to show it again, and read it first.`);
    if (closedAt !== null && published.duplicateOf === null) throw new OutdatedError(`Ticket ${ticket.id} was just closed on GitHub. Not published.`);
    return issue;
  }
  /** Labels that people added are never removed. */
  private publishLabels(issue: Issue, ticket: Ticket, published: Published): string[] {
    const wanted = labelsOf(ticket);
    const missing = wanted.filter(l => !includes(issue.labels, l));
    const outdated = published.labels.filter(l => !includes(wanted, l));
    const mine = [...published.labels, ...missing];
    if (missing.length) { this.store.saveLabels(ticket.id, mine); this.github.addLabels(ticket.id, missing); }
    for (const label of outdated) this.github.removeLabel(ticket.id, label);
    return mine.filter(l => includes(wanted, l));
  }
}
