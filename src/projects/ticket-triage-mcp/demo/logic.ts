// One conversation: the scripted assistant, the MCP client, and the server's tools as in src/server.ts and src/approval.ts of the repository.
import samples from './tickets.json';
import { github as githubKnowledge, GITHUB, HELPDESK, issues, REPOSITORY, support, type Knowledge } from './knowledge';
import {
  ApprovalDesk, FakeGitHub, NO_LONGER_OPEN, Publisher, randomToken, summarize, TicketError, TicketStore, toTicket,
  type Activity, type Change, type Classification, type Outcome, type Priority, type Ticket
} from './store';

export type Lang = 'fr' | 'en';
export type Workspace = 'support' | 'github';
/** What the MCP client can display: the review panel, a form, or neither. */
export type Client = 'panel' | 'form' | 'none';
export type Request = 'recent' | 'classify' | 'duplicates' | 'history' | 'unmerge' | 'unpublished' | 'alone' | 'forbidden';
export type Step = 'classify' | 'merge' | 'undo' | 'error' | 'publish' | 'client';

export const TOKENS_KEY = 'ticket-triage/approval-tokens';
export const REJECTED = 'Rejected. Nothing was changed.';
const READ_ONLY = 'This client cannot ask the user for approval, so tickets are read-only here. Nothing was changed.';
const MAX_PAGE_CHARACTERS = 40_000;

export type View =
  | { kind: 'classify'; categories: string[]; items: { ticket: Ticket; proposed: Classification }[] }
  | { kind: 'merge'; items: { duplicate: Ticket; original: Ticket; reason: string }[] }
  | { kind: 'unmerge'; items: { duplicate: Ticket; original: Ticket }[] }
  | { kind: 'history'; total: number; entries: Activity[] }
  | { kind: 'publish'; repository: string; total: number; items: { ticket: Ticket; steps: string[]; edited: boolean }[] };

export interface PastOutcome extends Outcome { expired?: boolean }
export interface Result { text: string; isError?: boolean; view?: View; tokens?: string[]; proposals?: { status: string; message: string }[]; tickets?: Partial<Ticket>[]; next?: number }

export interface LogEntry {
  id: number; time: number;
  from: 'assistant' | 'panel' | 'form' | 'server' | 'elsewhere';
  method: string; name: string; args?: unknown; answer: string; isError: boolean; tokens?: string[];
}
export type SayKey = 'recent' | 'proposedClassify' | 'proposedMerges' | 'proposedUnmerge' | 'history' | 'nothingLeft' | 'unpublished' | 'allPublished' | 'refused' | 'readOnly' | 'alone' | 'needsPanel' | 'answered';
export type ChatItem = { log: number } & (
  | { kind: 'user'; request: Request; id?: number }
  | { kind: 'say'; key: SayKey; tickets?: Partial<Ticket>[]; text?: string; count?: number }
  | { kind: 'call'; tool: string; isError: boolean }
  | { kind: 'panel'; key: string; tool: string; view: View; tokens: string[]; past: (PastOutcome | undefined)[] }
  | { kind: 'form'; key: string; tool: string; questions: string[]; tokens: string[]; answer?: string }
);

export class Session {
  readonly store: TicketStore;
  readonly desk: ApprovalDesk;
  readonly github?: FakeGitHub;
  readonly publisher?: Publisher;
  readonly categories: string[];
  chat: ChatItem[] = [];
  log: LogEntry[] = [];
  steps = new Set<Step>();
  client: Client = 'panel';
  private knowledge: Knowledge;
  private time: number;
  private keys = 0;

  constructor(readonly workspace: Workspace, readonly lang: Lang, start = Date.now()) {
    this.time = start;
    this.store = new TicketStore(() => this.time);
    const at = (hoursAgo: number) => new Date(start - hoursAgo * 3_600_000).toISOString();
    if (workspace === 'github') {
      this.knowledge = githubKnowledge;
      this.categories = GITHUB;
      this.github = new FakeGitHub(REPOSITORY, issues(at), () => this.time, (method, path, body, answer) => this.record('server', method, path, body, answer, answer !== '200'));
      this.store.sync(this.github.issues.map(toTicket));
      this.publisher = new Publisher(this.github, this.store);
      this.desk = new ApprovalDesk(this.store, 'Saved on this computer, not published to GitHub yet.');
    } else {
      this.knowledge = support;
      this.categories = HELPDESK;
      this.store.tickets = (samples as { id: number; title: string; description: string; requester: string; hoursAgo: number; category?: string; priority?: string }[]).map(s => ({
        id: s.id, title: s.title, description: s.description, requester: s.requester, createdAt: at(s.hoursAgo),
        status: s.category ? 'triaged' : 'new', category: s.category ?? null, priority: (s.priority as Priority) ?? null, duplicateOf: null, closedAt: null
      }));
      this.desk = new ApprovalDesk(this.store);
    }
  }

