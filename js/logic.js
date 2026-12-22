// Pure business logic: no DOM, no database. Everything here is covered by tests/unit/logic.test.mjs.

export const TZ = 'Asia/Jerusalem';

const isoFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Today's date in Israel as 'YYYY-MM-DD'. */
export function todayISO(d = new Date()) {
  return isoFmt.format(d);
}

/** First day of the month of an ISO date: '2026-12-22' -> '2026-12-01'. */
export function monthOf(iso) {
  return iso.slice(0, 7) + '-01';
}

export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-01`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

export function formatShortDate(iso) {
  if (!iso) return '';
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)}.${Number(m)}`;
}

export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export function formatMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** 'יום שלישי' for an ISO date. Uses noon UTC so the weekday never shifts. */
export function weekdayName(iso) {
  return 'יום ' + DAYS[new Date(iso + 'T12:00:00Z').getUTCDay()];
}

const numFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export function ils(n) {
  return `${numFmt.format(Number(n) || 0)} ₪`;
}

/** {min, max, median} of the non-empty levels, or null when there are none. */
export function levelStats(levels) {
  const v = levels.filter((x) => x != null).map(Number).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  const median = v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
  return { min: v[0], max: v[v.length - 1], median };
}

/** A trainee whose level is 2 or more away from the group's median level. */
export function isOutlier(level, stats) {
  if (level == null || !stats) return false;
  return Math.abs(Number(level) - stats.median) >= 2;
}

const isActiveBranch = (t) => t.status !== 'archived' && t.in_branch;

/** Payment rows that should exist for `month` but don't yet: active branch trainees with a plan. */
export function missingPaymentRows(trainees, plans, payments, month) {
  const has = new Set(payments.filter((p) => p.month === month).map((p) => p.trainee_id));
  const price = new Map(plans.map((p) => [p.id, Number(p.monthly_price)]));
  return trainees
    .filter((t) => isActiveBranch(t) && t.plan_id && price.has(t.plan_id) && !has.has(t.id))
    .map((t) => ({ trainee_id: t.id, month, amount_due: price.get(t.plan_id), paid: false }));
}

export function traineesWithoutPlan(trainees) {
  return trainees.filter((t) => isActiveBranch(t) && !t.plan_id);
}

const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);

/**
 * The monthly report. Timor's share is share_percent of what was actually collected
 * in the branch, not of what should have been collected.
 */
export function monthlyReport({ payments, privateLessons, trainees, settings }, month) {
  const names = new Map(trainees.map((t) => [t.id, t.full_name]));
  const rows = payments.filter((p) => p.month === month);
  const paidRows = rows.filter((p) => p.paid);
  const unpaidRows = rows.filter((p) => !p.paid && Number(p.amount_due) > 0);
  const lessons = privateLessons.filter((l) => l.date && monthOf(l.date) === month);
  const paidLessons = lessons.filter((l) => l.paid);
  const unpaidLessons = lessons.filter((l) => !l.paid && Number(l.price) > 0);

  const sharePercent = Number(settings?.share_percent ?? 40);
  const branchCollected = sum(paidRows, (p) => p.amount_due);
  const share = Math.round(branchCollected * sharePercent) / 100;
  const privatePaid = sum(paidLessons, (l) => l.price);

  const debtors = [
    ...unpaidRows.map((p) => ({ kind: 'branch', ref_id: p.id, trainee_id: p.trainee_id, name: names.get(p.trainee_id) || '', amount: Number(p.amount_due) })),
    ...unpaidLessons.map((l) => ({ kind: 'private', ref_id: l.id, trainee_id: l.trainee_id, name: names.get(l.trainee_id) || '', amount: Number(l.price), date: l.date })),
  ];

  return {
    month,
    branchDue: sum(rows, (p) => p.amount_due),
    branchCollected,
    sharePercent,
    share,
    paidCount: paidRows.length,
    unpaidCount: unpaidRows.length,
    privatePaid,
    privateUnpaid: sum(unpaidLessons, (l) => l.price),
    privateCount: lessons.length,
    total: share + privatePaid,
    debtors,
  };
}

const digits = (s) => String(s || '').replace(/\D/g, '');

/** WhatsApp link for an Israeli number, or null. */
export function waLink(phone) {
  let d = digits(phone);
  if (!d) return null;
  if (d.startsWith('0')) d = '972' + d.slice(1);
  return `https://wa.me/${d}`;
}

export function telLink(phone) {
  const d = String(phone || '').replace(/[^\d+]/g, '');
  return d ? `tel:${d}` : null;
}

/** Split a lesson price between n participants in whole shekels, keeping the exact total. */
export function splitPrice(total, n) {
  const t = Number(total) || 0;
  if (n <= 1) return [t];
  const base = Math.floor(t / n);
  let rest = Math.round(t - base * n);
  return Array.from({ length: n }, () => base + (rest-- > 0 ? 1 : 0));
}

export function ageFromBirthYear(year, today = todayISO()) {
  if (!year) return null;
  return Number(today.slice(0, 4)) - Number(year);
}

export function isMinor(trainee, today = todayISO()) {
  const age = ageFromBirthYear(trainee.birth_year, today);
  return age != null && age < 18;
}

export function matchesSearch(t, q) {
  const s = String(q || '').trim();
  if (!s) return true;
  const hay = `${t.full_name || ''} ${t.parent_name || ''}`;
  if (hay.includes(s)) return true;
  const d = digits(s);
  return d.length >= 3 && (digits(t.phone).includes(d) || digits(t.parent_phone).includes(d));
}

export function backupDue(settings, now = new Date()) {
  if (!settings?.last_backup_at) return true;
  return now - new Date(settings.last_backup_at) > 30 * 24 * 3600 * 1000;
}

/**
 * A long dash between numbers ("17:00–18:00") shows reversed in Hebrew text ("18:00–17:00").
 * A plain hyphen keeps the numbers in order, so ranges are saved with one.
 */
export function fixRanges(text) {
  return String(text || '').replace(/(\d)\s*[–—]\s*(\d)/g, '$1-$2');
}

export const METHODS = {
  bit: 'ביט',
  transfer: 'העברה',
  card: 'אשראי',
  cash: 'מזומן',
  standing_order: 'הוראת קבע',
};

export const LEVELS = {
  1: 'מתחיל',
  2: 'בסיסי',
  3: 'בינוני',
  4: 'מתקדם',
  5: 'תחרותי',
};
