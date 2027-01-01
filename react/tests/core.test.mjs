/* Unit tests for InvoiceChase core logic: aging, totals, reminder dates.
   Run: npm test  (node --test, no extra dependencies) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import C from '../src/core.js';

const TODAY = '2027-01-01';
const inv = (over) => Object.assign({ id: 'i1', number: 'INV-1', client: 'Acme', email: 'a@example.com',
  amountCents: 10000, issued: '2026-12-01', due: '2027-01-01', status: 'open', payments: [], promise: null }, over || {});

test('money is cents-exact', () => {
  assert.equal(C.parseMoneyToCents('19.99'), 1999);
  assert.equal(C.parseMoneyToCents('0.1') + C.parseMoneyToCents('0.2'), 30);
  assert.equal(C.parseMoneyToCents('10.005'), null);
  assert.equal(C.formatMoney(123456), '$1,234.56');
});

test('aging buckets at boundaries', () => {
  assert.equal(C.agingBucket(inv({ due: '2027-01-02' }), TODAY), 'current');
  assert.equal(C.agingBucket(inv({ due: '2027-01-01' }), TODAY), 'current');
  assert.equal(C.agingBucket(inv({ due: '2026-12-02' }), TODAY), '1-30'); // 30d
  assert.equal(C.agingBucket(inv({ due: '2026-12-01' }), TODAY), '31-60'); // 31d
  assert.equal(C.agingBucket(inv({ due: '2026-11-02' }), TODAY), '31-60'); // 60d
  assert.equal(C.agingBucket(inv({ due: '2026-11-01' }), TODAY), '60+'); // 61d
  assert.equal(C.agingBucket(inv({ payments: [{ amountCents: 10000 }] }), TODAY), null);
  assert.equal(C.agingBucket(inv({ status: 'void' }), TODAY), null);
});

test('dashboard totals exclude paid/void correctly', () => {
  const d = C.dashboard([
    inv({ id: 'a', amountCents: 10000, due: '2027-01-10' }),
    inv({ id: 'b', amountCents: 20000, due: '2026-12-20', payments: [{ amountCents: 5000 }] }),
    inv({ id: 'c', amountCents: 30000, due: '2026-10-01' }),
    inv({ id: 'd', amountCents: 40000, payments: [{ amountCents: 40000 }] }),
    inv({ id: 'e', amountCents: 99900, status: 'void' }),
  ], TODAY);
  assert.equal(d.outstandingCents, 55000);
  assert.equal(d.overdueCents, 45000);
  assert.equal(d.collectedCents, 45000);
  assert.deepEqual(d.aging, { current: 10000, '1-30': 15000, '31-60': 0, '60+': 30000 });
});

test('reminder dates: offsets from due date', () => {
  assert.deepEqual(C.DEFAULT_STEPS.map((s) => s.offsetDays), [-3, 0, 7, 21, 45]);
  assert.equal(C.addDays('2027-01-01', -3), '2026-12-29');
  assert.equal(C.addDays('2027-01-01', 45), '2027-02-15');
  // Due 8 days ago -> first three steps triggered, later steps not.
  const r = C.dueFollowUps([inv({ due: '2026-12-24' })], C.DEFAULT_STEPS, [], TODAY);
  assert.deepEqual(r.queue.map((q) => q.stepId),
    ['step-friendly-before', 'step-due-today', 'step-firm-7']);
});

test('promise-to-pay holds the queue; sent steps excluded', () => {
  const held = C.dueFollowUps([inv({ due: '2026-12-24', promise: { date: '2027-01-05', note: '' } })],
    C.DEFAULT_STEPS, [], TODAY);
  assert.equal(held.queue.length, 0);
  assert.equal(held.held.length, 3);
  const sent = C.dueFollowUps([inv({ due: '2026-12-24' })], C.DEFAULT_STEPS,
    [{ invoiceId: 'i1', stepId: 'step-due-today' }], TODAY);
  assert.deepEqual(sent.queue.map((q) => q.stepId), ['step-friendly-before', 'step-firm-7']);
});

test('validation and template rendering', () => {
  assert.deepEqual(C.validateInvoiceInput(
    { number: 'INV-9', client: 'X', email: '', amount: '10.00', issued: '2026-12-01', due: '2026-12-31' }, [], null).errors, []);
  assert.ok(C.validatePayment(inv(), '100.01', TODAY).error);
  assert.equal(C.renderTemplate('{{client}} owes {{amount_due}} ({{days_overdue}}d)',
    inv({ due: '2026-12-20', payments: [{ amountCents: 2500 }] }), TODAY), 'Acme owes $75.00 (12d)');
});

test('CSV round-trip preserves quoted fields', () => {
  const back = C.csvToInvoices(C.invoicesToCSV([inv({ client: 'Smith, "Co"', notes: 'a\nb' })]), []);
  assert.deepEqual(back.errors, []);
  assert.equal(back.invoices[0].client, 'Smith, "Co"');
});
