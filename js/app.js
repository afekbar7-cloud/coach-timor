// App entry: connect, login, load data, then route by the URL hash (#/payments, #/trainee/<id> ...).

import { h, icon, errorText, busy, ballMark } from './ui.js';
import { setRouter } from './nav.js';
import * as store from './store.js';
import { todayISO, monthOf } from './logic.js';
import * as home from './screens/home.js';
import * as attendance from './screens/attendance.js';
import * as privateLessons from './screens/private.js';
import * as payments from './screens/payments.js';
import * as trainees from './screens/trainees.js';
import * as trainee from './screens/trainee.js';
import * as traineeEdit from './screens/trainee-edit.js';
import * as groups from './screens/groups.js';
import * as report from './screens/report.js';
import * as settings from './screens/settings.js';

window.__appLoaded = true; // all code files arrived (see the fallback timer in index.html)

const SCREENS = {
  home, attendance, private: privateLessons, payments, trainees, trainee,
  'trainee-edit': traineeEdit, groups, report, settings,
};

const TABS = [
  ['home', 'בית', 'home'],
  ['attendance', 'נוכחות', 'attendance'],
  ['private', 'שיעור פרטי', 'racket'],
  ['payments', 'תשלומים', 'wallet'],
  ['trainees', 'מתאמנים', 'users'],
];
// Which tab lights up for screens that aren't tabs themselves.
const TAB_OF = { trainee: 'trainees', 'trainee-edit': 'trainees', groups: 'home', report: 'home', settings: 'home' };

const $ = (id) => document.getElementById(id);
let firstRender = true;
let loadedAt = 0;

function parseHash() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { name: SCREENS[name] ? name : 'home', params: params.map(decodeURIComponent) };
}

function drawTabs(active) {
  const nav = $('tabs');
  nav.hidden = false;
  nav.replaceChildren(h('ul', {}, TABS.map(([key, label, ic]) => h('li', {},
    h('a', { class: 'tab', href: `#/${key}`, 'aria-current': key === active ? 'page' : null }, icon(ic, 24), label)))));
}

function drawHeader(view) {
  const inner = $('top-inner');
  if (view.hero) { inner.replaceChildren(view.hero); return; }
  inner.replaceChildren(h('div', { class: 'top-row' },
    view.back && h('a', { class: 'icon-btn', href: view.back, 'aria-label': 'חזרה' }, icon('back')),
    h('h1', { tabindex: '-1' }, view.title),
    view.action || null),
  store.db.mode === 'demo' && h('span', { class: 'demo-flag' }, 'מצב הדגמה: נתונים לדוגמה בלבד'));
}

/** Draw the screen for the current hash. keepScroll: re-render in place after a change. */
async function route({ keepScroll = false } = {}) {
  const { name, params } = parseHash();
  const y = window.scrollY;
  const focusKey = keepScroll ? document.activeElement?.dataset?.key : null;
  let view;
  try {
    view = await SCREENS[name].render(params);
  } catch (e) {
    console.error(e);
    view = { title: 'משהו השתבש', body: h('div', { class: 'empty' }, h('p', {}, errorText(e)), h('a', { class: 'btn', href: '#/home' }, 'חזרה לבית')) };
  }
  document.body.classList.toggle('has-sticky', !!view.sticky);
  drawHeader(view);
  $('main').replaceChildren(view.body, view.sticky || '');
  drawTabs(TAB_OF[name] || name);
  document.title = view.title ? `${view.title} | Coach Timor` : 'Coach Timor';
  if (keepScroll) {
    window.scrollTo(0, y);
    if (focusKey) document.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
  } else {
    window.scrollTo(0, 0);
    if (!firstRender) (document.querySelector('.top h1') || $('main')).focus({ preventScroll: true });
  }
  firstRender = false;
}

setRouter(route);
const rerender = () => route({ keepScroll: true });

// ---------- login ----------
function showLogin(message) {
  document.body.classList.add('login-page');
  $('tabs').hidden = true;
  const err = h('p', { class: 'form-err', role: 'alert' }, message || '');
  const email = h('input', { type: 'email', id: 'email', autocomplete: 'username', required: true, inputmode: 'email', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', dir: 'ltr' });
  const pass = h('input', { type: 'password', id: 'password', autocomplete: 'current-password', required: true, dir: 'ltr' });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'כניסה');
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = '';
      await busy(btn, async () => {
        try {
          await store.db.auth.signIn(email.value.trim(), pass.value);
        } catch (ex) {
          err.textContent = /invalid/i.test(ex.message) ? 'המייל או הסיסמה לא נכונים. נסה שוב.' : errorText(ex);
          return;
        }
        document.body.classList.remove('login-page');
        await boot();
      });
    },
  },
  h('div', { class: 'field' }, h('label', { for: 'email' }, 'מייל'), email),
  h('div', { class: 'field' }, h('label', { for: 'password' }, 'סיסמה'), pass),
  err, btn);
  $('top-inner').replaceChildren(h('div', { class: 'login' },
    h('div', { class: 'brand' }, ballMark(56), h('div', {}, h('h1', {}, 'Coach Timor'), h('p', {}, 'ניהול המתאמנים, הקבוצות והתשלומים'))),
    form));
  $('main').replaceChildren();
}

// ---------- start ----------
async function boot() {
  $('main').replaceChildren(h('p', { class: 'loading', role: 'status' }, 'טוען את הנתונים…'));
  await store.load();
  await store.seedIfEmpty();
  await store.ensureMonth(monthOf(todayISO()));
  loadedAt = Date.now();
  await route();
}

async function start() {
  try {
    await store.init();
    const session = await store.db.auth.session();
    if (!session) return showLogin();
    await boot();
  } catch (e) {
    console.error(e);
    $('top-inner').replaceChildren(h('div', { class: 'top-row' }, h('h1', {}, 'Coach Timor')));
    $('main').replaceChildren(h('div', { class: 'empty' },
      h('p', {}, errorText(e)),
      h('button', { class: 'btn primary', type: 'button', onclick: () => location.reload() }, 'לנסות שוב')));
  }
}

window.addEventListener('hashchange', () => { if (store.db && loadedAt) route(); });

// Coming back to the app after a while (e.g. edited on the computer): fetch fresh data.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !loadedAt || Date.now() - loadedAt < 5 * 60 * 1000) return;
  if (document.querySelector('dialog[open]')) return;
  try {
    await store.load();
    loadedAt = Date.now();
    await rerender();
  } catch { /* offline: keep showing what we have */ }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
