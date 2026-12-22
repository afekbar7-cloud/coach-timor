import { h, icon } from '../ui.js';
import { S } from '../store.js';
import { todayISO, monthOf, addMonths, formatMonth, formatDate, ils, monthlyReport, MONTHS } from '../logic.js';
import { rerender } from '../nav.js';

let month = null;

const data = () => ({ payments: S.branch_payments, privateLessons: S.private_lessons, trainees: S.trainees, settings: S.settings });

export function render() {
  const current = monthOf(todayISO());
  if (!month) month = current;
  const r = monthlyReport(data(), month);

  const monthNav = h('div', { class: 'month-nav' },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'החודש הקודם', onclick: () => { month = addMonths(month, -1); rerender(); } }, icon('back')),
    h('h2', { 'aria-live': 'polite' }, formatMonth(month)),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'החודש הבא', onclick: () => { month = addMonths(month, 1); rerender(); } }, icon('next')));

  // Last 6 months, ending at the month on screen.
  const series = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5)).map((m) => ({ m, total: monthlyReport(data(), m).total }));
  const max = Math.max(...series.map((s) => s.total), 1);
  const chart = h('figure', { style: 'margin:0' },
    h('figcaption', { class: 'sr' }, 'ההכנסה שלך בחצי השנה האחרונה'),
    h('div', { class: 'bars', 'aria-hidden': 'true' }, series.map((s) => h('div', { class: `bar${s.m === month ? ' now' : ''}`, title: `${formatMonth(s.m)}: ${ils(s.total)}` },
      h('i', { style: `height:${Math.max(2, Math.round((s.total / max) * 100))}%` }, h('em', {}, s.total ? `${Math.round(s.total).toLocaleString('en-US')}` : '0')),
      h('span', {}, MONTHS[Number(s.m.slice(5, 7)) - 1].slice(0, 3))))),
    h('table', { class: 'sr' },
      h('caption', {}, 'הכנסה לפי חודש'),
      h('tbody', {}, series.map((s) => h('tr', {}, h('th', { scope: 'row' }, formatMonth(s.m)), h('td', {}, ils(s.total)))))));

  const body = h('div', {},
    monthNav,
    h('div', { class: 'big-total' },
      h('span', {}, 'ההכנסה שלך החודש'),
      h('b', { 'data-testid': 'report-total' }, ils(r.total)),
      h('p', {}, `${r.sharePercent}% ממה שנגבה בסניף, ועוד השיעורים הפרטיים ששולמו`)),
    h('ul', { class: 'calc' },
      h('li', {}, h('span', {}, `נגבה בסניף (${r.paidCount} שילמו)`), h('b', { class: 'num', 'data-testid': 'report-collected' }, ils(r.branchCollected))),
      h('li', {}, h('span', {}, `החלק שלך: ${r.sharePercent}% ממה שנגבה`), h('b', { class: 'num', 'data-testid': 'report-share' }, ils(r.share))),
      h('li', {}, h('span', {}, `שיעורים פרטיים ששולמו`), h('b', { class: 'num', 'data-testid': 'report-private' }, ils(r.privatePaid))),
      h('li', { class: 'strong' }, h('span', {}, 'סך הכול'), h('b', { class: 'num' }, ils(r.total)))),
    h('p', { class: 'muted small' }, 'כדי לבדוק את התשלום מהאקדמיה, משווים את "החלק שלך" למה שהועבר אליך.'),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'מה עוד פתוח')),
      h('ul', { class: 'calc' },
        h('li', {}, h('span', {}, 'היה אמור להיגבות בסניף'), h('b', { class: 'num' }, ils(r.branchDue))),
        h('li', {}, h('span', {}, 'עוד לא נגבה בסניף'), h('b', { class: `num${r.branchDue - r.branchCollected > 0 ? ' debt-text' : ''}` }, ils(r.branchDue - r.branchCollected))),
        h('li', {}, h('span', {}, 'שיעורים פרטיים שעוד לא שולמו'), h('b', { class: `num${r.privateUnpaid ? ' debt-text' : ''}` }, ils(r.privateUnpaid))))),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'חצי שנה אחרונה')),
      chart),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'חייבים'), h('span', { class: 'num' }, r.debtors.length ? `${r.debtors.length}` : '')),
      r.debtors.length
        ? h('ul', { class: 'list' }, r.debtors.sort((a, b) => a.name.localeCompare(b.name, 'he')).map((d) => h('li', {},
          h('a', { class: 'item', href: `#/trainee/${d.trainee_id}` },
            h('span', { class: 'item-main' },
              h('span', { class: 'item-title' }, d.name),
              h('span', { class: 'item-sub' }, d.kind === 'branch' ? 'תשלום חודשי בסניף' : `שיעור פרטי, ${formatDate(d.date)}`)),
            h('span', { class: 'amount debt' }, ils(d.amount))))))
        : h('p', { class: 'muted' }, 'אין חובות בחודש הזה.')));

  return { title: 'דוח חודשי', back: '#/home', body };
}
