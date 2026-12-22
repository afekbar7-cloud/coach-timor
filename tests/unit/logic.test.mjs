import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  todayISO, monthOf, addMonths, formatDate, formatMonth, ils,
  levelStats, isOutlier, missingPaymentRows, traineesWithoutPlan,
  monthlyReport, waLink, splitPrice, ageFromBirthYear, isMinor,
  matchesSearch, backupDue, fixRanges,
} from '../../js/logic.js';

test('todayISO uses Israel time, not UTC (23:30 UTC is already tomorrow in Israel)', () => {
  assert.equal(todayISO(new Date('2026-12-22T23:30:00Z')), '2026-12-23');
  assert.equal(todayISO(new Date('2026-12-22T10:00:00Z')), '2026-12-22');
});

test('monthOf and addMonths', () => {
  assert.equal(monthOf('2026-12-22'), '2026-12-01');
  assert.equal(addMonths('2026-12-01', 1), '2027-01-01');
  assert.equal(addMonths('2026-01-01', -1), '2025-12-01');
  assert.equal(addMonths('2026-03-01', -14), '2025-01-01');
});

test('formatDate is Israeli DD.MM.YYYY and formatMonth is Hebrew', () => {
  assert.equal(formatDate('2026-12-05'), '05.12.2026');
  assert.equal(formatDate(null), '');
  assert.equal(formatMonth('2026-12-01'), 'דצמבר 2026');
});

test('ils formats shekels with thousands separator', () => {
  assert.equal(ils(1234), '1,234 ₪');
  assert.equal(ils(0), '0 ₪');
  assert.equal(ils(87.5), '87.5 ₪');
});

test('levelStats and isOutlier (2+ away from the group median)', () => {
  assert.equal(levelStats([]), null);
  assert.deepEqual(levelStats([3, 1, 2, null]), { min: 1, max: 3, median: 2 });
  assert.deepEqual(levelStats([2, 3, 3, 5]), { min: 2, max: 5, median: 3 });
  const s = levelStats([2, 2, 3, 2, 5]);
  assert.equal(isOutlier(5, s), true);
  assert.equal(isOutlier(3, s), false);
  assert.equal(isOutlier(null, s), false);
  assert.equal(isOutlier(4, null), false);
});

const plans = [
  { id: 'p2', name: 'פעמיים בשבוע', monthly_price: 350 },
  { id: 'p1', name: 'פעם בשבוע', monthly_price: 250 },
];
const trainees = [
  { id: 'a', full_name: 'אורי', in_branch: true, plan_id: 'p2', status: 'active' },
  { id: 'b', full_name: 'בר', in_branch: true, plan_id: 'p1', status: 'active' },
  { id: 'c', full_name: 'גיל', in_branch: true, plan_id: null, status: 'active' },
  { id: 'd', full_name: 'דנה', in_branch: true, plan_id: 'p1', status: 'archived' },
  { id: 'e', full_name: 'הדס', in_branch: false, private_client: true, plan_id: null, status: 'active' },
];

test('missingPaymentRows: active branch trainees with a plan and no row yet, at plan price', () => {
  const existing = [{ trainee_id: 'a', month: '2026-12-01' }];
  const rows = missingPaymentRows(trainees, plans, existing, '2026-12-01');
  assert.deepEqual(rows, [{ trainee_id: 'b', month: '2026-12-01', amount_due: 250, paid: false }]);
});

test('missingPaymentRows is idempotent: running it again after inserting creates nothing', () => {
  const first = missingPaymentRows(trainees, plans, [], '2026-12-01');
  assert.equal(first.length, 2);
  assert.deepEqual(missingPaymentRows(trainees, plans, first, '2026-12-01'), []);
});

test('traineesWithoutPlan lists active branch trainees missing a plan', () => {
  assert.deepEqual(traineesWithoutPlan(trainees).map((t) => t.id), ['c']);
});

