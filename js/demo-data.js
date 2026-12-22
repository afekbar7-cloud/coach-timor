// Fake data for demo mode only. Names are made up; phone numbers are clearly fake (050-000xxxx).
// Dates are relative to today so the demo always looks current.

import { todayISO, monthOf, addMonths } from './logic.js';

function rng(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}

let n = 0;
const id = (p) => `${p}-${String(++n).padStart(4, '0')}`;

function shiftDays(iso, days) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildDemoData() {
  n = 0;
  const rand = rng(7);
  const today = todayISO();
  const month = monthOf(today);
  const now = new Date().toISOString();
  const base = { owner_id: 'demo', created_at: now };

  const plans = [
    { ...base, id: id('plan'), name: 'פעמיים בשבוע', monthly_price: 350, sessions_per_week: 2 },
    { ...base, id: id('plan'), name: 'פעם בשבוע', monthly_price: 250, sessions_per_week: 1 },
    { ...base, id: id('plan'), name: 'חלקי (כ-3 בחודש)', monthly_price: 200, sessions_per_week: 0.75 },
  ];
  const [p2, p1, p0] = plans.map((p) => p.id);

  const groups = [
    { name: 'ילדים מתחילים', schedule_text: 'ראשון ורביעי 16:00-17:00', capacity: 8 },
    { name: 'ילדים ממשיכים', schedule_text: 'ראשון ורביעי 17:00-18:00', capacity: 8 },
    { name: 'קבוצה תחרותית 11-13', schedule_text: 'שני וחמישי 16:30-18:00', capacity: 8 },
    { name: 'נוער', schedule_text: 'שני וחמישי 18:00-19:30', capacity: 8 },
    { name: 'מבוגרים', schedule_text: 'שלישי 19:30-21:00', capacity: 8 },
  ].map((g) => ({ ...base, id: id('grp'), active: true, ...g }));
  const G = groups.map((g) => g.id);

  // [name, birth_year, level, group index or null, plan, extra]
  const people = [
    ['נועם לוי', 2017, 1, 0, p2], ['מאיה כהן', 2016, 1, 0, p2], ['איתי מזרחי', 2017, 2, 0, p1],
    ['שירה פרץ', 2016, 1, 0, p1], ['יונתן ביטון', 2015, 4, 0, p2], ['אלה אזולאי', 2017, 1, 0, p0],
    ['עומר דהן', 2015, 2, 1, p2], ['תמר אברהם', 2014, 3, 1, p2], ['אריאל פרידמן', 2015, 2, 1, p1],
    ['רוני גבאי', 2014, 3, 1, p2], ['ליה שושן', 2015, 2, 1, null],
    ['דניאל אוחיון', 2013, 4, 2, p2], ['נגה חדד', 2014, 4, 2, p2], ['אדם עמר', 2013, 5, 2, p2],
    ['יעל טל', 2012, 4, 2, p1], ['איתן מלכה', 2013, 3, 2, p2],
    ['עידו סויסה', 2010, 3, 3, p2], ['הילה וקנין', 2009, 4, 3, p1], ['גל אלמוג', 2011, 3, 3, p2],
    ['רז נחום', 2010, 1, 3, p1], ['ענבר יוסף', 2009, 3, 3, p0],
    ['שלומי בן דוד', 1985, 2, 4, p1, { private_client: true }], ['מיכל רוזן', 1990, 3, 4, p1],
    ['אבי סלומון', 1978, 2, 4, p1], ['קרן אשכנזי', 1992, 3, 4, p1],
    ['טל ברגר', 2014, 2, null, p1], ['אורי קדוש', 2012, 3, null, p2],
  ];
  const privateOnly = [
    ['יואב שמעוני', 1988, 3], ['דנה גולן', 1995, 2], ['עמית הררי', 1983, 4],
  ];

  let phone = 100;
  const fakePhone = () => `050-000${String(phone++).padStart(4, '0')}`;
  const trainees = [];
  for (const [full_name, birth_year, level, gi, plan_id, extra] of people) {
    const minor = 2026 - birth_year < 18;
    trainees.push({
      ...base, id: id('trn'), full_name, phone: fakePhone(), birth_year, level,
      parent_name: minor ? 'הורה של ' + full_name.split(' ')[0] : null,
      parent_phone: minor ? fakePhone() : null,
      in_branch: true, private_client: false, group_id: gi == null ? null : G[gi], plan_id,
      health_decl_received: rand() > 0.15, health_decl_date: shiftDays(today, -Math.floor(rand() * 120 + 10)),
      status: 'active', ...extra,
    });
  }
  for (const [full_name, birth_year, level] of privateOnly) {
    trainees.push({
      ...base, id: id('trn'), full_name, phone: fakePhone(), birth_year, level,
      parent_name: null, parent_phone: null, in_branch: false, private_client: true,
      group_id: null, plan_id: null, health_decl_received: true,
      health_decl_date: shiftDays(today, -60), status: 'active',
    });
  }
  trainees.push({
    ...base, id: id('trn'), full_name: 'יהלי נגר', phone: fakePhone(), birth_year: 2013, level: 2,
    parent_name: 'הורה של יהלי', parent_phone: fakePhone(), in_branch: true, private_client: false,
    group_id: null, plan_id: p1, health_decl_received: true, health_decl_date: shiftDays(today, -300),
    status: 'archived',
  });
  for (const t of trainees) if (!t.health_decl_received) t.health_decl_date = null;

  // Monthly payments: 6 months back fully paid (a few late in the previous month), this month about half.
  const branch = trainees.filter((t) => t.in_branch && t.status === 'active' && t.plan_id);
  const price = new Map(plans.map((p) => [p.id, p.monthly_price]));
  const branch_payments = [];
  for (let back = 5; back >= 0; back--) {
    const m = addMonths(month, -back);
    branch.forEach((t, i) => {
      const paid = back === 0 ? rand() > 0.45 : !(back === 1 && (i === 3 || i === 17));
      branch_payments.push({
        ...base, id: id('pay'), trainee_id: t.id, month: m, amount_due: price.get(t.plan_id),
        paid, paid_date: paid ? shiftDays(m, Math.floor(rand() * 10)) : null, note: null,
      });
    });
  }

  // Private lessons over the last 6 months.
  const privateClients = trainees.filter((t) => t.private_client && t.status === 'active');
  const methods = ['bit', 'bit', 'transfer', 'cash', 'card'];
  const private_lessons = [];
  for (let d = -170; d <= 0; d += 3) {
    if (rand() < 0.45) continue;
    const date = shiftDays(today, d);
    const t = privateClients[Math.floor(rand() * privateClients.length)];
    const paid = d < -10 ? rand() > 0.03 : rand() > 0.5;
    private_lessons.push({
      ...base, id: id('les'), date, trainee_id: t.id, price: 170, paid,
      method: paid ? methods[Math.floor(rand() * methods.length)] : null, note: null,
    });
  }

  // Attendance: the last 6 meetings of each group, every 3-4 days.
  const group_sessions = [];
  const attendance = [];
  groups.forEach((g, gi) => {
    const members = trainees.filter((t) => t.group_id === g.id && t.status === 'active');
    for (let k = 1; k <= 6; k++) {
      const s = { ...base, id: id('ses'), group_id: g.id, date: shiftDays(today, -(k * 3.5 | 0) - gi % 2) };
      group_sessions.push(s);
      for (const t of members) attendance.push({ ...base, id: id('att'), session_id: s.id, trainee_id: t.id, present: rand() > 0.15 });
    }
  });

  const noteTexts = [
    'עבודה על פורהנד: לסיים את התנועה מעל הכתף. השתפרות יפה.',
    'צריך לחזק את ההגשה השנייה. לתרגל טוס יציב.',
    'משחק רשת טוב. לעבור לקבוצה מתקדמת יותר בעוד חודש.',
    'בקהנד בשתי ידיים: לעבוד על הרגליים לפני המכה.',
  ];
  const progress_notes = trainees.slice(0, 12).filter((_, i) => i % 3 === 0).map((t, i) => ({
    ...base, id: id('note'), trainee_id: t.id, date: shiftDays(today, -(i * 9 + 4)), text: noteTexts[i % noteTexts.length],
  }));

  const settings = [{ ...base, id: id('set'), share_percent: 40, default_private_price: 170, last_backup_at: null }];

  return { settings, plans, groups, trainees, group_sessions, attendance, branch_payments, private_lessons, progress_notes };
}
