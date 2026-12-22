import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Every test gets a fresh browser profile, so the demo data starts from the same seed.
// Any JavaScript error, and any failed request for the app's own files, fails the test.
// Network hiccups of outside services (Google Fonts) are not app bugs and are ignored.
const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/interactive-widget|Failed to load resource/.test(m.text())) errors.push(m.text());
    });
    page.on('requestfailed', (r) => { if (r.url().startsWith(baseURL)) errors.push(`failed: ${r.url()}`); });
    page.on('response', (r) => { if (r.url().startsWith(baseURL) && r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
    await use(page);
    expect(errors, 'errors in the browser').toEqual([]);
  },
});

const money = (s) => Number(String(s).replace(/[^\d.]/g, ''));

async function open(page, hash = 'home') {
  await page.goto(`/?demo=1#/${hash}`, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main .loading')).toHaveCount(0);
}

async function nav(page, hash) {
  await page.evaluate((h) => { location.hash = '#/' + h; }, hash);
  await expect(page.locator('main .loading')).toHaveCount(0);
}

const tabs = (page) => page.getByRole('navigation', { name: 'ניווט ראשי' });

test('home shows the income and the same number of unpaid trainees as the payments screen', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { name: 'שלום טימור' })).toBeVisible();
  expect(money(await page.getByTestId('home-income').textContent())).toBeGreaterThan(0);
  const unpaid = Number(await page.getByTestId('home-unpaid').locator('b').textContent());
  expect(unpaid).toBeGreaterThan(0);
  await tabs(page).getByRole('link', { name: 'תשלומים' }).click();
  await expect(page.getByTestId('pay-unpaid-count')).toHaveText(String(unpaid));
});

test('marking a payment as paid updates the counts, and the filter shows only who has not paid', async ({ page }) => {
  await open(page, 'payments');
  const before = Number(await page.getByTestId('pay-unpaid-count').textContent());
  const collectedBefore = money(await page.getByTestId('pay-collected').textContent());
  const firstUnpaid = page.locator('button.pay[aria-pressed="false"]').first();
  const label = await firstUnpaid.getAttribute('aria-label');
  const name = label.split(':')[0];
  await firstUnpaid.click();
  await expect(page.getByTestId('pay-unpaid-count')).toHaveText(String(before - 1));
  expect(money(await page.getByTestId('pay-collected').textContent())).toBeGreaterThan(collectedBefore);
  await expect(page.getByRole('button', { name: `${name}: שולם` })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: /רק מי שלא שילם/ }).click();
  await expect(page.locator('button.pay[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('button.pay[aria-pressed="false"]')).toHaveCount(before - 1);

  await nav(page, 'home');
  await expect(page.getByTestId('home-unpaid').locator('b')).toHaveText(String(before - 1));
});

test('attendance is saved and shows again when the same meeting is opened', async ({ page }) => {
  await open(page, 'attendance');
  const chip = page.getByRole('group', { name: 'קבוצה' }).getByRole('button').nth(1);
  const groupName = await chip.textContent();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  const rows = page.locator('ul.att button');
  const total = await rows.count();
  await rows.nth(0).click();
  await rows.nth(1).click();
  await expect(page.locator('.stickybar p')).toHaveText(`הגיעו 2 מתוך ${total}`);
  await page.locator('.stickybar').getByRole('button', { name: 'שמירה' }).click();
  await expect(page.locator('#toast')).toContainText('הנוכחות נשמרה');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('main .loading')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'קבוצה' }).getByRole('button', { name: groupName })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('ul.att button[aria-pressed="true"]')).toHaveCount(2);
  await expect(page.getByText('הנוכחות של המפגש הזה כבר נשמרה')).toBeVisible();
});

