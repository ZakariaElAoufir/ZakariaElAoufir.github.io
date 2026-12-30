import { describe, expect, it } from 'vitest';
import { countWith, fold, matches, techIds, technologiesOf, type Filters, type Item } from '../src/lib/project-filter';

const stacks = Object.values(import.meta.glob<{ stack: string[] }>('/src/projects/*/project.json', { eager: true, import: 'default' })).map(p => p.stack);
const logos = Object.keys(import.meta.glob('/public/logos/*.svg', { query: '?raw' }));
const item = (type: string, stack: string[], text: string): Item => ({ type, techs: techIds(stack), text: fold(text) });
const items = [
  item('stage', ['Java', 'Spring Boot', 'Angular'], 'Plateforme de gestion des stagiaires'),
  item('personnel', ['Java 21', 'Spring Boot', 'Kafka'], 'Suivi énergétique en microservices'),
  item('academique', ['Java', 'Room (SQLite)'], 'Rendez-vous hospitaliers')
];
const none: Filters = { query: '', type: '', techs: [] };
const found = (f: Partial<Filters>) => items.map((i, n) => (matches(i, { ...none, ...f }) ? n : -1)).filter(n => n >= 0);

describe('projects page filters', () => {
  it('keeps everything without a filter, spaces included', () => {
    expect(found({})).toEqual([0, 1, 2]);
    expect(found({ query: '   ' })).toEqual([0, 1, 2]);
  });

  it('ignores accents and case, and needs every word in any order', () => {
    expect(found({ query: 'ENERGETIQUE' })).toEqual([1]);
    expect(found({ query: 'micro énerg' })).toEqual([1]);
    expect(found({ query: 'micro stagiaires' })).toEqual([]);
  });

  it('combines type, technologies and words', () => {
    expect(found({ techs: ['java'] })).toEqual([0, 1, 2]);
    expect(found({ techs: ['java', 'spring-boot'] })).toEqual([0, 1]);
    expect(found({ techs: ['java', 'spring-boot'], type: 'stage' })).toEqual([0]);
    expect(countWith(items, { ...none, type: 'stage' }, { techs: ['kafka'] })).toBe(0);
  });

  it('groups the variants of a technology', () => {
    expect(techIds(['Java 21', 'Room (SQLite)', 'JavaScript (AJAX)', 'MobileNetV2'])).toEqual(['java', 'sqlite', 'javascript']);
  });

  it('offers only technologies that are used and have a logo', () => {
    expect(stacks.length).toBeGreaterThan(10);
    const list = technologiesOf(stacks);
    expect(new Set(list.map(t => t.id)).size).toBe(list.length);
    for (const t of list) expect(logos, t.name).toContain(`/public/logos/${t.logo}.svg`);
    expect(list[0].count).toBeGreaterThanOrEqual(list.at(-1)!.count);
  });

  it('gives every project at least one technology filter', () => {
    for (const s of stacks) expect(techIds(s).length, s.join(', ')).toBeGreaterThan(0);
  });
});
