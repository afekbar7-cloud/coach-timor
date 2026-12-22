// In-memory copy of all of Timor's data (a few thousand rows at most), loaded once after login.
// Screens read from S and change data only through the functions here, which save to the
// database first and then update S.

import { connect, TABLES } from './db.js';
import { missingPaymentRows } from './logic.js';

export const S = {
  settings: null, plans: [], groups: [], trainees: [], group_sessions: [],
  attendance: [], branch_payments: [], private_lessons: [], progress_notes: [],
};

export let db = null;

const DEFAULT_PLANS = [
  { name: 'פעמיים בשבוע', monthly_price: 350, sessions_per_week: 2 },
  { name: 'פעם בשבוע', monthly_price: 250, sessions_per_week: 1 },
  { name: 'חלקי (כ-3 בחודש)', monthly_price: 200, sessions_per_week: 0.75 },
];

export async function init() {
  db = await connect();
  return db;
}

export async function load() {
  const all = await Promise.all(TABLES.map((t) => db.all(t)));
  TABLES.forEach((t, i) => {
    if (t === 'settings') S.settings = all[i][0] || null;
    else S[t] = all[i];
  });
}

/** First login on a fresh database: create the settings row and the three default plans. */
export async function seedIfEmpty() {
  if (!S.settings) {
    try {
      [S.settings] = await db.insert('settings', [{ share_percent: 40, default_private_price: 170 }]);
    } catch {
      S.settings = (await db.all('settings'))[0] || null;
    }
  }
  if (!S.plans.length) S.plans = await db.insert('plans', DEFAULT_PLANS);
}

export async function reloadTable(table) {
  const rows = await db.all(table);
  if (table === 'settings') S.settings = rows[0] || null;
  else S[table] = rows;
}

export async function add(table, row) {
  const [saved] = await db.insert(table, [row]);
  S[table].push(saved);
  return saved;
}

export async function addMany(table, rows) {
  if (!rows.length) return [];
  const saved = await db.insert(table, rows);
  S[table].push(...saved);
  return saved;
}

export async function patch(table, id, changes) {
  const saved = await db.update(table, id, changes);
  if (table === 'settings') S.settings = saved;
  else S[table] = S[table].map((r) => (r.id === id ? saved : r));
  return saved;
}

export async function remove(table, id) {
  await db.remove(table, id);
  S[table] = S[table].filter((r) => r.id !== id);
}

// ---------- read helpers ----------
export const byId = (table, id) => S[table].find((r) => r.id === id) || null;
export const activeTrainees = () => S.trainees.filter((t) => t.status !== 'archived');
export const activeGroups = () => S.groups.filter((g) => g.active)
  .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '') || a.name.localeCompare(b.name, 'he'));
export const groupMembers = (groupId) => activeTrainees()
  .filter((t) => t.in_branch && t.group_id === groupId)
  .sort((a, b) => (a.level || 0) - (b.level || 0) || a.full_name.localeCompare(b.full_name, 'he'));
export const byName = (a, b) => a.full_name.localeCompare(b.full_name, 'he');

/** Create this month's payment rows for active branch trainees who don't have one yet. */
export async function ensureMonth(month) {
  const rows = missingPaymentRows(S.trainees, S.plans, S.branch_payments, month);
  if (!rows.length) return 0;
  await db.upsertIgnore('branch_payments', rows, 'trainee_id,month');
  await reloadTable('branch_payments');
  return rows.length;
}

/** Save who came to a group meeting. Creates the meeting if it's new, updates marks if it exists. */
export async function saveAttendance(groupId, date, memberIds, presentIds) {
  let session = S.group_sessions.find((s) => s.group_id === groupId && s.date === date);
  if (!session) {
    await db.upsertIgnore('group_sessions', [{ group_id: groupId, date }], 'group_id,date');
    await reloadTable('group_sessions');
    session = S.group_sessions.find((s) => s.group_id === groupId && s.date === date);
  }
  const existing = new Map(S.attendance.filter((a) => a.session_id === session.id).map((a) => [a.trainee_id, a]));
  const changes = [];
  const fresh = [];
  for (const tid of memberIds) {
    const present = presentIds.has(tid);
    const row = existing.get(tid);
    if (!row) fresh.push({ session_id: session.id, trainee_id: tid, present });
    else if (row.present !== present) changes.push(patch('attendance', row.id, { present }));
  }
  await Promise.all(changes);
  if (fresh.length) {
    await db.upsertIgnore('attendance', fresh, 'session_id,trainee_id');
    await reloadTable('attendance');
  }
  return session;
}