test('monthlyReport: share is 40% of what was actually collected, private counts only paid', () => {
  const data = {
    trainees,
    settings: { share_percent: 40 },
    payments: [
      { id: 1, trainee_id: 'a', month: '2026-12-01', amount_due: 350, paid: true },
      { id: 2, trainee_id: 'b', month: '2026-12-01', amount_due: 250, paid: false },
      { id: 3, trainee_id: 'b', month: '2026-11-01', amount_due: 250, paid: true },
    ],
    privateLessons: [
      { id: 10, trainee_id: 'e', date: '2026-12-03', price: 170, paid: true },
      { id: 11, trainee_id: 'e', date: '2026-12-10', price: 170, paid: false },
      { id: 12, trainee_id: 'e', date: '2026-11-28', price: 170, paid: true },
    ],
  };
  const r = monthlyReport(data, '2026-12-01');
  assert.equal(r.branchDue, 600);
  assert.equal(r.branchCollected, 350);
  assert.equal(r.share, 140);
  assert.equal(r.privatePaid, 170);
  assert.equal(r.privateUnpaid, 170);
  assert.equal(r.total, 310);
  assert.equal(r.paidCount, 1);
  assert.equal(r.unpaidCount, 1);
  assert.deepEqual(
    r.debtors.map((d) => [d.kind, d.trainee_id, d.amount]),
    [['branch', 'b', 250], ['private', 'e', 170]],
  );
});

test('monthlyReport ignores zero-amount unpaid rows as debts', () => {
  const r = monthlyReport({
    trainees, settings: { share_percent: 40 }, privateLessons: [],
    payments: [{ id: 1, trainee_id: 'a', month: '2026-12-01', amount_due: 0, paid: false }],
  }, '2026-12-01');
  assert.equal(r.debtors.length, 0);
  assert.equal(r.unpaidCount, 0);
});

test('waLink converts Israeli numbers to international format', () => {
  assert.equal(waLink('054-0000000'), 'https://wa.me/972540000000');
  assert.equal(waLink('+972 54 000 0000'), 'https://wa.me/972540000000');
  assert.equal(waLink(''), null);
  assert.equal(waLink(null), null);
});

test('splitPrice divides a lesson price between participants and keeps the total', () => {
  assert.deepEqual(splitPrice(170, 1), [170]);
  assert.deepEqual(splitPrice(170, 2), [85, 85]);
  assert.deepEqual(splitPrice(175, 2), [88, 87]);
  assert.equal(splitPrice(200, 3).reduce((a, b) => a + b, 0), 200);
});

test('ageFromBirthYear and isMinor', () => {
  assert.equal(ageFromBirthYear(2014, '2026-12-22'), 12);
  assert.equal(ageFromBirthYear(null, '2026-12-22'), null);
  assert.equal(isMinor({ birth_year: 2010 }, '2026-12-22'), true);
  assert.equal(isMinor({ birth_year: 1990 }, '2026-12-22'), false);
  assert.equal(isMinor({ birth_year: null }, '2026-12-22'), false);
});

test('matchesSearch finds by part of name or phone digits', () => {
  const t = { full_name: 'נועה כהן', phone: '050-1234567', parent_name: 'דני כהן', parent_phone: '052-7654321' };
  assert.equal(matchesSearch(t, 'נועה'), true);
  assert.equal(matchesSearch(t, 'כהן'), true);
  assert.equal(matchesSearch(t, '1234'), true);
  assert.equal(matchesSearch(t, '7654'), true);
  assert.equal(matchesSearch(t, 'יוסי'), false);
  assert.equal(matchesSearch(t, ''), true);
});

test('fixRanges turns long dashes between numbers into hyphens so Hebrew text keeps them in order', () => {
  assert.equal(fixRanges('ראשון 16:00–17:00'), 'ראשון 16:00-17:00');
  assert.equal(fixRanges('גילאי 11 — 13'), 'גילאי 11-13');
  assert.equal(fixRanges('מבוגרים – ערב'), 'מבוגרים – ערב');
  assert.equal(fixRanges(null), '');
});

test('backupDue after 30 days or when never backed up', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  assert.equal(backupDue({ last_backup_at: null }, now), true);
  assert.equal(backupDue({ last_backup_at: '2026-12-01T12:00:00Z' }, now), false);
  assert.equal(backupDue({ last_backup_at: '2026-11-20T12:00:00Z' }, now), true);
});
