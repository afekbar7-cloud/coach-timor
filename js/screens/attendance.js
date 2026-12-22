import { h, icon, toast, busy, emptyState, field } from '../ui.js';
import { S, activeGroups, groupMembers, saveAttendance } from '../store.js';
import { todayISO, weekdayName, formatShortDate } from '../logic.js';
import { go } from '../nav.js';

let lastGroup = null;

export function render(params) {
  const groups = activeGroups();
  if (!groups.length) {
    return { title: 'נוכחות', body: emptyState('עוד אין קבוצות. קודם מגדירים קבוצות ומשבצים בהן מתאמנים.', h('a', { class: 'btn primary', href: '#/groups' }, 'לקבוצות')) };
  }
  const groupId = groups.some((g) => g.id === params[0]) ? params[0] : (groups.some((g) => g.id === lastGroup) ? lastGroup : groups[0].id);
  lastGroup = groupId;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params[1] || '') ? params[1] : todayISO();
  const members = groupMembers(groupId);
  const session = S.group_sessions.find((s) => s.group_id === groupId && s.date === date);
  const marks = new Map(session ? S.attendance.filter((a) => a.session_id === session.id).map((a) => [a.trainee_id, a.present]) : []);
  const present = new Set(members.filter((t) => marks.get(t.id)).map((t) => t.id));

  const count = h('p', { 'aria-live': 'polite', class: 'num' });
  const saveBtn = h('button', { class: 'btn primary', type: 'button' }, 'שמירה');
  const updateCount = () => { count.textContent = `הגיעו ${present.size} מתוך ${members.length}`; };
  updateCount();

  const rows = members.map((t) => {
    const btn = h('button', {
      type: 'button', 'aria-pressed': String(present.has(t.id)), 'data-key': `att-${t.id}`,
      onclick: () => {
        const on = !present.has(t.id);
        if (on) present.add(t.id); else present.delete(t.id);
        btn.setAttribute('aria-pressed', String(on));
        updateCount();
      },
    },
    h('span', { class: 'mark' }, icon('check', 20)),
    h('span', { class: 'name' }, t.full_name),
    h('span', { class: 'lvl', 'data-l': t.level ?? '', title: 'רמה' }, t.level ?? '?'));
    return h('li', {}, btn);
  });

  saveBtn.addEventListener('click', () => busy(saveBtn, async () => {
    await saveAttendance(groupId, date, members.map((t) => t.id), present);
    toast(`הנוכחות נשמרה: ${present.size} מתוך ${members.length}`);
    go(`attendance/${groupId}/${date}`);
  }));

  const dateInput = h('input', {
    type: 'date', value: date, max: todayISO(),
    onchange: (e) => { if (e.target.value) go(`attendance/${groupId}/${e.target.value}`); },
  });

  const recent = S.group_sessions.filter((s) => s.group_id === groupId && s.date !== date)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const body = h('div', {},
    h('div', { class: 'chips', role: 'group', 'aria-label': 'קבוצה' }, groups.map((g) => h('button', {
      class: 'chip-btn', type: 'button', 'aria-pressed': String(g.id === groupId),
      onclick: () => go(`attendance/${g.id}/${date}`),
    }, g.name))),
    field(`תאריך: ${weekdayName(date)}`, dateInput),
    session && h('p', { class: 'muted small' }, 'הנוכחות של המפגש הזה כבר נשמרה. אפשר לתקן ולשמור שוב.'),
    members.length
      ? [
        h('div', { class: 'sec-head' },
          h('h2', {}, 'מי הגיע?'),
          h('button', {
            class: 'link-btn', type: 'button',
            onclick: () => { members.forEach((t) => present.add(t.id)); rows.forEach((li) => li.firstChild.setAttribute('aria-pressed', 'true')); updateCount(); },
          }, 'כולם הגיעו')),
        h('ul', { class: 'att' }, rows)]
      : emptyState('אין מתאמנים בקבוצה הזו.', h('a', { class: 'btn', href: '#/groups' }, 'שיבוץ מתאמנים')),
    recent.length > 0 && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'מפגשים קודמים')),
      h('ul', { class: 'list' }, recent.map((s) => {
        const att = S.attendance.filter((a) => a.session_id === s.id);
        return h('li', {}, h('a', { class: 'item', href: `#/attendance/${groupId}/${s.date}` },
          h('span', { class: 'item-main' },
            h('span', { class: 'item-title' }, `${weekdayName(s.date)} ${formatShortDate(s.date)}`)),
          h('span', { class: 'item-end muted num' }, `${att.filter((a) => a.present).length}/${att.length} הגיעו`)));
      }))));

  const sticky = members.length ? h('div', { class: 'stickybar' }, h('div', {}, count, saveBtn)) : null;
  return { title: 'נוכחות', body, sticky };
}
