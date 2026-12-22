import { h, icon, toast, busy, sheet, confirmBox, field, switchRow, segmented, emptyState } from '../ui.js';
import { S, byId, addMany, patch, remove, activeTrainees, byName } from '../store.js';
import { todayISO, monthOf, formatDate, formatMonth, ils, splitPrice, METHODS } from '../logic.js';
import { rerender, go } from '../nav.js';

const METHOD_OPTIONS = Object.entries(METHODS);
let lastMethod = 'bit';

export function render(params) {
  const today = todayISO();
  const month = monthOf(today);
  const trainees = activeTrainees();
  const options = [...trainees.filter((t) => t.private_client).sort(byName), ...trainees.filter((t) => !t.private_client).sort(byName)];
  const preset = byId('trainees', params[0]);

  // ----- new lesson form -----
  const err = h('p', { class: 'form-err', role: 'alert' });
  const pickers = [];
  const pickerBox = h('div', {});
  const traineeSelect = (value) => h('select', { required: true },
    h('option', { value: '' }, 'בחירת מתאמן'),
    options.length && h('optgroup', { label: 'לקוחות פרטיים' }, options.filter((t) => t.private_client).map((t) => h('option', { value: t.id, selected: t.id === value ? true : null }, t.full_name))),
    options.some((t) => !t.private_client) && h('optgroup', { label: 'מתאמני הסניף' }, options.filter((t) => !t.private_client).map((t) => h('option', { value: t.id, selected: t.id === value ? true : null }, t.full_name))));
  const price = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: S.settings?.default_private_price ?? 170 });
  const splitHint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const date = h('input', { type: 'date', value: today, max: today });
  const note = h('input', { type: 'text', maxlength: '200', placeholder: 'לא חובה' });
  let paid = true;
  let method = lastMethod;
  const methodBox = h('div', {}, segmented('method', METHOD_OPTIONS, method, (v) => { method = v; }, 'איך שולם'));

  const updateSplit = () => {
    const n = pickers.length;
    splitHint.textContent = n > 1 ? `שיעור זוגי: כל משתתף משלם ${splitPrice(price.value, n).map(ils).join(' / ')}` : '';
  };
  const drawPickers = () => {
    pickerBox.replaceChildren(...pickers.map((sel, i) => {
      sel.id = `lesson-trainee-${i}`;
      return h('div', { class: 'field' },
        h('label', { for: sel.id }, i === 0 ? 'מתאמן' : 'משתתף נוסף'),
        h('div', { style: 'display:flex;gap:8px' }, sel,
          i > 0 && h('button', { class: 'icon-btn', type: 'button', style: 'color:var(--mute)', 'aria-label': 'הסרת המשתתף', onclick: () => { pickers.splice(i, 1); drawPickers(); } }, icon('x'))));
    }));
    updateSplit();
  };
  pickers.push(traineeSelect(preset?.id));
  drawPickers();
  price.addEventListener('input', updateSplit);

  const save = h('button', { class: 'btn primary block', type: 'submit' }, 'שמירת השיעור');
  const form = h('form', {
    novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      err.textContent = '';
      const ids = pickers.map((s) => s.value);
      if (ids.some((v) => !v)) { err.textContent = 'צריך לבחור מתאמן.'; pickers.find((s) => !s.value).focus(); return; }
      if (new Set(ids).size !== ids.length) { err.textContent = 'אותו מתאמן נבחר פעמיים.'; return; }
      const total = Number(price.value);
      if (!(total >= 0) || price.value === '') { err.textContent = 'צריך להזין מחיר.'; price.focus(); return; }
      if (!date.value) { err.textContent = 'צריך לבחור תאריך.'; date.focus(); return; }
      const shares = splitPrice(total, ids.length);
      busy(save, async () => {
        await addMany('private_lessons', ids.map((tid, i) => ({
          trainee_id: tid, date: date.value, price: shares[i], paid, method: paid ? method : null, note: note.value.trim() || null,
        })));
        if (paid) lastMethod = method;
        toast(ids.length > 1 ? 'השיעור הזוגי נשמר' : 'השיעור נשמר');
        go('private');
      });
    },
  },
  pickerBox,
  h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin:-6px 0 14px' },
    h('button', { class: 'link-btn', type: 'button', onclick: () => { pickers.push(traineeSelect('')); drawPickers(); pickers.at(-1).focus(); } }, '+ משתתף נוסף (שיעור זוגי)'),
    h('a', { class: 'link-btn', href: '#/trainee-edit/new/private' }, '+ לקוח חדש')),
  h('div', { class: 'two' }, field('תאריך', date), field('מחיר השיעור (₪)', price)),
  splitHint,
  switchRow('שולם', paid, (e) => { paid = e.target.checked; methodBox.hidden = !paid; }),
  methodBox,
  field('הערה', note),
  err,
  save);

  // ----- lists -----
  const unpaid = S.private_lessons.filter((l) => !l.paid && Number(l.price) > 0).sort((a, b) => a.date.localeCompare(b.date));
  const thisMonth = S.private_lessons.filter((l) => monthOf(l.date) === month).sort((a, b) => b.date.localeCompare(a.date));
  const name = (l) => byId('trainees', l.trainee_id)?.full_name || '';

  const lessonRow = (l, showPay) => h('li', { class: 'item' },
    h('button', { class: 'item-main row-btn', type: 'button', onclick: () => editLesson(l), 'aria-label': `עריכת השיעור של ${name(l)} מ-${formatDate(l.date)}` },
      h('span', { class: 'item-title' }, name(l)),
      h('span', { class: 'item-sub' }, formatDate(l.date), l.paid ? `, ${METHODS[l.method] || 'שולם'}` : '', l.note ? `, ${l.note}` : '')),
    h('span', { class: `amount${l.paid ? '' : ' debt'}` }, ils(l.price)),
    showPay && h('button', { class: 'pay', type: 'button', 'aria-pressed': 'false', onclick: () => markPaid(l), 'aria-label': `סימון ששולם: ${name(l)} ${formatDate(l.date)}` }, 'לא שולם'));

  const monthTotal = thisMonth.filter((l) => l.paid).reduce((s, l) => s + Number(l.price), 0);

  const body = h('div', {},
    !options.length
      ? emptyState('כדי לרשום שיעור, קודם מוסיפים את המתאמן.', h('a', { class: 'btn primary', href: '#/trainee-edit/new/private' }, 'לקוח חדש'))
      : h('section', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', {}, 'שיעור חדש')), form),
    unpaid.length > 0 && h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'עוד לא שולמו'),
        h('span', { class: 'num debt-text' }, ils(unpaid.reduce((s, l) => s + Number(l.price), 0)))),
      h('ul', { class: 'list' }, unpaid.map((l) => lessonRow(l, true)))),
    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, `השיעורים של ${formatMonth(month)}`),
        h('span', { class: 'num' }, `${thisMonth.length} שיעורים, ${ils(monthTotal)} שולמו`)),
      thisMonth.length ? h('ul', { class: 'list' }, thisMonth.map((l) => lessonRow(l, false)))
        : h('p', { class: 'muted' }, 'עוד לא נרשמו שיעורים החודש.')));

  return { title: 'שיעור פרטי', body };
}

