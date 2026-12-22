import { h, icon, toast, busy, confirmBox, emptyState } from '../ui.js';
import { S, byId, add, patch, ensureMonth } from '../store.js';
import {
  todayISO, monthOf, formatDate, formatShortDate, formatMonth, ils, ageFromBirthYear, isMinor,
  waLink, telLink, LEVELS, METHODS, weekdayName,
} from '../logic.js';
import { rerender } from '../nav.js';

function contactButtons(phone, who) {
  const tel = telLink(phone);
  const wa = waLink(phone);
  if (!tel) return null;
  return h('div', { class: 'contact' },
    h('a', { class: 'btn', href: tel, 'aria-label': `התקשרות ל${who}` }, icon('phone', 20), 'התקשרות'),
    h('a', { class: 'btn', href: wa, target: '_blank', rel: 'noopener', 'aria-label': `וואטסאפ ל${who}` }, icon('chat', 20), 'וואטסאפ'));
}

export function render([id]) {
  const t = byId('trainees', id);
  if (!t) return { title: 'מתאמן', back: '#/trainees', body: emptyState('המתאמן לא נמצא.', h('a', { class: 'btn', href: '#/trainees' }, 'לרשימת המתאמנים')) };

  const today = todayISO();
  const group = byId('groups', t.group_id);
  const plan = byId('plans', t.plan_id);
  const age = ageFromBirthYear(t.birth_year);
  const minor = isMinor(t);

  // ----- attendance -----
  const sessions = new Map(S.group_sessions.map((s) => [s.id, s]));
  const att = S.attendance.filter((a) => a.trainee_id === t.id && sessions.has(a.session_id))
    .map((a) => ({ ...a, s: sessions.get(a.session_id) }))
    .sort((a, b) => b.s.date.localeCompare(a.s.date));
  const thisMonth = att.filter((a) => monthOf(a.s.date) === monthOf(today));

  // ----- money -----
  const pays = S.branch_payments.filter((p) => p.trainee_id === t.id).sort((a, b) => b.month.localeCompare(a.month));
  const lessons = S.private_lessons.filter((l) => l.trainee_id === t.id).sort((a, b) => b.date.localeCompare(a.date));
  const lessonDebt = lessons.filter((l) => !l.paid).reduce((s, l) => s + Number(l.price), 0);
  const notes = S.progress_notes.filter((n) => n.trainee_id === t.id)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at || '').localeCompare(a.created_at || ''));

  const noteText = h('textarea', { id: 'note-text', rows: '3', placeholder: 'למשל: לעבוד על ההגשה השנייה' });
  const noteBtn = h('button', { class: 'btn primary', type: 'submit' }, 'הוספת הערה');

  const where = [t.in_branch ? 'בסניף' : null, t.private_client ? 'שיעורים פרטיים' : null].filter(Boolean).join(' וגם ');

  const body = h('div', {},
    h('div', { class: 'profile' },
      h('span', { class: 'lvl', 'data-l': t.level ?? '' }, t.level ?? '?'),
      h('div', {},
        h('h2', {}, t.full_name),
        h('p', {}, [t.level ? `רמה ${t.level}, ${LEVELS[t.level]}` : 'עוד לא נקבעה רמה', age != null ? `גיל ${age}` : null].filter(Boolean).join('. ')))),
    t.status === 'archived' && h('div', { class: 'notice' }, icon('archive', 20), h('p', {}, 'המתאמן בארכיון. הוא לא מופיע בקבוצות ובתשלומים.')),
    contactButtons(t.phone, t.full_name),
    h('dl', { class: 'facts' },
      h('dt', {}, 'טלפון'), h('dd', { dir: 'ltr', style: 'text-align:right' }, t.phone || 'לא הוזן'),
      h('dt', {}, 'איפה מתאמן'), h('dd', {}, where || 'לא צוין'),
      t.in_branch && [h('dt', {}, 'קבוצה'), h('dd', {}, group ? group.name : 'בלי קבוצה')],
      t.in_branch && [h('dt', {}, 'מסלול'), h('dd', {}, plan ? `${plan.name}, ${ils(plan.monthly_price)}` : 'בלי מסלול')],
      h('dt', {}, 'הצהרת בריאות'),
      h('dd', {}, t.health_decl_received
        ? h('span', { class: 'tag paid' }, `התקבלה${t.health_decl_date ? ` ב-${formatDate(t.health_decl_date)}` : ''}`)
        : h('span', { class: 'tag debt' }, 'לא התקבלה')),
      (t.parent_name || t.parent_phone || minor) && [
        h('dt', {}, 'הורה'),
        h('dd', {}, t.parent_name || (minor ? 'לא הוזן' : ''), t.parent_phone ? h('span', { dir: 'ltr' }, ` ${t.parent_phone}`) : '')]),
    t.parent_phone && h('div', { style: 'margin-top:10px' }, contactButtons(t.parent_phone, `ההורה של ${t.full_name}`)),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'הערות התקדמות'), h('span', { class: 'num' }, notes.length ? `${notes.length}` : '')),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const text = noteText.value.trim();
          if (!text) { noteText.focus(); return; }
          busy(noteBtn, async () => {
            await add('progress_notes', { trainee_id: t.id, date: today, text });
            toast('ההערה נוספה');
            rerender();
          });
        },
      }, h('div', { class: 'field' }, h('label', { for: 'note-text', class: 'sr' }, 'הערה חדשה'), noteText), noteBtn),
      notes.map((n) => h('div', { class: 'note' }, h('time', { datetime: n.date }, formatDate(n.date)), h('p', {}, n.text)))),

    t.in_branch && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'נוכחות'),
        h('span', { class: 'num' }, thisMonth.length ? `החודש: ${thisMonth.filter((a) => a.present).length} מתוך ${thisMonth.length}` : '')),
      att.length ? h('ul', { class: 'list' }, att.slice(0, 8).map((a) => h('li', { class: 'item' },
        h('span', { class: 'item-main' },
          h('span', { class: 'item-title' }, `${weekdayName(a.s.date)} ${formatShortDate(a.s.date)}`),
          h('span', { class: 'item-sub' }, byId('groups', a.s.group_id)?.name || '')),
        h('span', { class: `tag ${a.present ? 'paid' : 'debt'}` }, a.present ? 'הגיע' : 'לא הגיע'))))
        : h('p', { class: 'muted' }, 'עוד לא נרשמה נוכחות.')),

    t.in_branch && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'תשלומים בסניף')),
      pays.length ? h('ul', { class: 'list' }, pays.slice(0, 6).map((p) => h('li', { class: 'item' },
        h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, formatMonth(p.month)),
          p.note && h('span', { class: 'item-sub' }, p.note)),
        h('span', { class: 'amount' }, ils(p.amount_due)),
        h('span', { class: `tag ${p.paid ? 'paid' : Number(p.amount_due) > 0 ? 'debt' : ''}` }, p.paid ? 'שולם' : Number(p.amount_due) > 0 ? 'לא שולם' : 'פטור'))))
        : h('p', { class: 'muted' }, 'אין עדיין שורות תשלום.')),

    (t.private_client || lessons.length > 0) && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'שיעורים פרטיים'),
        h('span', { class: `num${lessonDebt ? ' debt-text' : ''}` }, lessonDebt ? `חוב: ${ils(lessonDebt)}` : `${lessons.length} שיעורים`)),
      lessons.length ? h('ul', { class: 'list' }, lessons.slice(0, 8).map((l) => h('li', { class: 'item' },
        h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, formatDate(l.date)),
          h('span', { class: 'item-sub' }, l.paid ? (METHODS[l.method] || 'שולם') : 'עוד לא שולם')),
        h('span', { class: `amount${l.paid ? '' : ' debt'}` }, ils(l.price)))))
        : h('p', { class: 'muted' }, 'עוד לא נרשמו שיעורים.'),
      h('a', { class: 'btn small', href: `#/private/${t.id}`, style: 'margin-top:10px' }, icon('plus', 18), 'שיעור חדש')),

    h('div', { class: 'row-actions', style: 'margin-top:32px' },
      h('a', { class: 'btn', href: `#/trainee-edit/${t.id}` }, icon('edit', 20), 'עריכת פרטים'),
      h('button', {
        class: 'btn', type: 'button',
        onclick: async (e) => {
          const archiving = t.status !== 'archived';
          const ok = await confirmBox(archiving
            ? `להעביר את ${t.full_name} לארכיון? ההיסטוריה נשמרת, והוא לא יופיע יותר בקבוצות ובתשלומים החדשים.`
            : `להחזיר את ${t.full_name} מהארכיון?`, archiving ? 'העברה לארכיון' : 'החזרה');
          if (!ok) return;
          await busy(e.target, async () => {
            await patch('trainees', t.id, { status: archiving ? 'archived' : 'active' });
            if (!archiving) await ensureMonth(monthOf(todayISO()));
            toast(archiving ? 'הועבר לארכיון' : 'הוחזר מהארכיון');
            rerender();
          });
        },
      }, icon('archive', 20), t.status === 'archived' ? 'החזרה מהארכיון' : 'העברה לארכיון')));

  return {
    title: t.full_name,
    back: '#/trainees',
    action: h('a', { class: 'icon-btn', href: `#/trainee-edit/${t.id}`, 'aria-label': 'עריכת פרטים' }, icon('edit')),
    body,
  };
}
