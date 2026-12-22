import { h, icon, toast, busy, sheet, field, switchRow, emptyState } from '../ui.js';
import { S, byId, add, patch, activeGroups, groupMembers, activeTrainees, byName } from '../store.js';
import { levelStats, isOutlier, fixRanges } from '../logic.js';
import { rerender } from '../nav.js';

const rangeText = (st) => (!st ? 'בלי רמות' : st.min === st.max ? `רמה ${st.min}` : `רמות ${st.min}-${st.max}`);

export function render() {
  const groups = activeGroups();
  const inactive = S.groups.filter((g) => !g.active);
  const unassigned = activeTrainees().filter((t) => t.in_branch && !groups.some((g) => g.id === t.group_id)).sort(byName);

  const memberRow = (t, st) => h('li', { class: 'item' },
    h('span', { class: 'lvl', 'data-l': t.level ?? '', 'aria-label': t.level ? `רמה ${t.level}` : 'בלי רמה' }, t.level ?? '?'),
    h('span', { class: 'item-main' },
      h('a', { href: `#/trainee/${t.id}`, class: 'item-title', style: 'color:inherit;text-decoration:none' }, t.full_name),
      isOutlier(t.level, st) && h('span', { class: 'tags' }, h('span', { class: 'tag flag' }, `רחוק ברמה מהקבוצה (חציון ${st.median})`))),
    h('button', { class: 'btn small', type: 'button', 'data-key': `move-${t.id}`, onclick: () => moveTrainee(t), 'aria-label': `העברת ${t.full_name} לקבוצה אחרת` }, icon('move', 18), 'העברה'));

  const card = (g) => {
    const members = groupMembers(g.id);
    const st = levelStats(members.map((t) => t.level));
    const full = g.capacity && members.length >= g.capacity;
    return h('section', { class: 'group', 'aria-labelledby': `g-${g.id}` },
      h('div', { class: 'group-head' },
        h('div', {},
          h('h3', { id: `g-${g.id}` }, g.name),
          h('p', {}, g.schedule_text || 'לא הוזנו ימים ושעות'),
          h('p', {},
            h('span', { class: `cap${full ? ' full' : ''}` }, g.capacity ? `${members.length}/${g.capacity} מתאמנים` : `${members.length} מתאמנים`),
            '  ', h('span', { class: 'range' }, rangeText(st)))),
        h('button', { class: 'icon-btn', type: 'button', onclick: () => editGroup(g), 'aria-label': `עריכת הקבוצה ${g.name}` }, icon('edit', 20))),
      members.length ? h('ul', { class: 'list' }, members.map((t) => memberRow(t, st)))
        : h('p', { class: 'muted', style: 'padding:12px 14px;margin:0' }, 'אין עדיין מתאמנים בקבוצה.'));
  };

  const body = h('div', {},
    groups.length > 0 && h('p', { class: 'muted small', style: 'margin-top:0' }, 'הקבוצות מסודרות לפי רמה. מתאמן שמסומן בצהוב רחוק ב-2 רמות או יותר מרוב הקבוצה.'),
    groups.length ? groups.map(card) : emptyState('עוד אין קבוצות. מוסיפים את הקבוצה הראשונה עם השם, הימים והשעות.',
      h('button', { class: 'btn primary', type: 'button', onclick: () => editGroup(null) }, 'הוספת קבוצה')),
    unassigned.length > 0 && h('section', { class: 'group' },
      h('div', { class: 'group-head' }, h('div', {}, h('h3', {}, 'בלי קבוצה'), h('p', {}, `${unassigned.length} מתאמני סניף שעוד לא שובצו`))),
      h('ul', { class: 'list' }, unassigned.map((t) => memberRow(t, null)))),
    inactive.length > 0 && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'קבוצות לא פעילות')),
      h('ul', { class: 'list' }, inactive.map((g) => h('li', {}, h('button', { class: 'item', type: 'button', onclick: () => editGroup(g) },
        h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, g.name), h('span', { class: 'item-sub' }, g.schedule_text || '')),
        icon('edit', 20)))))));

  return {
    title: 'קבוצות',
    back: '#/home',
    action: h('button', { class: 'add-btn', type: 'button', onclick: () => editGroup(null) }, icon('plus', 20), 'קבוצה'),
    body,
  };
}

function moveTrainee(t) {
  const groups = activeGroups();
  return sheet(`להעביר את ${t.full_name}`, (close) => {
    const pick = async (groupId) => {
      if (groupId === (t.group_id || null)) { close(); return; }
      await busy(null, async () => {
        await patch('trainees', t.id, { group_id: groupId });
        const g = byId('groups', groupId);
        toast(g ? `${t.full_name} עבר ל${g.name}` : `${t.full_name} הוצא מהקבוצה`);
      });
      close(true);
      rerender();
    };
    return h('div', {},
      h('p', { class: 'muted', style: 'margin-top:0' }, `רמה נוכחית: ${t.level ?? 'לא נקבעה'}`),
      h('ul', { class: 'pick-list' },
        groups.map((g) => {
          const members = groupMembers(g.id);
          const st = levelStats(members.map((m) => m.level));
          return h('li', {}, h('button', { type: 'button', 'aria-current': String(g.id === t.group_id), onclick: () => pick(g.id) },
            h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, g.name),
              h('small', {}, `${members.length}${g.capacity ? `/${g.capacity}` : ''} מתאמנים, ${rangeText(st)}`)),
            g.id === t.group_id && h('span', { class: 'tag' }, 'עכשיו כאן')));
        }),
        h('li', {}, h('button', { type: 'button', 'aria-current': String(!t.group_id), onclick: () => pick(null) },
          h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, 'בלי קבוצה'), h('small', {}, 'להוציא מהקבוצה'))))));
  });
}

function editGroup(g) {
  const isNew = !g;
  return sheet(isNew ? 'קבוצה חדשה' : `עריכה: ${g.name}`, (close) => {
    const name = h('input', { type: 'text', value: g?.name || '', required: true, maxlength: '60' });
    const schedule = h('input', { type: 'text', value: g?.schedule_text || '', placeholder: 'למשל: ראשון ורביעי 16:00-17:00', maxlength: '120' });
    const cap = h('input', { type: 'number', inputmode: 'numeric', min: '1', max: '40', value: g?.capacity ?? 8 });
    let active = g ? g.active : true;
    const err = h('p', { class: 'form-err', role: 'alert' });
    const save = h('button', { class: 'btn primary', type: 'submit' }, isNew ? 'הוספת הקבוצה' : 'שמירה');
    return h('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        if (!name.value.trim()) { err.textContent = 'צריך לתת לקבוצה שם.'; name.focus(); return; }
        const row = { name: fixRanges(name.value.trim()), schedule_text: fixRanges(schedule.value.trim()) || null, capacity: cap.value ? Number(cap.value) : null, active };
        busy(save, async () => {
          if (isNew) await add('groups', row); else await patch('groups', g.id, row);
          toast(isNew ? 'הקבוצה נוספה' : 'הקבוצה נשמרה');
          close(true);
          rerender();
        });
      },
    },
    field('שם הקבוצה', name),
    field('ימים ושעות', schedule),
    field('כמה מתאמנים לכל היותר', cap),
    !isNew && switchRow('קבוצה פעילה', active, (e) => { active = e.target.checked; }, 'קבוצה לא פעילה נעלמת מהנוכחות. המתאמנים שלה עוברים ל"בלי קבוצה".'),
    err,
    h('div', { class: 'row-actions' }, save));
  });
}
