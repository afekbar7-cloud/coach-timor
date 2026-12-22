import { h, icon, toast, busy, sheet, confirmBox, field, emptyState } from '../ui.js';
import { S, byId, patch, ensureMonth, activeGroups, byName } from '../store.js';
import { todayISO, monthOf, addMonths, formatMonth, ils, formatDate, missingPaymentRows, traineesWithoutPlan } from '../logic.js';
import { rerender } from '../nav.js';

let month = null;
let onlyUnpaid = false;

export async function render(params) {
  const current = monthOf(todayISO());
  if (!month) month = current;
  if (params[0] === 'unpaid') { onlyUnpaid = true; month = current; history.replaceState(null, '', '#/payments'); }
  if (month === current) await ensureMonth(month);

  const rows = S.branch_payments.filter((p) => p.month === month);
  const due = rows.reduce((a, p) => a + Number(p.amount_due), 0);
  const paidRows = rows.filter((p) => p.paid);
  const collected = paidRows.reduce((a, p) => a + Number(p.amount_due), 0);
  const unpaid = rows.filter((p) => !p.paid && Number(p.amount_due) > 0);
  const missing = month !== current ? missingPaymentRows(S.trainees, S.plans, S.branch_payments, month) : [];
  const noPlan = traineesWithoutPlan(S.trainees);

  const monthNav = h('div', { class: 'month-nav' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'החודש הקודם', onclick: () => { month = addMonths(month, -1); rerender(); } }, icon('back')),
    h('h2', { 'aria-live': 'polite' }, formatMonth(month)),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'החודש הבא', onclick: () => { month = addMonths(month, 1); rerender(); } }, icon('next')));

  const pct = due ? Math.round((collected / due) * 100) : 0;
  const summary = [
    h('div', { class: 'summary' },
      h('div', {}, h('b', { class: 'num', 'data-testid': 'pay-collected' }, ils(collected)), h('span', {}, `נגבה מתוך ${ils(due)}`)),
      h('div', { class: unpaid.length ? 'debt' : '' }, h('b', { class: 'num', 'data-testid': 'pay-unpaid-count' }, String(unpaid.length)), h('span', {}, 'עוד לא שילמו'))),
    h('div', { class: 'progress', role: 'img', 'aria-label': `נגבו ${pct} אחוז` }, h('i', { style: `width:${pct}%` })),
  ];

  const notices = [
    missing.length > 0 && h('div', { class: 'notice' }, icon('alert', 20),
      h('p', {}, `ל-${missing.length} מתאמנים אין עדיין שורת תשלום ב${formatMonth(month)}.`),
      h('button', {
        class: 'btn small', type: 'button',
        onclick: (e) => busy(e.currentTarget, async () => { const n = await ensureMonth(month); toast(`נוספו ${n} שורות`); rerender(); }),
      }, 'הוספה')),
    noPlan.length > 0 && h('div', { class: 'notice' }, icon('alert', 20),
      h('p', {}, noPlan.length === 1 ? 'למתאמן אחד בסניף אין מסלול, ולכן אין לו שורת תשלום: ' : `ל-${noPlan.length} מתאמנים בסניף אין מסלול, ולכן אין להם שורת תשלום: `,
        noPlan.map((t, i) => [i ? ', ' : '', h('a', { href: `#/trainee/${t.id}` }, t.full_name)]))),
  ];

  const filter = h('div', { class: 'chips', role: 'group', 'aria-label': 'סינון' },
    h('button', { class: 'chip-btn', type: 'button', 'aria-pressed': String(!onlyUnpaid), onclick: () => { onlyUnpaid = false; rerender(); } }, `כולם (${rows.length})`),
    h('button', { class: 'chip-btn', type: 'button', 'aria-pressed': String(onlyUnpaid), onclick: () => { onlyUnpaid = true; rerender(); } }, `רק מי שלא שילם (${unpaid.length})`));

  const shown = onlyUnpaid ? unpaid : rows;
  const trainee = (p) => byId('trainees', p.trainee_id) || { full_name: 'מתאמן שנמחק' };
  const groupOrder = activeGroups().map((g) => g.id);
  const buckets = new Map();
  for (const p of shown) {
    const gid = trainee(p).group_id;
    const key = groupOrder.includes(gid) ? gid : 'none';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(p);
  }
  const keys = [...groupOrder.filter((g) => buckets.has(g)), ...(buckets.has('none') ? ['none'] : [])];

  const row = (p) => {
    const t = trainee(p);
    const debt = !p.paid && Number(p.amount_due) > 0;
    return h('li', { class: 'item' },
      h('button', { class: 'item-main row-btn', type: 'button', onclick: () => editRow(p), 'aria-label': `עריכת התשלום של ${t.full_name}` },
        h('span', { class: 'item-title' }, t.full_name),
        h('span', { class: 'item-sub' },
          h('span', { class: `amount${debt ? ' debt' : ''}` }, ils(p.amount_due)),
          p.paid && p.paid_date ? `  שולם ב-${formatDate(p.paid_date)}` : '',
          p.note ? `  (${p.note})` : '')),
      !p.paid && Number(p.amount_due) === 0 ? h('span', { class: 'tag' }, 'פטור') : h('button', {
        class: 'pay', type: 'button', 'aria-pressed': String(!!p.paid), 'data-key': `pay-${p.id}`,
        'aria-label': `${t.full_name}: ${p.paid ? 'שולם' : 'לא שולם'}`,
        onclick: (e) => busy(e.currentTarget, async () => {
          await patch('branch_payments', p.id, p.paid ? { paid: false, paid_date: null } : { paid: true, paid_date: todayISO() });
          toast(p.paid ? `${t.full_name}: סומן כלא שולם` : `${t.full_name}: שולם`);
          rerender();
        }),
      }, p.paid ? [icon('check', 18), 'שולם'] : 'לא שולם'));
  };

  const list = !rows.length
    ? emptyState(month === current ? 'אין עדיין מתאמני סניף עם מסלול.' : 'אין שורות תשלום בחודש הזה.',
      month === current ? h('a', { class: 'btn primary', href: '#/trainee-edit/new' }, 'הוספת מתאמן') : null)
    : !shown.length
      ? emptyState('כל מתאמני הסניף שילמו החודש.')
      : keys.map((k) => {
        const items = buckets.get(k).sort((a, b) => byName(trainee(a), trainee(b)));
        const g = k === 'none' ? null : byId('groups', k);
        return h('section', { class: 'sec' },
          h('div', { class: 'sec-head' }, h('h2', {}, g ? g.name : 'בלי קבוצה'),
            h('span', { class: 'num' }, `${items.filter((p) => p.paid).length}/${items.filter((p) => p.paid || Number(p.amount_due) > 0).length} שילמו`)),
          h('ul', { class: 'list' }, items.map(row)));
      });

  return { title: 'תשלומים', body: h('div', {}, monthNav, notices, summary, filter, list) };
}

