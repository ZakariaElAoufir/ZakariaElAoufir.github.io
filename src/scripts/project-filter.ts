// Projects page: search box, type and technology filters. The choices are kept in the address, so a filtered list can be shared.
import { countWith, matches, type Filters, type Item } from '../lib/project-filter';

const panel = document.querySelector<HTMLFormElement>('.finder');
if (panel) {
  const input = panel.querySelector<HTMLInputElement>('input[type=search]')!;
  const types = [...panel.querySelectorAll<HTMLInputElement>('[name=type]')];
  const techs = [...panel.querySelectorAll<HTMLInputElement>('[name=tech]')];
  const menus = [...panel.querySelectorAll<HTMLDetailsElement>('.menu')];
  const opener = panel.querySelector<HTMLButtonElement>('.opener')!;
  const active = panel.querySelector<HTMLElement>('.active')!;
  const template = panel.querySelector('template')!;
  const status = panel.querySelector<HTMLElement>('.count')!;
  const resets = document.querySelectorAll<HTMLButtonElement>('[data-reset]');
  const none = document.querySelector<HTMLElement>('.none')!;
  const rows = [...document.querySelectorAll<HTMLElement>('.list .row')];
  const items: Item[] = rows.map(r => ({ type: r.dataset.type!, techs: r.dataset.techs!.split(' '), text: r.dataset.text! }));

  const address = new URLSearchParams(location.search);
  const filters: Filters = {
    query: address.get('q') ?? '',
    type: types.some(o => o.value === address.get('type')) ? address.get('type')! : '',
    techs: (address.get('tech') ?? '').split(',').filter(id => techs.some(o => o.value === id))
  };

  const setCount = (b: HTMLElement, n: number) => { b.hidden = n === 0; b.textContent = String(n); };
  const toggleTech = (id: string) => {
    filters.techs = filters.techs.includes(id) ? filters.techs.filter(t => t !== id) : [...filters.techs, id];
  };

  /** One chosen filter, under the bar: a click removes it. */
  const tag = (option: HTMLInputElement, remove: () => void) => {
    const button = (template.content.cloneNode(true) as DocumentFragment).querySelector('button')!;
    const name = option.dataset.label!;
    button.querySelector('span')!.textContent = name;
    button.setAttribute('aria-label', button.dataset.remove!.replace('{name}', name));
    button.addEventListener('click', () => { remove(); show(); (active.querySelector('button') ?? input).focus(); });
    return button;
  };

  const show = () => {
    let left = 0;
    rows.forEach((row, i) => { row.hidden = !matches(items[i], filters); if (!row.hidden) left++; });

    // each option says how many projects it would leave; the ones that would leave none cannot be chosen
    const setOption = (option: HTMLInputElement, on: boolean, n: number) => {
      option.checked = on;
      option.disabled = !on && n === 0;
      option.closest('.opt')!.querySelector('small')!.textContent = n ? String(n) : '';
    };
    for (const o of types) setOption(o, o.value === filters.type, countWith(items, filters, { type: o.value }));
    for (const o of techs) {
      const on = filters.techs.includes(o.value);
      setOption(o, on, on ? left : countWith(items, filters, { techs: [...filters.techs, o.value] }));
    }
    for (const menu of menus) {
      const options = [...menu.querySelectorAll<HTMLInputElement>('input')];
      const chosen = options.filter(o => o.checked && o.value).length;
      setCount(menu.querySelector('b')!, chosen);
      menu.classList.toggle('on', chosen > 0);
      menu.classList.toggle('off', options.every(o => o.disabled || !o.value));
    }
    const type = types.find(o => o.value && o.value === filters.type);
    setCount(opener.querySelector('b')!, filters.techs.length + (type ? 1 : 0));
    active.replaceChildren(
      ...(type ? [tag(type, () => { filters.type = ''; })] : []),
      ...filters.techs.map(id => tag(techs.find(o => o.value === id)!, () => toggleTech(id))));

    status.textContent = (left === 1 ? status.dataset.one! : status.dataset.many!).replace('{n}', String(left));
    panel.querySelector<HTMLElement>('[data-reset]')!.hidden = !filters.query.trim() && !type && filters.techs.length === 0;
    none.hidden = left > 0;

    const next = new URLSearchParams();
    if (filters.query.trim()) next.set('q', filters.query.trim());
    if (filters.type) next.set('type', filters.type);
    if (filters.techs.length) next.set('tech', filters.techs.join(','));
    const search = next.size ? `?${next}` : '';
    if (search !== location.search) history.replaceState(history.state, '', location.pathname + search + location.hash);
  };

  input.value = filters.query;
  input.addEventListener('input', () => { filters.query = input.value; show(); });
  panel.addEventListener('submit', e => e.preventDefault());
  types.forEach(o => o.addEventListener('change', () => { filters.type = o.value; show(); }));
  techs.forEach(o => o.addEventListener('change', () => { toggleTech(o.value); show(); }));

  opener.addEventListener('click', () => opener.setAttribute('aria-expanded', String(opener.getAttribute('aria-expanded') !== 'true')));
  // an open menu closes on a click elsewhere, on Escape, and when the keyboard leaves it
  const close = (keep?: Node | null) => menus.forEach(m => { if (m.open && !(keep && m.contains(keep))) m.open = false; });
  document.addEventListener('click', e => { if (!matchMedia('(max-width: 760px)').matches) close(e.target as Node); });
  panel.addEventListener('focusout', e => { if (e.relatedTarget && !matchMedia('(max-width: 760px)').matches) close(e.relatedTarget as Node); });
  panel.addEventListener('keydown', e => {
    const open = menus.find(m => m.open);
    if (e.key === 'Escape' && open) { open.open = false; open.querySelector('summary')!.focus(); }
  });
  resets.forEach(b => b.addEventListener('click', () => {
    Object.assign(filters, { query: '', type: '', techs: [] });
    input.value = '';
    show();
    input.focus();
  }));
  show();
}