test('a new branch trainee gets a card, a payment row at the plan price, notes, and can be archived', async ({ page }) => {
  await open(page, 'trainees');
  await page.getByRole('link', { name: 'חדש' }).click();
  await page.getByLabel('שם מלא').fill('מתאמנת בדיקה');
  await page.getByLabel('טלפון', { exact: true }).fill('050-0009999');
  await page.getByLabel('שנת לידה').fill('2013');
  await page.getByRole('radio', { name: '3 בינוני' }).check();
  await page.getByLabel('קבוצה').selectOption({ index: 1 });
  await page.getByLabel('מסלול חודשי').selectOption({ label: 'פעם בשבוע, 250 ₪ לחודש' });
  await page.getByLabel('שם ההורה').fill('הורה בדיקה');
  await page.getByRole('switch', { name: /הצהרת בריאות התקבלה/ }).check();
  await page.getByRole('button', { name: 'הוספת המתאמן' }).click();

  await expect(page.getByRole('heading', { level: 2, name: 'מתאמנת בדיקה' })).toBeVisible();
  await expect(page.getByText('רמה 3, בינוני')).toBeVisible();
  await expect(page.getByText(/התקבלה ב-/)).toBeVisible();
  await expect(page.getByText('הורה בדיקה')).toBeVisible();

  await page.getByRole('textbox', { name: 'הערה חדשה' }).fill('הגשה ראשונה יציבה');
  await page.getByRole('button', { name: 'הוספת הערה' }).click();
  await expect(page.locator('.note p', { hasText: 'הגשה ראשונה יציבה' })).toBeVisible();

  await tabs(page).getByRole('link', { name: 'תשלומים' }).click();
  const row = page.locator('li.item', { hasText: 'מתאמנת בדיקה' });
  await expect(row).toContainText('250 ₪');
  await expect(row.getByRole('button', { name: 'מתאמנת בדיקה: לא שולם' })).toBeVisible();

  await tabs(page).getByRole('link', { name: 'מתאמנים' }).click();
  await page.getByRole('link', { name: /מתאמנת בדיקה/ }).click();
  await page.getByRole('button', { name: 'העברה לארכיון' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'העברה לארכיון' }).click();
  await expect(page.getByText('המתאמן בארכיון')).toBeVisible();
  await tabs(page).getByRole('link', { name: 'מתאמנים' }).click();
  await expect(page.getByRole('link', { name: /מתאמנת בדיקה/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'ארכיון' }).click();
  await expect(page.getByRole('link', { name: /מתאמנת בדיקה/ })).toBeVisible();
});

test('the trainee form requires a name and keeps typed text as plain text (no HTML injection)', async ({ page }) => {
  await open(page, 'trainee-edit/new');
  await page.getByRole('button', { name: 'הוספת המתאמן' }).click();
  await expect(page.getByRole('alert')).toHaveText('צריך למלא שם מלא.');
  const evil = '<img src=x onerror="window.__pwned=1">';
  await page.getByLabel('שם מלא').fill(evil);
  await page.getByRole('button', { name: 'הוספת המתאמן' }).click();
  await expect(page.getByRole('heading', { level: 2, name: evil })).toBeVisible();
  await nav(page, 'trainees');
  await expect(page.locator('main img')).toHaveCount(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
});

test('groups: a trainee far from the group level is flagged, and moving a trainee updates both groups', async ({ page }) => {
  await open(page, 'groups');
  await expect(page.locator('.tag.flag', { hasText: 'רחוק ברמה מהקבוצה' }).first()).toBeVisible();
  const groups = page.locator('section.group');
  const fromCount = await groups.nth(0).locator('li.item').count();
  const toName = await groups.nth(1).locator('h3').textContent();
  const toCount = await groups.nth(1).locator('li.item').count();
  await groups.nth(0).locator('li.item').first().getByRole('button', { name: /העברת/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(toName) }).click();
  await expect(page.locator('#toast')).toContainText(`עבר ל${toName}`);
  await expect(groups.nth(0).locator('li.item')).toHaveCount(fromCount - 1);
  await expect(groups.nth(1).locator('li.item')).toHaveCount(toCount + 1);
});

test('groups: a new group with a time range keeps the hours in order', async ({ page }) => {
  await open(page, 'groups');
  await page.getByRole('button', { name: 'קבוצה', exact: true }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('שם הקבוצה').fill('בוקר מבוגרים');
  await dlg.getByLabel('ימים ושעות').fill('שישי 08:00–09:30');
  await dlg.getByRole('button', { name: 'הוספת הקבוצה' }).click();
  await expect(page.locator('section.group', { hasText: 'בוקר מבוגרים' })).toContainText('שישי 08:00-09:30');
});

test('a paid private lesson shows in the month list and in the monthly report', async ({ page }) => {
  await open(page, 'report');
  const before = money(await page.getByTestId('report-private').textContent());
  await tabs(page).getByRole('link', { name: 'שיעור פרטי' }).click();
  await page.getByLabel('מתאמן', { exact: true }).selectOption({ label: 'דנה גולן' });
  await page.getByLabel('מחיר השיעור (₪)').fill('200');
  await page.getByRole('radio', { name: 'מזומן' }).check();
  await page.getByRole('button', { name: 'שמירת השיעור' }).click();
  await expect(page.locator('#toast')).toContainText('השיעור נשמר');
  await expect(page.locator('li.item', { hasText: 'דנה גולן' }).filter({ hasText: 'מזומן' }).first()).toContainText('200 ₪');
  await nav(page, 'report');
  await expect(page.getByTestId('report-private')).toHaveText(`${(before + 200).toLocaleString('en-US')} ₪`);
});

test('a pair lesson splits the price between the two trainees', async ({ page }) => {
  await open(page, 'private');
  await page.getByLabel('מתאמן', { exact: true }).selectOption({ label: 'יואב שמעוני' });
  await page.getByRole('button', { name: '+ משתתף נוסף (שיעור זוגי)' }).click();
  await page.getByLabel('משתתף נוסף').selectOption({ label: 'עמית הררי' });
  await page.getByLabel('מחיר השיעור (₪)').fill('170');
  await expect(page.getByText('כל משתתף משלם 85 ₪ / 85 ₪')).toBeVisible();
  await page.getByRole('switch', { name: 'שולם' }).uncheck();
  await page.getByRole('button', { name: 'שמירת השיעור' }).click();
  await expect(page.locator('#toast')).toContainText('השיעור הזוגי נשמר');
  const unpaid = page.locator('section', { has: page.getByRole('heading', { name: 'עוד לא שולמו' }) });
  await expect(unpaid.locator('li.item', { hasText: 'יואב שמעוני' }).filter({ hasText: '85 ₪' })).toHaveCount(1);
  await expect(unpaid.locator('li.item', { hasText: 'עמית הררי' }).filter({ hasText: '85 ₪' })).toHaveCount(1);
});

test('report: the share is the partnership percent of what was actually collected, and follows the settings', async ({ page }) => {
  await open(page, 'report');
  const collected = money(await page.getByTestId('report-collected').textContent());
  expect(money(await page.getByTestId('report-share').textContent())).toBeCloseTo(collected * 0.4, 2);
  await nav(page, 'settings');
  await page.getByLabel('אחוז השותפות בסניף').fill('50');
  await page.getByRole('button', { name: 'שמירה' }).click();
  await expect(page.locator('#toast')).toContainText('ההגדרות נשמרו');
  await nav(page, 'report');
  expect(money(await page.getByTestId('report-share').textContent())).toBeCloseTo(collected * 0.5, 2);
  const total = money(await page.getByTestId('report-total').textContent());
  const priv = money(await page.getByTestId('report-private').textContent());
  expect(total).toBeCloseTo(collected * 0.5 + priv, 2);
});

test('backup downloads an Excel file and clears the reminder on the home screen', async ({ page }) => {
  await open(page, 'home');
  await expect(page.getByText('עוד לא הורדת גיבוי של הנתונים.')).toBeVisible();
  await nav(page, 'settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'הורדת גיבוי לאקסל' }).click();
  expect((await download).suggestedFilename()).toMatch(/^coach-timor-backup-\d{4}-\d{2}-\d{2}\.xlsx$/);
  await expect(page.getByText(/הגיבוי האחרון:/)).toBeVisible();
  await nav(page, 'home');
  await expect(page.getByText('עוד לא הורדת גיבוי של הנתונים.')).toHaveCount(0);
});

test('payments: a past month does not create debts by itself', async ({ page }) => {
  await open(page, 'payments');
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await page.getByRole('button', { name: 'החודש הקודם' }).click();
  await expect(page.getByText('אין שורות תשלום בחודש הזה.')).toBeVisible();
  await expect(page.getByText(/אין עדיין שורת תשלום/)).toBeVisible();
  await page.getByRole('button', { name: 'הוספה' }).click();
  await expect(page.locator('#toast')).toContainText('נוספו');
  await expect(page.locator('button.pay').first()).toBeVisible();
});

test('live mode: without a session the login screen shows, and a wrong password gets a clear message', async ({ page }) => {
  // Pretend Supabase is configured, and answer the login request ourselves (no real server involved).
  await page.route('**/js/config.js', (r) => r.fulfill({
    contentType: 'text/javascript',
    body: "export const CONFIG = { SUPABASE_URL: 'https://fake-project.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_fake' };",
  }));
  let loginBody = null;
  await page.route('https://fake-project.supabase.co/auth/v1/token**', (r) => {
    loginBody = r.request().postDataJSON();
    r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Coach Timor' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'ניווט ראשי' })).toBeHidden();
  await page.getByLabel('מייל').fill('test@example.com');
  await page.getByLabel('סיסמה').fill('wrong-password');
  await page.getByRole('button', { name: 'כניסה' }).click();
  await expect(page.getByRole('alert')).toHaveText('המייל או הסיסמה לא נכונים. נסה שוב.');
  expect(loginBody).toMatchObject({ email: 'test@example.com', password: 'wrong-password' });
});

const SCREENS = ['home', 'attendance', 'private', 'payments', 'trainees', 'groups', 'report', 'settings', 'trainee-edit/new'];

test('every screen: no serious accessibility problems and no sideways scrolling', async ({ page }) => {
  await open(page);
  for (const s of SCREENS) {
    await nav(page, s);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `sideways scroll on ${s}`).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = violations.filter((v) => ['serious', 'critical'].includes(v.impact))
      .map((v) => `${s}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`);
    expect(serious, `accessibility on ${s}`).toEqual([]);
  }
});
