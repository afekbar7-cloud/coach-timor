import { h, toast, busy, field, switchRow, segmented } from '../ui.js';
import { S, byId, add, patch, activeGroups, ensureMonth } from '../store.js';
import { todayISO, monthOf, ils, LEVELS } from '../logic.js';
import { go } from '../nav.js';

export function render([id, from]) {
  const isNew = !id || id === 'new';
  const orig = isNew ? null : byId('trainees', id);
  if (!isNew && !orig) return { title: 'מתאמן', back: '#/trainees', body: h('p', {}, 'המתאמן לא נמצא.') };

  const t = orig ? { ...orig } : {
    full_name: '', phone: '', birth_year: null, parent_name: '', parent_phone: '', level: null,
    in_branch: from !== 'private', private_client: from === 'private', group_id: null, plan_id: null,
    health_decl_received: false, health_decl_date: null, status: 'active',
  };

  const err = h('p', { class: 'form-err', role: 'alert' });
  const name = h('input', { type: 'text', value: t.full_name, required: true, autocomplete: 'off', maxlength: '80' });
  const phone = h('input', { type: 'tel', value: t.phone || '', inputmode: 'tel', autocomplete: 'off', dir: 'ltr', placeholder: '050-0000000' });
  const birth = h('input', { type: 'number', inputmode: 'numeric', value: t.birth_year ?? '', min: '1920', max: '2030', placeholder: 'למשל 2014' });
  const parentName = h('input', { type: 'text', value: t.parent_name || '', autocomplete: 'off' });
  const parentPhone = h('input', { type: 'tel', value: t.parent_phone || '', inputmode: 'tel', autocomplete: 'off', dir: 'ltr' });
  const groups = activeGroups();
  const group = h('select', {}, h('option', { value: '' }, 'בלי קבוצה כרגע'),
    groups.map((g) => h('option', { value: g.id, selected: g.id === t.group_id ? true : null }, g.name)));
  const plan = h('select', {}, h('option', { value: '' }, 'בלי מסלול'),
    S.plans.map((p) => h('option', { value: p.id, selected: p.id === t.plan_id ? true : null }, `${p.name}, ${ils(p.monthly_price)} לחודש`)));
  const healthDate = h('input', { type: 'date', value: t.health_decl_date || '', max: todayISO() });

  const branchBox = h('div', { hidden: !t.in_branch }, field('קבוצה', group), field('מסלול חודשי', plan, 'הסכום לתשלום החודשי נלקח מהמסלול.'));
  const healthBox = h('div', { hidden: !t.health_decl_received }, field('התקבלה בתאריך', healthDate));
  const parentBox = h('fieldset', { class: 'box' },
    h('legend', {}, 'פרטי הורה'),
    h('p', { class: 'hint' }, 'למתאמנים מתחת לגיל 18.'),
    field('שם ההורה', parentName), field('טלפון ההורה', parentPhone));

  const save = h('button', { class: 'btn primary block', type: 'submit' }, isNew ? 'הוספת המתאמן' : 'שמירת השינויים');

  const form = h('form', {
    novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      err.textContent = '';
      const full = name.value.trim();
      if (!full) { err.textContent = 'צריך למלא שם מלא.'; name.focus(); return; }
      const by = birth.value ? Number(birth.value) : null;
      if (by != null && (by < 1920 || by > 2030)) { err.textContent = 'שנת הלידה צריכה להיות בין 1920 ל-2030.'; birth.focus(); return; }
      const row = {
        full_name: full, phone: phone.value.trim() || null, birth_year: by,
        parent_name: parentName.value.trim() || null, parent_phone: parentPhone.value.trim() || null,
        level: t.level ? Number(t.level) : null, in_branch: t.in_branch, private_client: t.private_client,
        group_id: t.in_branch ? (group.value || null) : null, plan_id: t.in_branch ? (plan.value || null) : null,
        health_decl_received: t.health_decl_received,
        health_decl_date: t.health_decl_received ? (healthDate.value || todayISO()) : null,
      };
      busy(save, async () => {
        const saved = isNew ? await add('trainees', row) : await patch('trainees', orig.id, row);
        await syncCurrentMonth(orig, saved);
        toast(isNew ? `${saved.full_name} נוסף` : 'השינויים נשמרו');
        go(from === 'private' ? `private/${saved.id}` : `trainee/${saved.id}`);
      });
    },
  },
  field('שם מלא', name),
  h('div', { class: 'two' }, field('טלפון', phone), field('שנת לידה', birth)),
  segmented('level', [['', 'לא ידוע'], ...Object.entries(LEVELS).map(([k, v]) => [k, `${k} ${v}`])], t.level ?? '', (v) => { t.level = v || null; }, 'רמה'),
  switchRow('מתאמן בסניף', t.in_branch, (e) => { t.in_branch = e.target.checked; branchBox.hidden = !t.in_branch; }, 'בקבוצות של האקדמיה'),
  branchBox,
  switchRow('שיעורים פרטיים', t.private_client, (e) => { t.private_client = e.target.checked; }, 'לקוח פרטי שלך'),
  switchRow('הצהרת בריאות התקבלה', t.health_decl_received, (e) => {
    t.health_decl_received = e.target.checked;
    healthBox.hidden = !t.health_decl_received;
    if (t.health_decl_received && !healthDate.value) healthDate.value = todayISO();
  }, 'שומרים רק שהתקבלה ומתי. את התוכן עצמו לא שומרים כאן.'),
  healthBox,
  parentBox,
  err,
  h('div', { style: 'margin-top:8px' }, save));

  return {
    title: isNew ? 'מתאמן חדש' : `עריכה: ${orig.full_name}`,
    back: isNew ? (from === 'private' ? '#/private' : '#/trainees') : `#/trainee/${orig.id}`,
    body: form,
  };
}

/** Keep this month's payment row in step: new branch trainee gets a row; a plan change updates an unpaid row. */
async function syncCurrentMonth(before, after) {
  const month = monthOf(todayISO());
  const row = S.branch_payments.find((p) => p.trainee_id === after.id && p.month === month);
  if (row && !row.paid && before && before.plan_id !== after.plan_id && after.plan_id) {
    const plan = byId('plans', after.plan_id);
    if (plan) await patch('branch_payments', row.id, { amount_due: Number(plan.monthly_price) });
  }
  await ensureMonth(month);
}