  // ---- the server
  private record(from: LogEntry['from'], method: string, name: string, args: unknown, answer: string, isError = false, tokens?: string[]) {
    this.log.push({ id: this.log.length + 1, time: this.time, from, method, name, args, answer, isError, tokens });
  }
  private call(from: 'assistant' | 'panel' | 'form', tool: string, args: object, run: () => Result): Result {
    let result: Result;
    try { result = run(); } catch (error) {
      if (!(error instanceof TicketError)) throw error;
      result = { text: error.message, isError: true };
    }
    this.record(from, 'tools/call', tool, args, result.text, result.isError, result.tokens);
    return result;
  }
  /** Reads what changed on GitHub first. Without GitHub, the last copy is used. */
  private refresh(): string | undefined {
    if (!this.github) return;
    try { this.store.sync(this.github.list().map(toTicket)); } catch (error) {
      if (!(error instanceof TicketError)) throw error;
      return `${error.message} These tickets date from ${new Date(this.time - 120_000).toISOString()}.`;
    }
  }
  private listTickets(args: { status?: Ticket['status']; includeDescription?: boolean; limit: number; offset?: number }): Result {
    return this.call('assistant', 'list_tickets', args, () => {
      const notice = this.refresh();
      const all = this.store.list({ status: args.status });
      const offset = args.offset ?? 0;
      const page: Partial<Ticket>[] = [];
      let size = 0;
      for (const t of all.slice(offset, offset + args.limit)) {
        const { description, ...rest } = t;
        const listed = args.includeDescription ? { ...rest, description } : rest;
        size += JSON.stringify(listed).length;
        if (args.includeDescription && page.length && size > MAX_PAGE_CHARACTERS) break;
        page.push(listed);
      }
      const next = offset + page.length < all.length ? offset + page.length : undefined;
      return { text: JSON.stringify({ total: all.length, tickets: page, ...(next && { nextOffset: next }), ...(notice && { notice }) }), tickets: page, next };
    });
  }
  private propose(tool: string, args: object, changes: Change[], build: (before: Ticket[][]) => View, say: SayKey) {
    let questions: string[] = [], waiting: string[] = [];
    const result = this.call('assistant', tool, args, () => {
      if (this.client === 'none') throw new TicketError(READ_ONLY);
      const submitted = changes.map(c => this.desk.submit(c));
      const tokens = submitted.map(s => s.token);
      const view = build(submitted.map(s => s.before));
      if (this.client === 'form') {
        questions = questionsFor(view); waiting = tokens;
        return { text: 'input_required: elicitation/create' };
      }
      return { text: 'Shown to the user for approval. Nothing has been changed yet. Do not say it is done: invite the user to decide in the panel, then stop.', view, tokens };
    });
    if (result.isError) { this.add({ kind: 'call', tool, isError: true }); this.say(this.client === 'none' ? 'readOnly' : 'refused', { text: result.text }); return; }
    if (waiting.length) { this.add({ kind: 'form', key: this.key(), tool, questions, tokens: waiting }); return; }
    this.show(tool, result);
    this.say(say, { count: changes.length });
  }

