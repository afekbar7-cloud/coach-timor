import { h, icon, emptyState } from '../ui.js';
import { S, byId, byName } from '../store.js';
import { todayISO, monthOf, matchesSearch, ageFromBirthYear } from '../logic.js';

let query = '';
let filter = 'all';

const FILTERS = [
  ['all', 'כולם'],
  ['branch', 'בסניף'],
  ['private', 'פרטיים'],
  ['nogroup', 'בלי קבוצה'],
  ['archived', 'ארכיון'],
];

function passes(t) {
  if (filter === 'archived') return t.status === 'archived';
  if (t.status === 'archived') return false;
  if (filter === 'branch') return t.in_branch;
  if (filter === 'private') return t.private_client;
  if (filter === 'nogroup') return t.in_branch && !byId('groups', t.group_id)?.active;
  return true;
}

export function render() {
  const month = monthOf(todayISO());
  const owing = new Set(S.branch_payments.filter((p) => p.month === month && !p.paid && Number(p.amount_due) > 0).map((p) => p.trainee_id));

  const listEl = h('ul', { class: 'list', 'aria-live': 'polite' });
  const countEl = h('span', { class: 'num' });

  const draw = () => {
    const shown = S.trainees.filter((t) => passes(t) && matchesSearch(t, query)).sort(byName);
    countEl.textContent = `${shown.length} מתאמנים`;
    listEl.replaceChildren(...(shown.length ? shown.map((t) => {
      const g = byId('groups', t.group_id);
      const age = ageFromBirthYear(t.birth_year);
      const where = [t.in_branch ? (g ? g.name : 'סניף, בלי קבוצה') : null, t.private_client ? 'פרטי' : null].filter(Boolean).join(', ');
      return h('li', {}, h('a', { class: `item${t.status === 'archived' ? ' archived' : ''}`, href: `#/trainee/${t.id}` },
        h('span', { class: 'lvl', 'data-l': t.level ?? '', 'aria-label': t.level ? `רמה ${t.level}` : 'בלי רמה' }, t.level ?? '?'),
        h('span', { class: 'item-main' },
          h('span', { class: 'item-title' }, t.full_name),
          h('span', { class: 'item-sub' }, [where, age != null ? `גיל ${age}` : null].filter(Boolean).join(', ')),
          (owing.has(t.id) || !t.health_decl_received) && t.status !== 'archived' && h('span', { class: 'tags' },
            owing.has(t.id) && h('span', { class: 'tag debt' }, 'לא שילם החודש'),
            !t.health_decl_received && h('span', { class: 'tag flag' }, 'חסרה הצהרת בריאות'))),
        icon('next', 20)));
    }) : [h('li', {}, emptyState(query ? `לא נמצא מתאמן בשם "${query}".` : 'אין מתאמנים ברשימה הזו.'))]));
  };

  const search = h('input', {
    type: 'search', value: query, placeholder: 'חיפוש לפי שם או טלפון', 'aria-label': 'חיפוש מתאמן', enterkeyhint: 'search',
    oninput: (e) => { query = e.target.value; draw(); },
  });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'סינון' }, FILTERS.map(([key, label]) => h('button', {
    class: 'chip-btn', type: 'button', 'aria-pressed': String(filter === key),
    onclick: (e) => {
      filter = key;
      chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      draw();
    },
  }, label)));

  draw();
  const body = S.trainees.length
    ? h('div', {}, h('div', { class: 'search' }, icon('search', 20), search), chips,
      h('div', { class: 'sec-head' }, h('h2', { class: 'sr' }, 'רשימת מתאמנים'), countEl), listEl)
    : emptyState('עוד אין מתאמנים במערכת. מתחילים מהוספה של המתאמן הראשון.', h('a', { class: 'btn primary', href: '#/trainee-edit/new' }, 'הוספת מתאמן'));

  return {
    title: 'מתאמנים',
    action: h('a', { class: 'add-btn', href: '#/trainee-edit/new' }, icon('plus', 20), 'חדש'),
    body,
  };
}