function markPaid(l) {
  return sheet('איך שולם?', (close) => h('ul', { class: 'pick-list' }, METHOD_OPTIONS.map(([v, label]) => h('li', {},
    h('button', {
      type: 'button',
      onclick: async () => {
        await busy(null, async () => { await patch('private_lessons', l.id, { paid: true, method: v }); lastMethod = v; toast('סומן כשולם'); });
        close(true);
        rerender();
      },
    }, label)))));
}

function editLesson(l) {
  const t = byId('trainees', l.trainee_id);
  return sheet(`שיעור של ${t?.full_name || ''}`, (close) => {
    const date = h('input', { type: 'date', value: l.date });
    const price = h('input', { type: 'number', inputmode: 'decimal', min: '0', value: l.price });
    const note = h('input', { type: 'text', value: l.note || '', maxlength: '200' });
    let paid = l.paid;
    let method = l.method || lastMethod;
    const methodBox = h('div', { hidden: !paid }, segmented('edit-method', METHOD_OPTIONS, method, (v) => { method = v; }, 'איך שולם'));
    const save = h('button', { class: 'btn primary', type: 'submit' }, 'שמירה');
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        if (!date.value || price.value === '' || !(Number(price.value) >= 0)) { toast('צריך תאריך ומחיר', 'err'); return; }
        busy(save, async () => {
          await patch('private_lessons', l.id, { date: date.value, price: Number(price.value), paid, method: paid ? method : null, note: note.value.trim() || null });
          toast('השיעור נשמר');
          close(true);
          rerender();
        });
      },
    },
    h('div', { class: 'two' }, field('תאריך', date), field('מחיר (₪)', price)),
    switchRow('שולם', paid, (e) => { paid = e.target.checked; methodBox.hidden = !paid; }),
    methodBox,
    field('הערה', note),
    h('div', { class: 'row-actions' }, save,
      h('button', {
        class: 'btn', type: 'button',
        onclick: async () => {
          if (!(await confirmBox('למחוק את השיעור? אי אפשר לבטל את המחיקה.', 'מחיקה', true))) return;
          await busy(null, async () => { await remove('private_lessons', l.id); toast('השיעור נמחק'); });
          close(true);
          rerender();
        },
      }, icon('trash', 18), 'מחיקה')));
  });
}