function editRow(p) {
  const t = byId('trainees', p.trainee_id) || { full_name: '' };
  return sheet(`${t.full_name}: ${formatMonth(p.month)}`, (close) => {
    const amount = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: p.amount_due });
    const paidDate = h('input', { type: 'date', value: p.paid_date || '' });
    const note = h('input', { type: 'text', value: p.note || '', maxlength: '200' });
    const save = h('button', { class: 'btn primary', type: 'submit' }, 'שמירה');
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        busy(save, async () => {
          const value = Number(amount.value);
          if (!(value >= 0)) { toast('הסכום צריך להיות מספר', 'err'); return; }
          await patch('branch_payments', p.id, {
            amount_due: value, note: note.value.trim() || null,
            paid_date: p.paid ? (paidDate.value || todayISO()) : null,
          });
          close(true);
          toast('נשמר');
          rerender();
        });
      },
    },
    field('סכום לחודש (₪)', amount, 'נלקח מהמסלול. אפשר לשנות, למשל בהנחה.'),
    p.paid && field('תאריך תשלום', paidDate),
    field('הערה', note),
    h('div', { class: 'row-actions' }, save,
      Number(p.amount_due) > 0 && !p.paid && h('button', {
        class: 'btn', type: 'button',
        onclick: async () => {
          if (!(await confirmBox(`לפטור את ${t.full_name} מתשלום על ${formatMonth(p.month)}? מתאים למי שלא התאמן החודש. הסכום יהיה 0 ₪.`, 'פטור מתשלום'))) return;
          await busy(null, async () => { await patch('branch_payments', p.id, { amount_due: 0, note: p.note || 'פטור' }); toast('סומן כפטור החודש'); });
          close(true);
          rerender();
        },
      }, 'פטור מתשלום החודש')));
  });
}
