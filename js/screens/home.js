import { h, icon, ballMark } from '../ui.js';
import { S, db, activeTrainees, activeGroups } from '../store.js';
import { todayISO, monthOf, formatMonth, monthlyReport, ils, weekdayName, formatDate, backupDue, MONTHS } from '../logic.js';

export function render() {
  const today = todayISO();
  const month = monthOf(today);
  const r = monthlyReport({ payments: S.branch_payments, privateLessons: S.private_lessons, trainees: S.trainees, settings: S.settings }, month);
  const monthName = MONTHS[Number(month.slice(5, 7)) - 1];
  const rowsCount = r.paidCount + r.unpaidCount;

  const hero = h('div', {},
    h('div', { class: 'hello' },
      ballMark(44),
      h('div', {},
        h('h1', { tabindex: '-1' }, 'שלום טימור'),
        h('p', {}, `${weekdayName(today)}, ${formatDate(today)}`)),
      h('a', { class: 'icon-btn', href: '#/settings', 'aria-label': 'הגדרות וגיבוי' }, icon('gear'))),
    db.mode === 'demo' && h('span', { class: 'demo-flag' }, 'מצב הדגמה: נתונים לדוגמה בלבד'),
    h('section', { class: 'board', 'aria-label': `החודש שלך: ${formatMonth(month)}` },
      h('div', { class: 'board-main' },
        h('span', { class: 'board-label' }, `ההכנסה שלך ב${monthName}`),
        h('span', { class: 'board-big num', 'data-testid': 'home-income' }, ils(r.total))),
      h('div', { class: 'board-cells' },
        h('a', { class: 'board-cell', href: '#/payments' },
          h('b', { class: 'num' }, `${r.paidCount}/${rowsCount}`), h('span', {}, 'שילמו בסניף')),
        h('a', { class: `board-cell${r.unpaidCount ? ' alert' : ''}`, href: '#/payments/unpaid', 'data-testid': 'home-unpaid' },
          h('b', { class: 'num' }, String(r.unpaidCount)), h('span', {}, 'עוד לא שילמו')),
        h('a', { class: 'board-cell', href: '#/private' },
          h('b', { class: 'num' }, String(r.privateCount)), h('span', {}, 'שיעורים פרטיים')))));

  const tile = (href, ic, label, sub) => h('a', { class: 'tile', href }, icon(ic, 28), h('span', {}, label, h('small', {}, sub)));

  const body = h('div', {},
    backupDue(S.settings) && h('div', { class: 'notice', role: 'note' },
      icon('download', 20),
      h('p', {}, S.settings?.last_backup_at ? 'עבר חודש מהגיבוי האחרון.' : 'עוד לא הורדת גיבוי של הנתונים.'),
      h('a', { class: 'btn small', href: '#/settings' }, 'להורדת גיבוי')),
    h('nav', { class: 'tiles', 'aria-label': 'פעולות' },
      tile('#/attendance', 'attendance', 'נוכחות', 'מי הגיע לאימון'),
      tile('#/private', 'racket', 'שיעור פרטי', 'רישום ותשלום'),
      tile('#/trainees', 'users', 'מתאמנים', `${activeTrainees().length} פעילים`),
      tile('#/groups', 'groups', 'קבוצות', `${activeGroups().length} קבוצות`),
      tile('#/payments', 'wallet', 'תשלומים', r.unpaidCount ? `${r.unpaidCount} עוד לא שילמו` : 'כולם שילמו'),
      tile('#/report', 'chart', 'דוח חודשי', formatMonth(month))));

  return { title: '', hero, body };
}
