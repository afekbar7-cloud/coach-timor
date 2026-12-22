// Data layer. One small API, two engines:
//  - live: Supabase (real data, password login, protected by RLS)
//  - demo: fake data kept in this browser's localStorage
// Screens never talk to Supabase directly; they use store.js, which uses this file.

import { CONFIG } from './config.js';

const SUPABASE_ESM = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const DEMO_KEY = 'coach-timor-demo-v1';
export const PAGE_SIZE = 1000; // Supabase returns at most 1000 rows per request

export const TABLES = ['settings', 'plans', 'groups', 'trainees', 'group_sessions',
  'attendance', 'branch_payments', 'private_lessons', 'progress_notes'];

/** Load every row by asking page after page until a short page comes back. */
export async function fetchAll(fetchPage, pageSize = PAGE_SIZE) {
  let out = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    out = out.concat(data || []);
    if (!data || data.length < pageSize) return out;
  }
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  }));

// ---------- live engine (Supabase) ----------
function liveEngine(sb) {
  const check = ({ data, error }) => { if (error) throw error; return data; };
  return {
    mode: 'live',
    auth: {
      async session() { return check(await sb.auth.getSession()).session; },
      async signIn(email, password) { return check(await sb.auth.signInWithPassword({ email, password })); },
      async signOut() { await sb.auth.signOut(); },
      email: async () => (await sb.auth.getUser()).data.user?.email || '',
    },
    all: (table) => fetchAll((from, to) => sb.from(table).select('*').order('id').range(from, to)),
    async insert(table, rows) { return check(await sb.from(table).insert(rows).select()); },
    async update(table, id, patch) { return check(await sb.from(table).update(patch).eq('id', id).select().single()); },
    async remove(table, id) { check(await sb.from(table).delete().eq('id', id)); },
    async upsertIgnore(table, rows, onConflict) {
      if (!rows.length) return [];
      return check(await sb.from(table).upsert(rows, { onConflict, ignoreDuplicates: true }).select());
    },
  };
}

// ---------- demo engine (localStorage) ----------
function demoEngine(seed) {
  let db;
  const save = () => localStorage.setItem(DEMO_KEY, JSON.stringify(db));
  const load = () => {
    try { db = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { db = null; }
    if (!db) { db = seed(); save(); }
  };
  load();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const withDefaults = (row) => ({ id: uuid(), owner_id: 'demo', created_at: new Date().toISOString(), ...row });
  return {
    mode: 'demo',
    auth: {
      async session() { return { user: { email: 'demo' } }; },
      async signIn() { return {}; },
      async signOut() {},
      email: async () => 'מצב הדגמה',
    },
    async all(table) { return copy(db[table] || []); },
    async insert(table, rows) {
      const list = (Array.isArray(rows) ? rows : [rows]).map(withDefaults);
      db[table] = (db[table] || []).concat(list);
      save();
      return copy(list);
    },
    async update(table, id, patch) {
      const row = (db[table] || []).find((r) => r.id === id);
      if (!row) throw new Error('הרשומה לא נמצאה');
      Object.assign(row, patch);
      save();
      return copy(row);
    },
    async remove(table, id) {
      db[table] = (db[table] || []).filter((r) => r.id !== id);
      save();
    },
    async upsertIgnore(table, rows, onConflict) {
      const cols = onConflict.split(',');
      const key = (r) => cols.map((c) => r[c]).join('|');
      const have = new Set((db[table] || []).map(key));
      const fresh = rows.filter((r) => !have.has(key(r)) && have.add(key(r)));
      return this.insert(table, fresh);
    },
    reset() { localStorage.removeItem(DEMO_KEY); load(); },
  };
}

export function wantsDemo() {
  const forced = new URLSearchParams(location.search).has('demo');
  return forced || !CONFIG.SUPABASE_URL || !CONFIG.SUPABASE_ANON_KEY;
}

/** Create the engine for this visit. */
export async function connect() {
  if (wantsDemo()) {
    const { buildDemoData } = await import('./demo-data.js');
    return demoEngine(buildDemoData);
  }
  const { createClient } = await import(SUPABASE_ESM);
  const sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  return liveEngine(sb);
}
