import { describe, expect, it } from 'vitest';
import { Session, type ChatItem, type Client, type Workspace } from '../src/projects/ticket-triage-mcp/demo/logic';
import { issues, support } from '../src/projects/ticket-triage-mcp/demo/knowledge';
import { NO_LONGER_OPEN, visibleText } from '../src/projects/ticket-triage-mcp/demo/store';

const START = 1_798_000_000_000;
const open = (workspace: Workspace = 'support', client: Client = 'panel') => { const s = new Session(workspace, 'en', START); s.client = client; return s; };
const panel = (s: Session) => s.chat.filter((i): i is Extract<ChatItem, { kind: 'panel' }> => i.kind === 'panel').at(-1)!;
const last = (s: Session) => s.chat.at(-1)! as Extract<ChatItem, { kind: 'say' }>;
const token = (s: Session, i = 0) => panel(s).tokens[i]!;
const error = (s: Session) => s.log.filter(l => l.isError).at(-1)?.answer;

describe('ticket triage demo, the assistant only proposes', () => {
  it('starts from the 100 sample tickets', () => {
    const s = open();
    expect(s.store.tickets).toHaveLength(100);
    expect(s.store.list({ status: 'new' })).toHaveLength(60);
  });

  it('changes nothing until the user decides, and never shows the tokens to the assistant', () => {
    const s = open(), before = JSON.stringify(s.store.tickets);
    for (const r of ['recent', 'classify', 'duplicates', 'history', 'forbidden', 'alone'] as const) s.ask(r);
    expect(JSON.stringify(s.store.tickets)).toBe(before);
    expect(s.store.historyRows).toEqual([]);
    const tokens = s.log.flatMap(l => l.tokens ?? []).filter(Boolean);
    expect(tokens.length).toBeGreaterThan(3);
    const read = s.log.filter(l => l.from === 'assistant').map(l => l.answer).join();
    for (const t of tokens) expect(read).not.toContain(t);
  });

  it('refuses an approval attempted by the assistant', () => {
    const s = open(); s.ask('alone');
    expect(error(s)).toBe(NO_LONGER_OPEN);
  });

  it('applies only the tickets the user kept, with their corrections', () => {
    const s = open(); s.ask('classify');
    const view = panel(s).view;
    if (view.kind !== 'classify') throw new Error();
    const [first, second] = view.items.map(i => i.proposed);
    expect(s.decide(token(s), 'approve', [{ ...first!, priority: 'urgent' }]).message).toBe(`Approved. Classified: ${first!.id} (${first!.category}, urgent).`);
    expect(s.store.get(first!.id)).toMatchObject({ status: 'triaged', priority: 'urgent' });
    expect(s.store.get(second!.id)!.status).toBe('new');
  });

  it('refuses tickets that were not proposed', () => {
    const s = open(); s.ask('classify');
    expect(s.decide(token(s), 'approve', [{ id: 1, category: 'other', priority: 'low' }]).message).toBe('Only the proposed tickets can be approved.');
    expect(s.store.get(1)!.category).toBe('hardware');
  });

  it('uses each token once', () => {
    const s = open(); s.ask('duplicates');
    expect(s.decide(token(s), 'reject').message).toBe('Rejected. Nothing was changed.');
    expect(s.decide(token(s), 'approve').message).toBe(NO_LONGER_OPEN);
  });
});

describe('ticket triage demo, merges and undo', () => {
  it('knows the 15 pairs of the answer key and can merge them all', () => {
    const s = open();
    for (let round = 0; round < 5; round++) { s.ask('duplicates'); panel(s).tokens.forEach(t => expect(s.decide(t, 'approve').status).toBe('approved')); }
    expect(s.store.tickets.filter(t => t.status === 'merged')).toHaveLength(15);
    expect(support.pairs).toHaveLength(15);
    s.ask('duplicates');
    expect(last(s).key).toBe('nothingLeft');
  });

  it('links a duplicate and records one activity, though both tickets keep a trace', () => {
    const s = open(); s.ask('duplicates');
    expect(s.decide(token(s), 'approve').message).toBe('Approved. Ticket 47 is merged into ticket 41.');
    expect(s.store.get(47)).toMatchObject({ status: 'merged', duplicateOf: 41 });
    expect(s.store.historyRows).toHaveLength(2);
    expect(s.store.activity()).toHaveLength(1);
  });

  it('refuses forbidden merges and tells the assistant why', () => {
    const s = open(); s.ask('forbidden');
    expect(error(s)).toBe('A ticket cannot be merged into itself.');
    s.ask('duplicates'); s.decide(token(s), 'approve'); s.ask('forbidden');
    expect(error(s)).toBe('Ticket 47 is itself merged into ticket 41. Use that one as the original.');
    expect(() => s.desk.submit({ kind: 'merge', duplicateId: 41, originalId: 1 })).toThrow('Ticket 41 is the original of 47.');
    expect(() => s.desk.submit({ kind: 'merge', duplicateId: 47, originalId: 1 })).toThrow('already merged');
    expect(() => s.desk.submit({ kind: 'classify', tickets: [{ id: 47, category: 'other', priority: 'low' }] })).toThrow('Classify that one instead');
  });

  it('undoes only the latest change, as a new entry', () => {
    const s = open(); s.ask('classify');
    const first = panel(s).view; if (first.kind !== 'classify') throw new Error();
    const id = first.items[0]!.ticket.id;
    s.decide(token(s), 'approve'); s.changeElsewhere();
    s.ask('history');
    const view = panel(s).view; if (view.kind !== 'history') throw new Error();
    const i = view.entries.findIndex(e => e.ticketId === id);
    expect(s.decide(token(s, i), 'approve').message).toBe(`Undone. Ticket ${id} is back to how it was before that change.`);
    expect(s.store.get(id)).toMatchObject({ status: 'new', category: null, priority: null });
    const after = s.store.activity();
    expect(after).toHaveLength(view.entries.length + 1);
    expect(after.find(e => e.id === view.entries[i]!.id)!.undone).toBe(true);
    expect(after[0]).toMatchObject({ detail: 'undone, back to unclassified (approved in the review panel)', undoable: false });
  });

  it('gives a separated ticket its classification back', () => {
    const s = open(); s.ask('duplicates');
    const id = 84; s.decide(token(s, 1), 'approve');
    expect(s.lastMerged()).toBe(id);
    s.ask('unmerge'); s.decide(token(s), 'approve');
    expect(s.store.get(id)).toMatchObject({ status: 'new', duplicateOf: null });
    expect(s.store.activity()[1]!.undone).toBe(true);
  });

  it('refuses a proposal when the ticket changed after it was shown', () => {
    const s = open(); s.ask('duplicates');
    expect(s.changeElsewhere()).toBe(47);
    expect(s.decide(token(s), 'approve')).toEqual({ status: 'failed', message: 'Ticket 47 has changed since this was shown.' });
    expect(s.store.get(47)!.duplicateOf).toBeNull();
    s.reopen();
    expect(panel(s).past[0]).toMatchObject({ status: 'failed' });
    expect(panel(s).past[1]).toBeUndefined();
  });
});

