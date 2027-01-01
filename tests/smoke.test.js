/* InvoiceChase smoke/logic tests — no dependencies. Run: node tests/smoke.test.js
   Extracts the pure core-logic script from ../index.html so tests exercise the shipped code. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const match = html.match(/<script id="core-logic">([\s\S]*?)<\/script>/);
if (!match) { console.error('FAIL: core-logic script not found in index.html'); process.exit(1); }
const sandbox = { module: { exports: {} }, console };
sandbox.globalThis = sandbox;
vm.runInNewContext(match[1], sandbox);
const C = sandbox.module.exports;

let passed = 0, failed = 0;
function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { passed++; } else { failed++; console.error(`FAIL ${name}: expected ${e}, got ${a}`); }
}
function ok(cond, name) { eq(Boolean(cond), true, name); }

const TODAY = '2026-12-29';
const inv = (over) => Object.assign({ id: 'i1', number: 'INV-1', client: 'Acme', email: 'a@example.com',
  amountCents: 10000, issued: '2026-12-01', due: '2026-12-29', status: 'open', payments: [], promise: null }, over || {});

/* Money: cents-safe parsing/formatting */
eq(C.parseMoneyToCents('1250.00'), 125000, 'parse 1250.00');
eq(C.parseMoneyToCents('$1,234.5'), 123450, 'parse $1,234.5');
eq(C.parseMoneyToCents('0.07'), 7, 'parse 0.07');
eq(C.parseMoneyToCents('19.99'), 1999, 'parse 19.99 (no float error)');
eq(C.parseMoneyToCents('10.005'), null, 'reject 3 decimals');
eq(C.parseMoneyToCents('abc'), null, 'reject non-numeric');
eq(C.parseMoneyToCents(''), null, 'reject empty');
eq(C.formatMoney(123456), '$1,234.56', 'format grouped');
eq(C.formatMoney(7), '$0.07', 'format cents');
eq(C.formatMoney(-500), '-$5.00', 'format negative');
eq(C.parseMoneyToCents('0.1') + C.parseMoneyToCents('0.2'), 30, '0.10+0.20 = 30 cents exactly');

/* Dates */
eq(C.addDays('2026-12-29', 3), '2027-01-01', 'addDays across year');
eq(C.addDays('2026-12-29', -3), '2026-12-26', 'addDays negative');
eq(C.daysBetween('2026-12-29', '2027-01-05'), 7, 'daysBetween');
eq(C.parseDate('2026-02-30'), null, 'reject impossible date');
eq(C.parseDate('29-12-2026'), null, 'reject wrong format');

/* Balance / status / aging boundaries */
eq(C.balanceCents(inv({ payments: [{ amountCents: 2500 }] })), 7500, 'partial balance');
eq(C.derivedStatus(inv(), TODAY), 'open', 'due today = open');
eq(C.derivedStatus(inv({ due: '2026-12-28' }), TODAY), 'overdue', 'due yesterday = overdue');
eq(C.derivedStatus(inv({ payments: [{ amountCents: 10000 }] }), TODAY), 'paid', 'paid in full');
eq(C.derivedStatus(inv({ payments: [{ amountCents: 1 }], due: '2026-01-01' }), TODAY), 'partial', 'partial beats overdue label');
eq(C.derivedStatus(inv({ status: 'void' }), TODAY), 'void', 'void');
eq(C.agingBucket(inv({ due: '2026-12-30' }), TODAY), 'current', 'bucket current');
eq(C.agingBucket(inv({ due: '2026-12-29' }), TODAY), 'current', 'bucket due today current');
eq(C.agingBucket(inv({ due: '2026-12-28' }), TODAY), '1-30', 'bucket 1 day');
eq(C.agingBucket(inv({ due: '2026-11-29' }), TODAY), '1-30', 'bucket 30 days');
eq(C.agingBucket(inv({ due: '2026-11-28' }), TODAY), '31-60', 'bucket 31 days');
eq(C.agingBucket(inv({ due: '2026-10-30' }), TODAY), '31-60', 'bucket 60 days');
eq(C.agingBucket(inv({ due: '2026-10-29' }), TODAY), '60+', 'bucket 61 days');
eq(C.agingBucket(inv({ payments: [{ amountCents: 10000 }] }), TODAY), null, 'paid has no bucket');
eq(C.agingBucket(inv({ status: 'void' }), TODAY), null, 'void has no bucket');

/* Dashboard math */
const dash = C.dashboard([
  inv({ id: 'a', amountCents: 10000, due: '2027-01-10' }),                                   // current 100
  inv({ id: 'b', amountCents: 20000, due: '2026-12-20', payments: [{ amountCents: 5000 }] }), // 1-30, bal 150
  inv({ id: 'c', amountCents: 30000, due: '2026-10-01' }),                                   // 60+, 300
  inv({ id: 'd', amountCents: 40000, due: '2026-12-01', payments: [{ amountCents: 40000 }] }),// paid
  inv({ id: 'e', amountCents: 99900, status: 'void' })                                        // ignored
], TODAY);
eq(dash.outstandingCents, 55000, 'dashboard outstanding');
eq(dash.overdueCents, 45000, 'dashboard overdue');
eq(dash.overdueCount, 2, 'dashboard overdue count');
eq(dash.collectedCents, 45000, 'dashboard collected (50 + 400, void excluded)');
eq(dash.aging, { current: 10000, '1-30': 15000, '31-60': 0, '60+': 30000 }, 'dashboard aging totals');
eq(dash.openCount, 3, 'dashboard open count');