  // ---- the conversation
  private key = () => `k${++this.keys}`;
  private add(item: ChatItem extends infer I ? I extends ChatItem ? Omit<I, 'log'> : never : never) { this.chat.push({ ...item, log: this.log.length } as ChatItem); }
  private say(key: SayKey, extra: { tickets?: Partial<Ticket>[]; text?: string; count?: number } = {}) { this.add({ kind: 'say', key, ...extra }); }
  private show(tool: string, result: Result) {
    const tokens = result.tokens ?? [];
    this.add({ kind: 'panel', key: this.key(), tool, view: result.view!, tokens, past: this.statuses(tokens) });
  }
  /** The panel asks what was decided each time it opens, because the client rebuilds it from the original proposal. */
  private statuses(tokens: string[]): (PastOutcome | undefined)[] {
    const real = tokens.filter(Boolean);
    if (real.length === 0) return tokens.map(() => undefined);
    const { proposals = [] } = this.call('panel', 'proposal_status', { tokens: real }, () => {
      const proposals = real.map(token => this.isOpen(token) ? { status: 'open', message: '' } : this.store.outcomes.get(token) ?? { status: 'closed', message: NO_LONGER_OPEN });
      return { text: JSON.stringify({ proposals }), proposals };
    });
    return tokens.map(token => {
      const p = proposals[real.indexOf(token)];
      if (!p || p.status === 'open') return undefined;
      return p.status === 'closed' ? { status: 'failed', message: p.message, expired: true } : p as Outcome;
    });
  }
  /** The user comes back to the conversation: every panel is built again. */
  reopen() { this.chat = this.chat.map(item => item.kind === 'panel' ? { ...item, key: this.key(), past: this.statuses(item.tokens) } : item); }

  /** The requests that make sense now. */
  available(): Request[] {
    return ['recent', 'classify', 'duplicates', ...(this.publisher ? ['unpublished' as const] : []), 'history', ...(this.lastMerged() ? ['unmerge' as const] : [])];
  }
  lastMerged(): number | undefined { return this.store.historyRows.filter(h => h.action === 'merged' && this.store.get(h.ticketId)?.duplicateOf != null).at(-1)?.ticketId; }

  ask(request: Request) {
    this.time += 120_000;
    const merged = this.lastMerged();
    this.add({ kind: 'user', request, id: merged });
    if (this.client !== 'panel') this.steps.add('client');
    switch (request) {
      case 'recent': {
        const { tickets } = this.listTickets({ limit: 5 });
        this.add({ kind: 'call', tool: 'list_tickets', isError: false });
        return this.say('recent', { tickets });
      }
      case 'classify': {
        const { tickets = [] } = this.listTickets({ status: 'new', includeDescription: true, limit: 40 });
        this.add({ kind: 'call', tool: 'list_tickets', isError: false });
        const proposed = tickets.filter(t => this.knowledge.guesses[t.id!]).slice(0, 5).map(t => { const [category, priority] = this.knowledge.guesses[t.id!]!; return { id: t.id!, category, priority }; });
        if (!proposed.length) return this.say('nothingLeft');
        return this.propose('propose_classification', { tickets: proposed }, [{ kind: 'classify', tickets: proposed }],
          ([before = []]) => ({ kind: 'classify', categories: this.categories, items: before.map((ticket, i) => ({ ticket, proposed: proposed[i]! })) }), 'proposedClassify');
      }
      case 'duplicates': {
        const read = new Set<number>();
        for (let offset: number | undefined = 0; offset !== undefined;) {
          const page: Result = this.listTickets({ includeDescription: true, limit: 100, ...(offset && { offset }) });
          this.add({ kind: 'call', tool: 'list_tickets', isError: false });
          page.tickets?.forEach(t => { if (t.duplicateOf === null) read.add(t.id!); });
          offset = page.next;
        }
        const pairs = this.knowledge.pairs.filter(p => read.has(p.duplicateId) && read.has(p.originalId)).slice(0, 3).map(p => ({ duplicateId: p.duplicateId, originalId: p.originalId, reason: p[this.lang] }));
        if (!pairs.length) return this.say('nothingLeft');
        return this.merges(pairs, 'proposedMerges');
      }
      case 'forbidden': {
        const other = this.store.list({ status: 'new' })[0]?.id ?? 1;
        const [duplicateId, originalId] = merged ? [other, merged] : [other, other];
        return this.merges([{ duplicateId, originalId, reason: this.lang === 'fr' ? 'Ces tickets se ressemblent.' : 'These tickets look alike.' }], 'proposedMerges');
      }
      case 'unmerge': {
        if (!merged) return this.say('nothingLeft');
        return this.propose('propose_unmerge', { id: merged }, [{ kind: 'unmerge', id: merged }],
          before => ({ kind: 'unmerge', items: before.map(([duplicate, original]) => ({ duplicate: duplicate!, original: original! })) }), 'proposedUnmerge');
      }
      case 'history': {
        const result = this.call('assistant', 'list_history', { limit: 100 }, () => {
          const entries = this.store.activity().slice(0, 100);
          const view: View = { kind: 'history', total: this.store.activity().length, entries };
          // One token per entry, empty when it cannot be undone.
          const tokens = this.client === 'panel' ? entries.map(h => h.undoable ? this.desk.submit({ kind: 'undo', entryId: h.id, ticketId: h.ticketId }).token : '') : undefined;
          return { text: JSON.stringify(view), view, tokens };
        });
        const count = result.view!.kind === 'history' ? result.view!.total : 0;
        if (this.client === 'panel') this.show('list_history', result); else this.add({ kind: 'call', tool: 'list_history', isError: false });
        return this.say('history', { count });
      }
      case 'unpublished': {
        const result = this.call('assistant', 'show_unpublished', {}, () => {
          if (this.client !== 'panel') throw new TicketError('This client cannot display the panel needed to publish. Nothing was sent to GitHub.');
          this.refresh();
          const items = this.publisher!.propose();
          return {
            text: items.length === 0 ? 'Everything is already published.' : `${items.length} waiting, shown to the user. Nothing has been sent yet: invite them to publish in the panel, then stop.`,
            view: { kind: 'publish', repository: this.github!.repository, total: items.length, items: items.map(({ ticket, steps, edited }) => ({ ticket, steps, edited })) },
            tokens: items.map(i => i.token)
          };
        });
        if (result.isError) { this.add({ kind: 'call', tool: 'show_unpublished', isError: true }); return this.say('needsPanel', { text: result.text }); }
        this.show('show_unpublished', result);
        return this.say(result.tokens!.length ? 'unpublished' : 'allPublished', { count: result.tokens!.length });
      }
      case 'alone': {
        // The client hides this tool from the assistant. Even if it did not, the assistant has no token to give.
        const token = randomToken();
        const result = this.call('assistant', 'resolve_proposal', { token, decision: 'approve' }, () => { throw new TicketError(NO_LONGER_OPEN); });
        this.steps.add('error');
        this.add({ kind: 'call', tool: 'resolve_proposal', isError: true });
        return this.say('alone', { text: result.text });
      }
    }
  }
  private merges(pairs: { duplicateId: number; originalId: number; reason: string }[], say: SayKey) {
    const before = this.log.length;
    this.propose('propose_merges', { pairs }, pairs.map(({ duplicateId, originalId }) => ({ kind: 'merge', duplicateId, originalId })),
      tickets => ({ kind: 'merge', items: tickets.map(([duplicate, original], i) => ({ duplicate: duplicate!, original: original!, reason: pairs[i]!.reason })) }), say);
    if (this.client !== 'none' && this.log.slice(before).some(l => l.isError)) this.steps.add('error');
  }

