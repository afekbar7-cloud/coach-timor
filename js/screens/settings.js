import { h, icon, toast, busy, sheet, confirmBox, field } from '../ui.js';
import { S, db, byId, add, patch, remove, load } from '../store.js';
import { todayISO, formatDate, formatMonth, ils, LEVELS, METHODS } from '../logic.js';
import { rerender } from '../nav.js';

const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
export const APP_VERSION = '1.0.0';

export function render() {
  const s = S.settings || {};
  const share = h('input', { type: 'number', inputmode: 'decimal', min: '0', max: '100', step: '0.5', value: s.share_percent ?? 40 });
  const price = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: s.default_private_price ?? 170 });
  const saveBtn = h('button', { class: 'btn primary', type: 'submit' }, 'שמירה');
  const backupBtn = h('button', { class: 'btn primary block', type: 'button', onclick: () => busy(backupBtn, downloadBackup) }, icon('download', 20), 'הורדת גיבוי לאקסל');
  const email = h('span', {});
  db.auth.email().then((e) => { email.textContent = e; });

  const body = h('div', {},
    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'חישובים')),
      h('form', {
        onsubmit: (e) => {
          e.preventDefault();
          const sp = Number(share.value);
          const dp = Number(price.value);
          if (!(sp >= 0 && sp <= 100)) { toast('האחוז צריך להיות בין 0 ל-100', 'err'); share.focus(); return; }
          if (!(dp >= 0)) { toast('המחיר צריך להיות מספר', 'err'); price.focus(); return; }
          busy(saveBtn, async () => { await patch('settings', S.settings.id, { share_percent: sp, default_private_price: dp }); toast('ההגדרות נשמרו'); });
        },
      },
      h('div', { class: 'two' },
        field('אחוז השותפות בסניף', share),
        field('מחיר שיעור פרטי (₪)', price)),
      h('p', { class: 'hint', style: 'margin-top:-6px' }, 'האחוז מחושב ממה שנגבה בפועל בסניף.'),
      saveBtn)),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'מסלולים חודשיים'),
        h('button', { class: 'link-btn', type: 'button', onclick: () => editPlan(null) }, '+ מסלול')),
      h('ul', { class: 'list' }, S.plans.map((p) => {
        const used = S.trainees.filter((t) => t.plan_id === p.id && t.status !== 'archived').length;
        return h('li', {}, h('button', { class: 'item', type: 'button', onclick: () => editPlan(p) },
          h('span', { class: 'item-main' }, h('span', { class: 'item-title' }, p.name), h('span', { class: 'item-sub' }, `${used} מתאמנים`)),
          h('span', { class: 'amount' }, ils(p.monthly_price)), icon('edit', 18)));
      })),
      h('p', { class: 'hint', style: 'margin-top:8px' }, 'שינוי מחיר משפיע על החודשים הבאים. בחודש הנוכחי משנים סכום במסך התשלומים.')),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'גיבוי')),
      h('p', { style: 'margin-top:0' }, 'קובץ אקסל עם כל הנתונים. כדאי להוריד פעם בחודש ולשמור בדרייב.'),
      h('p', { class: 'muted small' }, s.last_backup_at ? `הגיבוי האחרון: ${formatDate(s.last_backup_at.slice(0, 10))}` : 'עוד לא הורדת גיבוי.'),
      backupBtn),

    h('section', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', {}, 'חשבון')),
      h('p', { style: 'margin-top:0' }, 'מחובר בתור: ', email),
      db.mode === 'demo'
        ? h('button', {
          class: 'btn', type: 'button',
          onclick: async (e) => {
            if (!(await confirmBox('להחזיר את נתוני הדמה למצב ההתחלתי? כל מה שהוזן בהדגמה יימחק.', 'איפוס'))) return;
            await busy(e.target, async () => { db.reset(); await load(); toast('נתוני הדמה אופסו'); rerender(); });
          },
        }, 'איפוס נתוני הדמה')
        : h('button', {
          class: 'btn', type: 'button',
          onclick: async () => {
            if (!(await confirmBox('לצאת מהמערכת? בכניסה הבאה צריך מייל וסיסמה.', 'יציאה'))) return;
            await db.auth.signOut();
            location.hash = '';
            location.reload();
          },
        }, icon('logout', 20), 'יציאה')),
    h('p', { class: 'muted small', style: 'margin-top:28px;text-align:center' }, `Coach Timor, גרסה ${APP_VERSION}`));

  return { title: 'הגדרות וגיבוי', back: '#/home', body };
}