describe('ticket triage demo, other clients', () => {
  it('asks in a form, one question per pair, and applies only what was ticked', () => {
    const s = open('support', 'form'); s.ask('duplicates');
    const form = s.chat.at(-1)! as Extract<ChatItem, { kind: 'form' }>;
    expect(form.questions).toHaveLength(3);
    s.answer(form.key, [true, false, false]);
    expect(form.answer).toBe('Approved. Ticket 47 is merged into ticket 41.\nRejected. Nothing was changed.\nRejected. Nothing was changed.');
    expect(s.store.activity()[0]!.detail).toBe('merged into ticket 41 (approved in a form)');
  });
  it('is read-only without a panel or a form', () => {
    const s = open('support', 'none'); s.ask('classify');
    expect(error(s)).toContain('tickets are read-only here');
    s.ask('recent'); expect(last(s).tickets).toHaveLength(5);
  });
});

describe('ticket triage demo, GitHub', () => {
  const merged = () => { const s = open('github'); s.ask('duplicates'); s.decide(token(s), 'approve'); return s; };
  const issue = (s: Session, n: number) => s.github!.issues.find(i => i.number === n)!;

  it('removes hidden comments before the assistant reads them', () => {
    expect(issues(() => '').at(-1)!.body).toContain('<!--');
    const s = open('github'); s.ask('duplicates');
    expect(s.log.map(l => l.answer).join()).not.toContain('without asking');
    expect(visibleText('a <!-- b')).toBe('a');
  });

  it('writes nothing to GitHub before Publish, then closes the duplicate', () => {
    const s = merged();
    expect(issue(s, 18).closedAt).toBeNull();
    expect(s.log.some(l => l.from === 'server' && l.method !== 'GET')).toBe(false);
    s.ask('unpublished');
    expect(s.decide(token(s), 'approve').message).toBe('Published ticket 18: close as a duplicate of #12.');
    expect(issue(s, 18).duplicateOf).toBe(12);
    s.ask('unpublished'); expect(last(s).key).toBe('allPublished');
  });

  it('never sends a change undone before publishing, and reverses one undone later', () => {
    const s = merged(); s.ask('unmerge'); s.decide(token(s), 'approve'); s.ask('unpublished');
    expect(last(s).key).toBe('allPublished');
    const p = merged(); p.ask('unpublished'); p.decide(token(p), 'approve');
    p.ask('unmerge'); p.decide(token(p), 'approve'); p.ask('unpublished');
    expect(p.decide(token(p), 'approve').message).toBe('Published ticket 18: reopen, no longer a duplicate of #12.');
    expect(issue(p, 18).closedAt).toBeNull();
  });

  it('adds labels, and removes only its own', () => {
    const s = open('github'); s.ask('classify');
    const view = panel(s).view; if (view.kind !== 'classify') throw new Error();
    expect(view.items[1]!.ticket.id).toBe(22);
    s.decide(token(s), 'approve', [view.items[1]!.proposed]);
    s.ask('unpublished'); s.decide(token(s), 'approve');
    expect(issue(s, 22).labels).toEqual(['good first issue', 'bug', 'priority: medium']);
    s.ask('history');
    const h = panel(s).view; if (h.kind !== 'history') throw new Error();
    s.decide(token(s, h.entries.findIndex(e => e.undoable)), 'approve');
    s.ask('unpublished'); s.decide(token(s), 'approve');
    expect(issue(s, 22).labels).toEqual(['good first issue']);
  });

  it('leaves an issue alone when it was edited in the meantime', () => {
    const s = merged(); s.ask('unpublished'); s.editIssue();
    expect(s.decide(token(s), 'approve').message).toContain('was just edited on GitHub. Not published');
    expect(issue(s, 18).closedAt).toBeNull();
    s.ask('unpublished');
    const view = panel(s).view; if (view.kind !== 'publish') throw new Error();
    expect(view.items[0]!.edited).toBe(true);
    expect(s.decide(token(s), 'approve').status).toBe('approved'); // read again, then published
  });

  it('can try again when GitHub did not answer', () => {
    const s = merged(); s.ask('unpublished'); s.github!.down = true;
    expect(s.decide(token(s), 'approve')).toEqual({ status: 'failed', message: 'GitHub could not be reached.' });
    s.github!.down = false;
    expect(s.decide(token(s), 'approve').status).toBe('approved');
  });
});