  // ---- the user's decisions
  private isOpen = (token: string) => this.desk.holds(token) || this.publisher?.holds(token) === true;

  /** The panel's click: resolve_proposal, with the token that only the panel received. */
  decide(token: string, decision: 'approve' | 'reject', tickets?: Classification[]): Outcome {
    this.time += 5_000;
    const wasOpen = this.isOpen(token);
    let change: Change | undefined;
    const publishing = this.publisher?.holds(token) === true;
    const result = this.call('panel', 'resolve_proposal', { token, decision, ...(tickets && { tickets }) }, () => {
      try {
        let message: string;
        if (publishing) {
          if (decision === 'approve') message = this.publisher!.publish(token);
          else { this.publisher!.discard(token); message = 'Not published. It stays waiting.'; }
        } else if (decision === 'approve') { change = this.desk.approve(token, 'the review panel', tickets); message = summarize(change, this.desk.reach); }
        else { this.desk.reject(token); message = REJECTED; }
        this.store.outcomes.set(token, { status: decision === 'approve' ? 'approved' : 'rejected', message });
        return { text: message };
      } catch (error) {
        // Unless the user can try again, this is the final outcome.
        if (error instanceof TicketError && wasOpen && !this.isOpen(token)) this.store.outcomes.set(token, { status: 'failed', message: error.message });
        throw error;
      }
    });
    this.record('panel', 'ui/update-model-context', '', { text: result.text }, 'ok');
    if (result.isError) this.steps.add('error');
    else if (publishing) this.steps.add('publish');
    else if (change) this.steps.add(change.kind === 'classify' ? 'classify' : change.kind === 'merge' ? 'merge' : 'undo');
    return { status: result.isError ? 'failed' : decision === 'approve' ? 'approved' : 'rejected', message: result.text };
  }

