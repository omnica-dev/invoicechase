
/* InvoiceChase core logic — pure functions, no DOM. Extracted and unit-tested by tests/smoke.test.js */
(function (global) {
  'use strict';
  var DAY = 86400000;

  function parseMoneyToCents(value) {
    if (value === null || value === undefined) return null;
    var s = String(value).trim().replace(/[$,]/g, '');
    if (!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    var cents = parseInt(parts[0], 10) * 100 + parseInt(((parts[1] || '') + '00').slice(0, 2), 10);
    return neg ? -cents : cents;
  }
  function formatMoney(cents) {
    var neg = cents < 0; var abs = Math.abs(Math.round(cents));
    var dollars = Math.floor(abs / 100); var c = abs % 100;
    var grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-$' : '$') + grouped + '.' + (c < 10 ? '0' : '') + c;
  }
  function parseDate(s) { // YYYY-MM-DD -> UTC ms, or null
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return null;
    var p = String(s).split('-').map(Number);
    var ms = Date.UTC(p[0], p[1] - 1, p[2]);
    var d = new Date(ms);
    if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) return null;
    return ms;
  }
  function toISODate(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function addDays(iso, days) { var ms = parseDate(iso); return ms === null ? null : toISODate(ms + days * DAY); }
  function daysBetween(fromISO, toISO) {
    var a = parseDate(fromISO), b = parseDate(toISO);
    return (a === null || b === null) ? null : Math.round((b - a) / DAY);
  }
  function paymentsTotalCents(inv) {
    return (inv.payments || []).reduce(function (sum, p) { return sum + (p.amountCents || 0); }, 0);
  }
  function balanceCents(inv) { return (inv.amountCents || 0) - paymentsTotalCents(inv); }
  function isVoid(inv) { return inv.status === 'void'; }
  function derivedStatus(inv, todayISO) {
    if (isVoid(inv)) return 'void';
    if (balanceCents(inv) <= 0) return 'paid';
    if (paymentsTotalCents(inv) > 0) return 'partial';
    return daysBetween(inv.due, todayISO) > 0 ? 'overdue' : 'open';
  }
  function agingBucket(inv, todayISO) {
    if (isVoid(inv) || balanceCents(inv) <= 0) return null;
    var overdue = daysBetween(inv.due, todayISO);
    if (overdue === null) return null;
    if (overdue <= 0) return 'current';
    if (overdue <= 30) return '1-30';
    if (overdue <= 60) return '31-60';
    return '60+';
  }
  function dashboard(invoices, todayISO) {
    var d = { outstandingCents: 0, overdueCents: 0, overdueCount: 0, collectedCents: 0,
      openCount: 0, aging: { 'current': 0, '1-30': 0, '31-60': 0, '60+': 0 },
      agingCounts: { 'current': 0, '1-30': 0, '31-60': 0, '60+': 0 } };
    invoices.forEach(function (inv) {
      if (isVoid(inv)) return;
      d.collectedCents += paymentsTotalCents(inv);
      var bal = balanceCents(inv);
      if (bal <= 0) return;
      d.outstandingCents += bal; d.openCount += 1;
      var bucket = agingBucket(inv, todayISO);
      if (bucket) { d.aging[bucket] += bal; d.agingCounts[bucket] += 1; }
      if (daysBetween(inv.due, todayISO) > 0) { d.overdueCents += bal; d.overdueCount += 1; }
    });
    return d;
  }
  function renderTemplate(text, inv, todayISO) {
    var overdue = Math.max(0, daysBetween(inv.due, todayISO) || 0);
    var map = { client: inv.client || '', invoice_number: inv.number || '',
      amount_due: formatMoney(balanceCents(inv)), amount: formatMoney(inv.amountCents || 0),
      due_date: inv.due || '', days_overdue: String(overdue) };
    return String(text || '').replace(/\{\{(\w+)\}\}/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(map, k) ? map[k] : m;
    });
  }
  /* Queue: steps whose trigger date (due + offsetDays) <= today, not already in sentLog
     for that invoice+step, open balance, not void, and not held by a future promise. */
  function dueFollowUps(invoices, steps, sentLog, todayISO) {
    var sent = {};
    (sentLog || []).forEach(function (e) { sent[e.invoiceId + '|' + e.stepId] = true; });
    var queue = [], held = [];
    invoices.forEach(function (inv) {
      if (isVoid(inv) || balanceCents(inv) <= 0) return;
      steps.slice().sort(function (a, b) { return a.offsetDays - b.offsetDays; }).forEach(function (step) {
        var trigger = addDays(inv.due, step.offsetDays);
        if (!trigger || daysBetween(trigger, todayISO) < 0) return;
        if (sent[inv.id + '|' + step.id]) return;
        var item = { invoiceId: inv.id, stepId: step.id, stepName: step.name, tone: step.tone,
          triggerDate: trigger, offsetDays: step.offsetDays,
          subject: renderTemplate(step.subject, inv, todayISO),
          body: renderTemplate(step.body, inv, todayISO) };
        if (inv.promise && inv.promise.date && daysBetween(todayISO, inv.promise.date) > 0) {
          item.heldUntil = inv.promise.date; held.push(item);
        } else queue.push(item);
      });
    });
    var byTrigger = function (a, b) { return a.triggerDate < b.triggerDate ? -1 : a.triggerDate > b.triggerDate ? 1 : a.offsetDays - b.offsetDays; };
    return { queue: queue.sort(byTrigger), held: held.sort(byTrigger) };
  }
  function validateInvoiceInput(input, existing, editingId) {
    var errors = [];
    if (!String(input.number || '').trim()) errors.push('Invoice # is required.');
    if (!String(input.client || '').trim()) errors.push('Client name is required.');
    if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.email).trim())) errors.push('Client email looks invalid.');
    var cents = parseMoneyToCents(input.amount);
    if (cents === null) errors.push('Amount must be a number with at most 2 decimals.');
    else if (cents <= 0) errors.push('Amount must be greater than $0.00.');
    if (parseDate(input.issued) === null) errors.push('Issued date must be a valid date.');
    if (parseDate(input.due) === null) errors.push('Due date must be a valid date.');
    if (parseDate(input.issued) !== null && parseDate(input.due) !== null && daysBetween(input.issued, input.due) < 0)
      errors.push('Due date cannot be before the issued date.');
    var dup = (existing || []).some(function (inv) {
      return inv.id !== editingId && String(inv.number).trim().toLowerCase() === String(input.number || '').trim().toLowerCase();
    });
    if (dup) errors.push('An invoice with that number already exists.');
    return { errors: errors, amountCents: cents };
  }
  function validatePayment(inv, amountStr, dateISO) {
    var cents = parseMoneyToCents(amountStr);
    if (cents === null) return { error: 'Payment amount must be a number with at most 2 decimals.' };
    if (cents <= 0) return { error: 'Payment amount must be greater than $0.00.' };
    if (parseDate(dateISO) === null) return { error: 'Payment date must be a valid date.' };
    if (cents > balanceCents(inv)) return { error: 'Payment exceeds the balance due (' + formatMoney(balanceCents(inv)) + ').' };
    return { amountCents: cents };
  }
  /* CSV */
  function csvEscape(v) {
    var s = String(v === null || v === undefined ? '' : v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function invoicesToCSV(invoices) {
    var lines = ['number,client,email,amount,issued,due,status,notes'];
    invoices.forEach(function (inv) {
      lines.push([inv.number, inv.client, inv.email || '', (inv.amountCents / 100).toFixed(2),
        inv.issued, inv.due, inv.status || 'open', inv.notes || ''].map(csvEscape).join(','));
    });
    return lines.join('\n') + '\n';
  }
  function parseCSV(text) {
    var rows = [], row = [], field = '', inQuotes = false, i, ch;
    var s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (inQuotes) {
        if (ch === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
        else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); field = ''; rows.push(row); row = []; }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }
  function csvToInvoices(text, existing) {
    var rows = parseCSV(text);
    if (!rows.length) return { invoices: [], errors: ['CSV file is empty.'] };
    var header = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    var idx = {}; ['number','client','email','amount','issued','due','status','notes'].forEach(function (k) { idx[k] = header.indexOf(k); });
    if (idx.number < 0 || idx.client < 0 || idx.amount < 0 || idx.due < 0)
      return { invoices: [], errors: ['CSV header must include at least: number,client,amount,due'] };
    var invoices = [], errors = [], pool = (existing || []).slice();
    rows.slice(1).forEach(function (r, n) {
      var get = function (k) { return idx[k] >= 0 ? String(r[idx[k]] || '').trim() : ''; };
      var input = { number: get('number'), client: get('client'), email: get('email'),
        amount: get('amount'), issued: get('issued') || get('due'), due: get('due'), notes: get('notes') };
      var v = validateInvoiceInput(input, pool, null);
      if (v.errors.length) { errors.push('Row ' + (n + 2) + ': ' + v.errors.join(' ')); return; }
      var inv = { number: input.number, client: input.client, email: input.email,
        amountCents: v.amountCents, issued: input.issued, due: input.due,
        status: get('status') === 'void' ? 'void' : 'open', notes: input.notes, payments: [], promise: null };
      invoices.push(inv); pool.push(inv);
    });
    return { invoices: invoices, errors: errors };
  }
  function emlDraft(to, subject, body) {
    return 'To: ' + (to || '') + '\r\nSubject: ' + String(subject || '').replace(/[\r\n]+/g, ' ') +
      '\r\nContent-Type: text/plain; charset="utf-8"\r\nX-InvoiceChase: draft export - not sent by InvoiceChase\r\n\r\n' +
      String(body || '').replace(/\n/g, '\r\n') + '\r\n';
  }
  var DEFAULT_STEPS = [
    { id: 'step-friendly-before', name: 'Friendly heads-up', tone: 'friendly', offsetDays: -3,
      subject: 'Friendly reminder: invoice {{invoice_number}} due {{due_date}}',
      body: 'Hi {{client}},\n\nJust a friendly heads-up that invoice {{invoice_number}} for {{amount_due}} is due on {{due_date}}.\n\nThanks so much,\n[Your business]' },
    { id: 'step-due-today', name: 'Due today', tone: 'friendly', offsetDays: 0,
      subject: 'Invoice {{invoice_number}} is due today ({{amount_due}})',
      body: 'Hi {{client}},\n\nInvoice {{invoice_number}} for {{amount_due}} is due today, {{due_date}}. If you have already paid, please disregard this note.\n\nThank you,\n[Your business]' },
    { id: 'step-firm-7', name: 'Firm follow-up', tone: 'firm', offsetDays: 7,
      subject: 'Past due: invoice {{invoice_number}} ({{amount_due}}, {{days_overdue}} days overdue)',
      body: 'Hi {{client}},\n\nInvoice {{invoice_number}} for {{amount_due}} was due {{due_date}} and is now {{days_overdue}} days overdue. Please arrange payment this week, or reply and tell us when to expect it.\n\nThank you,\n[Your business]' },
    { id: 'step-firm-21', name: 'Second firm notice', tone: 'firm', offsetDays: 21,
      subject: 'Second notice: invoice {{invoice_number}} still outstanding ({{amount_due}})',
      body: 'Hi {{client}},\n\nWe still have not received payment for invoice {{invoice_number}} ({{amount_due}}, due {{due_date}}). Please pay or contact us to agree a payment date so we can keep your account in good standing.\n\n[Your business]' },
    { id: 'step-final-45', name: 'Final notice', tone: 'final', offsetDays: 45,
      subject: 'Final notice: invoice {{invoice_number}} ({{amount_due}})',
      body: 'Hi {{client}},\n\nThis is our final reminder for invoice {{invoice_number}}: {{amount_due}}, due {{due_date}} ({{days_overdue}} days overdue). Please contact us immediately to resolve this balance.\n\n[Your business]' }
  ];
  global.InvoiceChaseCore = { parseMoneyToCents: parseMoneyToCents, formatMoney: formatMoney,
    parseDate: parseDate, addDays: addDays, daysBetween: daysBetween, paymentsTotalCents: paymentsTotalCents,
    balanceCents: balanceCents, derivedStatus: derivedStatus, agingBucket: agingBucket, dashboard: dashboard,
    renderTemplate: renderTemplate, dueFollowUps: dueFollowUps, validateInvoiceInput: validateInvoiceInput,
    validatePayment: validatePayment, invoicesToCSV: invoicesToCSV, parseCSV: parseCSV,
    csvToInvoices: csvToInvoices, emlDraft: emlDraft, DEFAULT_STEPS: DEFAULT_STEPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.InvoiceChaseCore;
})(typeof window !== 'undefined' ? window : globalThis);

export const core = globalThis.InvoiceChaseCore;
export default core;