function editPlan(p) {
  const isNew = !p;
  const used = p ? S.trainees.filter((t) => t.plan_id === p.id).length : 0;
  return sheet(isNew ? 'מסלול חדש' : `עריכה: ${p.name}`, (close) => {
    const name = h('input', { type: 'text', value: p?.name || '', maxlength: '60', required: true });
    const price = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '1', value: p?.monthly_price ?? '' });
    const per = h('input', { type: 'number', inputmode: 'decimal', min: '0', max: '7', step: '0.25', value: p?.sessions_per_week ?? '' });
    const save = h('button', { class: 'btn primary', type: 'submit' }, 'שמירה');
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        if (!name.value.trim() || price.value === '' || !(Number(price.value) >= 0)) { toast('צריך שם ומחיר', 'err'); return; }
        const row = { name: name.value.trim(), monthly_price: Number(price.value), sessions_per_week: per.value === '' ? null : Number(per.value) };
        busy(save, async () => {
          if (isNew) await add('plans', row); else await patch('plans', p.id, row);
          toast('המסלול נשמר');
          close(true);
          rerender();
        });
      },
    },
    field('שם המסלול', name),
    h('div', { class: 'two' }, field('מחיר לחודש (₪)', price), field('אימונים בשבוע', per)),
    h('div', { class: 'row-actions' }, save,
      !isNew && h('button', {
        class: 'btn', type: 'button', disabled: used > 0 ? true : null,
        title: used > 0 ? 'יש מתאמנים במסלול הזה' : null,
        onclick: async () => {
          if (!(await confirmBox(`למחוק את המסלול "${p.name}"?`, 'מחיקה', true))) return;
          await busy(null, async () => { await remove('plans', p.id); toast('המסלול נמחק'); });
          close(true);
          rerender();
        },
      }, used > 0 ? `יש ${used} מתאמנים במסלול` : 'מחיקה')));
  });
}

/** All tables to one Excel file, with names instead of internal ids. */
async function downloadBackup() {
  const XLSX = await import(SHEETJS);
  const tn = (id) => byId('trainees', id)?.full_name || '';
  const gn = (id) => byId('groups', id)?.name || '';
  const yes = (b) => (b ? 'כן' : 'לא');
  const sessions = new Map(S.group_sessions.map((s) => [s.id, s]));
  const sheets = {
    'מתאמנים': S.trainees.map((t) => ({
      'שם': t.full_name, 'טלפון': t.phone || '', 'שנת לידה': t.birth_year || '', 'רמה': t.level ? `${t.level} ${LEVELS[t.level]}` : '',
      'בסניף': yes(t.in_branch), 'פרטי': yes(t.private_client), 'קבוצה': gn(t.group_id), 'מסלול': byId('plans', t.plan_id)?.name || '',
      'הורה': t.parent_name || '', 'טלפון הורה': t.parent_phone || '', 'הצהרת בריאות': yes(t.health_decl_received),
      'תאריך הצהרה': formatDate(t.health_decl_date), 'סטטוס': t.status === 'archived' ? 'ארכיון' : 'פעיל',
    })),
    'קבוצות': S.groups.map((g) => ({ 'שם': g.name, 'ימים ושעות': g.schedule_text || '', 'מקסימום': g.capacity || '', 'פעילה': yes(g.active) })),
    'מסלולים': S.plans.map((p) => ({ 'שם': p.name, 'מחיר לחודש': Number(p.monthly_price), 'אימונים בשבוע': p.sessions_per_week ?? '' })),
    'תשלומי סניף': [...S.branch_payments].sort((a, b) => a.month.localeCompare(b.month)).map((p) => ({
      'חודש': formatMonth(p.month), 'מתאמן': tn(p.trainee_id), 'סכום': Number(p.amount_due), 'שולם': yes(p.paid),
      'תאריך תשלום': formatDate(p.paid_date), 'הערה': p.note || '',
    })),
    'שיעורים פרטיים': [...S.private_lessons].sort((a, b) => a.date.localeCompare(b.date)).map((l) => ({
      'תאריך': formatDate(l.date), 'מתאמן': tn(l.trainee_id), 'מחיר': Number(l.price), 'שולם': yes(l.paid),
      'אמצעי תשלום': METHODS[l.method] || '', 'הערה': l.note || '',
    })),
    'נוכחות': S.attendance.filter((a) => sessions.has(a.session_id)).map((a) => ({ s: sessions.get(a.session_id), a }))
      .sort((x, y) => x.s.date.localeCompare(y.s.date)).map(({ s, a }) => ({
        'תאריך': formatDate(s.date), 'קבוצה': gn(s.group_id), 'מתאמן': tn(a.trainee_id), 'הגיע': yes(a.present),
      })),
    'הערות התקדמות': S.progress_notes.map((n) => ({ 'תאריך': formatDate(n.date), 'מתאמן': tn(n.trainee_id), 'הערה': n.text })),
    'הגדרות': [{ 'אחוז שותפות': Number(S.settings?.share_percent ?? 40), 'מחיר שיעור פרטי': Number(S.settings?.default_private_price ?? 170) }],
  };
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'אין נתונים' }]), name);
  }
  XLSX.writeFile(wb, `coach-timor-backup-${todayISO()}.xlsx`);
  await patch('settings', S.settings.id, { last_backup_at: new Date().toISOString() });
  toast('הגיבוי ירד');
  rerender();
}