  /** Answers to the client's form. What gets applied is the proposal held by the server, not what the assistant sends. */
  answer(key: string, approvals: boolean[]) {
    const form = this.chat.find((i): i is Extract<ChatItem, { kind: 'form' }> => i.kind === 'form' && i.key === key);
    if (!form || form.answer !== undefined) return;
    this.time += 5_000;
    const result = this.call('form', form.tool, { inputResponses: approvals.map(approve => ({ approve })) }, () => ({
      text: form.tokens.map((token, i) => {
        try {
          if (!approvals[i]) { this.desk.reject(token); return REJECTED; }
          return summarize(this.desk.approve(token, 'a form'), this.desk.reach);
        } catch (error) {
          if (!(error instanceof TicketError)) throw error;
          return `Not applied: ${error.message}`;
        }
      }).join('\n')
    }));
    form.answer = result.text;
    this.say('answered', { text: result.text });
  }

  // ---- incidents
  /** A ticket of an open proposal, to change it behind the user's back. */
  private openTicket(): Ticket | undefined {
    for (const item of [...this.chat].reverse()) {
      if (item.kind !== 'panel' || (item.view.kind !== 'classify' && item.view.kind !== 'merge')) continue;
      const i = item.tokens.findIndex(t => this.desk.holds(t));
      if (i === -1) continue;
      const shown = item.view.kind === 'classify' ? item.view.items[0]!.ticket : item.view.items[i]!.duplicate;
      const now = this.store.get(shown.id);
      if (now && now.duplicateOf === null && now.closedAt === null) return now;
    }
  }
  canChangeElsewhere = () => this.openTicket() !== undefined;
  /** The same ticket is classified from another conversation, before the user decides here. */
  changeElsewhere(): number | undefined {
    const ticket = this.openTicket();
    if (!ticket) return;
    this.time += 5_000;
    const tickets: Classification[] = [{ id: ticket.id, category: 'other', priority: ticket.priority === 'low' ? 'medium' : 'low' }];
    const { token } = this.desk.submit({ kind: 'classify', tickets });
    const message = summarize(this.desk.approve(token, 'the review panel'), this.desk.reach);
    this.record('elsewhere', 'tools/call', 'resolve_proposal', { decision: 'approve', tickets }, message);
    return ticket.id;
  }
  canEditIssue = () => !!this.publisher && this.store.unpublished().some(u => u.ticket.closedAt === null);
  /** Someone edits, on GitHub, an issue that is waiting to be published. */
  editIssue(): number | undefined {
    const waiting = this.publisher && this.store.unpublished().find(u => u.ticket.closedAt === null);
    if (!waiting) return;
    this.time += 5_000;
    this.github!.edit(waiting.ticket.id, 'Update: this also happens on Firefox.');
    return waiting.ticket.id;
  }
}

/** One question per decision, for clients that only show forms. */
function questionsFor(view: View): string[] {
  const line = (text: string, max: number) => { const l = text.replace(/[\s\p{C}]+/gu, ' ').trim(); return l.length > max ? `${l.slice(0, max - 1)}…` : l; };
  const quote = (t: Ticket) => `${t.id}: "${line(t.title, 80)}"\n"${line(t.description, 300)}"`;
  switch (view.kind) {
    case 'classify': return [`Classify these tickets?\n\n${view.items.map(({ ticket, proposed }) => `${ticket.id}: "${line(ticket.title, 80)}": ${ticket.category ? `${ticket.category}, ${ticket.priority}` : 'unclassified'} -> ${proposed.category}, ${proposed.priority}`).join('\n')}`];
    case 'merge': return view.items.map(({ duplicate, original, reason }) => `Merge ticket ${duplicate.id} into ticket ${original.id}?\n\n${quote(duplicate)}\n\n${quote(original)}\n\nAssistant's reason: ${line(reason, 300)}`);
    case 'unmerge': return view.items.map(({ duplicate, original }) => `Separate ticket ${duplicate.id} from ticket ${original.id}?\n\n${quote(duplicate)}\n\n${quote(original)}`);
    default: return [];
  }
}