/* Sequence scheduling */
const steps = C.DEFAULT_STEPS;
eq(steps.map(s => s.offsetDays), [-3, 0, 7, 21, 45], 'default sequence offsets friendly->final');
// Due 8 days ago: -3, 0, +7 triggers have arrived; +21/+45 have not.
let r = C.dueFollowUps([inv({ due: '2026-12-21' })], steps, [], TODAY);
eq(r.queue.map(q => q.stepId), ['step-friendly-before', 'step-due-today', 'step-firm-7'], 'queue includes arrived triggers only');
eq(r.held.length, 0, 'nothing held without promise');
// Already-sent step is excluded.
r = C.dueFollowUps([inv({ due: '2026-12-21' })], steps, [{ invoiceId: 'i1', stepId: 'step-due-today' }], TODAY);
eq(r.queue.map(q => q.stepId), ['step-friendly-before', 'step-firm-7'], 'sent step excluded from queue');
// Future promise holds everything; past promise does not.
r = C.dueFollowUps([inv({ due: '2026-12-21', promise: { date: '2027-01-03', note: '' } })], steps, [], TODAY);
eq([r.queue.length, r.held.length, r.held[0].heldUntil], [0, 3, '2027-01-03'], 'future promise holds queue');
r = C.dueFollowUps([inv({ due: '2026-12-21', promise: { date: '2026-12-28', note: '' } })], steps, [], TODAY);
eq([r.queue.length, r.held.length], [3, 0], 'past promise does not hold');
// Paid and void invoices never queue.
r = C.dueFollowUps([inv({ due: '2026-01-01', payments: [{ amountCents: 10000 }] }),
                    inv({ id: 'i2', due: '2026-01-01', status: 'void' })], steps, [], TODAY);
eq(r.queue.length, 0, 'paid/void never queue');
// Not-yet-triggered invoice queues nothing.
r = C.dueFollowUps([inv({ due: '2027-02-01' })], steps, [], TODAY);
eq(r.queue.length, 0, 'future invoice queues nothing');
// Custom offset rule works (editable schedule).
r = C.dueFollowUps([inv({ due: '2026-12-29' })],
  [{ id: 's1', name: 'Custom', tone: 'firm', offsetDays: -1, subject: 'x', body: 'y' }], [], TODAY);
eq(r.queue.length, 1, 'custom -1d offset triggers');

/* Template rendering */
eq(C.renderTemplate('Hi {{client}}, {{amount_due}} for {{invoice_number}} due {{due_date}} ({{days_overdue}}d)',
  inv({ due: '2026-12-20', payments: [{ amountCents: 2500 }] }), TODAY),
  'Hi Acme, $75.00 for INV-1 due 2026-12-20 (9d)', 'template placeholders incl. balance');
ok(C.renderTemplate('{{unknown}}', inv(), TODAY) === '{{unknown}}', 'unknown placeholder left as-is');

/* Validation */
eq(C.validateInvoiceInput({ number: 'INV-9', client: 'X', email: '', amount: '10.00', issued: '2026-12-01', due: '2026-12-31' }, [], null).errors, [], 'valid invoice passes');
ok(C.validateInvoiceInput({ number: '', client: '', amount: '-5', issued: '2026-12-31', due: '2026-12-01' }, [], null).errors.length >= 4, 'invalid invoice collects errors');
ok(C.validateInvoiceInput({ number: 'INV-1', client: 'X', amount: '10', issued: '2026-12-01', due: '2026-12-31' }, [inv()], null).errors.some(e => /already exists/.test(e)), 'duplicate number rejected');
eq(C.validateInvoiceInput({ number: 'INV-1', client: 'X', amount: '10', issued: '2026-12-01', due: '2026-12-31' }, [inv()], 'i1').errors, [], 'editing same invoice allowed');
eq(C.validatePayment(inv(), '100.00', TODAY).amountCents, 10000, 'full payment valid');
ok(/exceeds/.test(C.validatePayment(inv(), '100.01', TODAY).error), 'overpayment rejected');
ok(C.validatePayment(inv(), '0', TODAY).error, 'zero payment rejected');

/* CSV round-trip incl. quoting */
const csv = C.invoicesToCSV([inv({ client: 'Smith, Jones & "Co"', notes: 'line1\nline2' })]);
const back = C.csvToInvoices(csv, []);
eq(back.errors, [], 'csv round-trip no errors');
eq([back.invoices[0].client, back.invoices[0].amountCents, back.invoices[0].notes],
   ['Smith, Jones & "Co"', 10000, 'line1\nline2'], 'csv round-trip preserves quoted fields');
const mixed = C.csvToInvoices('number,client,email,amount,issued,due,status,notes\nINV-2,Beta,,50.25,2026-12-01,2026-12-31,open,\nINV-3,,,-1,2026-12-01,2026-12-31,open,bad row\n', []);
eq([mixed.invoices.length, mixed.errors.length], [1, 1], 'csv import adds good rows, reports bad');
ok(/Row 3/.test(mixed.errors[0]), 'csv error names the row');
eq(C.csvToInvoices('foo,bar\n1,2\n', []).invoices.length, 0, 'csv bad header rejected');

/* .eml draft */
const eml = C.emlDraft('a@example.com', 'Subject\r\nInjected: x', 'Line1\nLine2');
ok(eml.includes('To: a@example.com') && !eml.includes('\r\nInjected:'), 'eml draft sanitizes subject header');
ok(/not sent by InvoiceChase/.test(eml), 'eml draft labeled not sent');

/* Honest-label guards in shipped HTML */
ok(/SIMULATED/.test(html) && /no payments are processed/i.test(html), 'HTML labels simulated sending / no payments');
ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'no network calls or external URLs in app');

console.log(`\n${passed} passed, ${failed} failed (${passed + failed} total)`);
process.exit(failed ? 1 : 0);
