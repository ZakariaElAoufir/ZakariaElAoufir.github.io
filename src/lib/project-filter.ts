// Search and filters of the projects page. No display here: the page builds the list, src/scripts/project-filter.ts drives it.

/** Technologies offered as a filter, by menu, with their logo. The other stack entries are still found by the search box. */
const CATEGORIES = {
  language: { Java: 'java', Python: 'python', JavaScript: 'javascript', TypeScript: 'typescript', Dart: 'dart' },
  backend: { 'Spring Boot': 'springboot', 'Spring Cloud': 'spring', FastAPI: 'fastapi', Django: 'django', 'Node.js': 'nodejs' },
  interface: { Angular: 'angular', React: 'react', Streamlit: 'streamlit', Bootstrap: 'bootstrap', 'Java Swing': 'window', Flutter: 'flutter', Android: 'android' },
  data: { PostgreSQL: 'postgresql', MySQL: 'mysql', SQLite: 'sqlite', InfluxDB: 'influxdb', Supabase: 'supabase' },
  ai: { MCP: 'mcp', Ollama: 'ollama', FAISS: 'vectors', TensorFlow: 'tensorflow', Keras: 'keras' },
  tools: { Docker: 'docker', Kafka: 'kafka', Keycloak: 'keycloak', Nginx: 'nginx', Grafana: 'grafana', 'Google Sheets': 'googlesheets', Make: 'make', Zapier: 'zapier' }
};
export type Category = keyof typeof CATEGORIES;

const TECHNOLOGIES = Object.entries(CATEGORIES).flatMap(([category, list]) =>
  Object.entries(list).map(([name, logo]) => ({ name, logo, category: category as Category })));
const NAMES = new Set(TECHNOLOGIES.map(t => t.name));

/** Stack entries written with a detail, and the technology they stand for. */
const ALIASES: Record<string, string> = {
  'Java 21': 'Java', Swing: 'Java Swing', 'Room (SQLite)': 'SQLite', 'JavaScript (AJAX)': 'JavaScript', 'Android SDK': 'Android'
};

export type Tech = { name: string; id: string; logo: string; category: Category; count: number };

/** Lower case, without accents, so that "energetique" finds "énergétique". */
export const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const techId = (name: string) => fold(name).replace(/[^a-z0-9]+/g, '-');

/** The technologies of one stack that have a filter, as ids. */
export const techIds = (stack: string[]) =>
  [...new Set(stack.map(s => ALIASES[s] ?? s).filter(name => NAMES.has(name)).map(techId))];

/** Every technology used by at least one project, the most used first. */
export function technologiesOf(stacks: string[][]): Tech[] {
  const used = stacks.map(techIds);
  return TECHNOLOGIES
    .map(t => ({ ...t, id: techId(t.name), count: used.filter(ids => ids.includes(techId(t.name))).length }))
    .filter(t => t.count > 0)
    .sort((a, b) => b.count - a.count);
}

export type Item = { type: string; techs: string[]; text: string };
export type Filters = { query: string; type: string; techs: string[] };

/** A project stays when it has the chosen type, every chosen technology and every word typed (`item.text` is already folded). */
export function matches(item: Item, { query, type, techs }: Filters) {
  return (!type || item.type === type)
    && techs.every(t => item.techs.includes(t))
    && fold(query).split(/\s+/).every(word => item.text.includes(word));
}

/** How many projects a choice would leave, the other filters being kept. */
export const countWith = (items: Item[], filters: Filters, change: Partial<Filters>) =>
  items.filter(i => matches(i, { ...filters, ...change })).length;
