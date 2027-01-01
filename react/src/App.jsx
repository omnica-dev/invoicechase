import React, { useEffect, useMemo, useRef, useState } from 'react';
import C from './core.js';
import { repository, simulateSend } from './api.js';
import { getSession } from './auth.js';

const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);
const BUCKETS = ['current', '1-30', '31-60', '60+'];
const BUCKET_LABEL = { current: 'Current', '1-30': '1–30 days', '31-60': '31–60 days', '60+': '60+ days' };

function seedDemo() {
  const t = todayISO();
  const mk = (n, client, email, amt, issuedOff, dueOff, payments = []) => ({
    id: uid(), number: n, client, email, amountCents: amt,
    issued: C.addDays(t, issuedOff), due: C.addDays(t, dueOff),
    status: 'open', payments, promise: null, notes: 'Demo data — not a real customer.',
  });
  return [
    mk('INV-1001', 'Demo Client A', 'a@example.com', 125000, -40, -10),
    mk('INV-1002', 'Demo Client B', 'b@example.com', 48000, -20, 5, [{ amountCents: 20000, date: C.addDays(t, -3), method: 'Simulated' }]),
    mk('INV-1003', 'Demo Client C', 'c@example.com', 92000, -75, -45),
    mk('INV-1004', 'Demo Client A', 'a@example.com', 30000, -12, 18),
  ];
}

export default function App() {
  const session = getSession();
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState([]);
  const [steps, setSteps] = useState(C.DEFAULT_STEPS);
  const [sentLog, setSentLog] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [clientFilter, setClientFilter] = useState('all');
  const [bucketFilter, setBucketFilter] = useState('all');
  const [sort, setSort] = useState('due');
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(null); // invoice or 'new'
  const [tab, setTab] = useState('invoices');
  const fileRef = useRef(null);
  const today = todayISO();

  useEffect(() => {
    const saved = repository.load();
    if (saved && saved.seeded) {
      setInvoices(saved.invoices); setSteps(saved.steps || C.DEFAULT_STEPS);
      setSentLog(saved.sentLog || []); setActivity(saved.activity || []);
    } else {
      setInvoices(seedDemo());
    }
    const id = setTimeout(() => setLoading(false), 350);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!repository.save({ invoices, steps, sentLog, activity, seeded: true }))
      setError('Could not save to local storage (quota or private mode). Changes may not persist.');
  }, [invoices, steps, sentLog, activity, loading]);

  const log = (msg) => setActivity((a) => [{ id: uid(), at: new Date().toISOString(), msg }, ...a].slice(0, 100));
  const dash = useMemo(() => C.dashboard(invoices, today), [invoices, today]);
  const clients = useMemo(() => [...new Set(invoices.map((i) => i.client))].sort(), [invoices]);
  const chase = useMemo(() => C.dueFollowUps(invoices, steps, sentLog, today), [invoices, steps, sentLog, today]);
  const selected = invoices.find((i) => i.id === selectedId) || null;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = invoices.filter((i) =>
      (!q || `${i.number} ${i.client} ${i.email}`.toLowerCase().includes(q)) &&
      (statusFilter === 'all' || C.derivedStatus(i, today) === statusFilter) &&
      (clientFilter === 'all' || i.client === clientFilter) &&
      (bucketFilter === 'all' || C.agingBucket(i, today) === bucketFilter));
    rows.sort((a, b) => sort === 'amount' ? C.balanceCents(b) - C.balanceCents(a)
      : sort === 'client' ? a.client.localeCompare(b.client) : a.due.localeCompare(b.due));
    return rows;
  }, [invoices, query, statusFilter, clientFilter, bucketFilter, sort, today]);

  async function sendReminder(item) {
    const inv = invoices.find((i) => i.id === item.invoiceId);
    const step = steps.find((s) => s.id === item.stepId);
    if (!inv || !step) return;
    await simulateSend();
    setSentLog((s) => [...s, { invoiceId: inv.id, stepId: step.id, at: new Date().toISOString(), simulated: true }]);
    log(`SIMULATED send: "${step.name}" for ${inv.number} (${inv.client}) — no email was sent.`);
    setNotice(`Simulated: "${step.name}" reminder for ${inv.number} recorded. No email was sent (demo).`);
  }

  function download(name, text, type = 'text/plain') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }

  function importCSV(file) {
    file.text().then((text) => {
      const { invoices: added, errors } = C.csvToInvoices(text, invoices);
      if (added.length) { setInvoices((v) => [...v, ...added]); log(`Imported ${added.length} invoice(s) from CSV.`); }
      setNotice(added.length ? `Imported ${added.length} invoice(s).` : 'No invoices imported.');
      setError(errors.length ? errors.join(' ') : '');
    }).catch(() => setError('Could not read that file.'));
  }

  if (loading) return <main className="wrap" aria-busy="true"><p className="skeleton">Loading InvoiceChase…</p></main>;

  return (
    <div className="wrap">
      <a className="skip" href="#main">Skip to invoices</a>
      <header>
        <div>
          <p className="brand">Omnica · OmniFlow</p>
          <h1>InvoiceChase</h1>
          <p className="tag">Polite, persistent follow-up so invoices stop going stale.</p>
        </div>
        <div className="head-cta">
          <span className="badge" title="Demo workspace — no account connected">{session.user.name} · demo</span>
          <a className="btn primary" href="mailto:asearerdev@gmail.com?subject=InvoiceChase%2014-day%20pilot">Start 14-day pilot — then $49/mo/location</a>
        </div>
      </header>

      <p className="honest" role="note"><strong>Demo:</strong> data is stored only in your browser (localStorage), seeded rows are labeled demo data,
        and <strong>sending &amp; payments are SIMULATED</strong> — no emails are sent and no payments are processed. Do not enter real customer or payment data.</p>
      {error && <p className="alert" role="alert">{error} <button onClick={() => setError('')} aria-label="Dismiss error">×</button></p>}
      {notice && <p className="notice" role="status">{notice} <button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></p>}

      <section className="cards" aria-label="Dashboard metrics">
        <Card label="Outstanding" value={C.formatMoney(dash.outstandingCents)} sub={`${dash.openCount} open invoice(s)`} />
        <Card label="Overdue" value={C.formatMoney(dash.overdueCents)} sub={`${dash.overdueCount} invoice(s) past due`} warn={dash.overdueCents > 0} />
        <Card label="Collected (recorded)" value={C.formatMoney(dash.collectedCents)} sub="Payments recorded in this demo" />
        <Card label="Reminders due now" value={String(chase.queue.length)} sub={chase.held.length ? `${chase.held.length} held by promise-to-pay` : 'Chase queue is clear of holds'} />
      </section>

      <section aria-label="Aging buckets" className="panel">
        <h2>Aging</h2>
        <div className="aging">
          {BUCKETS.map((b) => (
            <button key={b} className={`bucket ${bucketFilter === b ? 'active' : ''}`} aria-pressed={bucketFilter === b}
              onClick={() => setBucketFilter(bucketFilter === b ? 'all' : b)}>
              <span>{BUCKET_LABEL[b]}</span><strong>{C.formatMoney(dash.aging[b])}</strong>
            </button>
          ))}
        </div>
      </section>

      <nav className="tabs" aria-label="Views">
        {[['invoices', 'Invoices'], ['chase', `Chase queue (${chase.queue.length})`], ['templates', 'Reminder templates'], ['activity', 'Activity']].map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      <main id="main">
        {tab === 'invoices' && (
          <section className="panel">
            <div className="toolbar">
              <label>Search <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Number, client, email" /></label>
              <label>Status <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">All</option><option>open</option><option>overdue</option><option>partial</option><option>paid</option><option>void</option></select></label>
              <label>Client <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)}>
                <option value="all">All clients</option>{clients.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Sort <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="due">Due date</option><option value="amount">Balance</option><option value="client">Client</option></select></label>
              <button className="btn primary" onClick={() => setEditing('new')}>+ New invoice</button>
              <button className="btn" onClick={() => download('invoices.csv', C.invoicesToCSV(invoices), 'text/csv')}>Export CSV</button>
              <button className="btn" onClick={() => fileRef.current?.click()}>Import CSV</button>
              <input ref={fileRef} type="file" accept=".csv,text/csv" hidden aria-label="Import invoices CSV"
                onChange={(e) => { if (e.target.files[0]) importCSV(e.target.files[0]); e.target.value = ''; }} />
            </div>

            {editing && <InvoiceForm initial={editing === 'new' ? null : editing} invoices={invoices} today={today}
              onCancel={() => setEditing(null)}
              onSave={(inv) => {
                setInvoices((v) => editing === 'new' ? [...v, inv] : v.map((i) => i.id === inv.id ? inv : i));
                log(`${editing === 'new' ? 'Created' : 'Updated'} invoice ${inv.number}.`);
                setEditing(null); setSelectedId(inv.id);
              }} />}

            {visible.length === 0 ? (
              <p className="empty">{invoices.length === 0
                ? 'No invoices yet. Add your first invoice to start chasing politely.'
                : 'No invoices match these filters. Try clearing search or filters.'}</p>
            ) : (
              <div className="table-scroll"><table>
                <thead><tr><th>Invoice</th><th>Client</th><th>Due</th><th>Balance</th><th>Status</th><th>Aging</th><th></th></tr></thead>
                <tbody>{visible.map((i) => {
                  const st = C.derivedStatus(i, today); const bk = C.agingBucket(i, today);
                  return <tr key={i.id} className={selectedId === i.id ? 'sel' : ''}>
                    <td>{i.number}</td><td>{i.client}</td><td>{i.due}</td>
                    <td>{C.formatMoney(C.balanceCents(i))}</td>
                    <td><span className={`pill ${st}`}>{st}</span></td>
                    <td>{bk ? BUCKET_LABEL[bk] : '—'}</td>
                    <td><button className="btn small" onClick={() => setSelectedId(selectedId === i.id ? null : i.id)}
                      aria-expanded={selectedId === i.id}>{selectedId === i.id ? 'Close' : 'Details'}</button></td>
                  </tr>;
                })}</tbody>
              </table></div>
            )}

            {selected && <InvoiceDetail inv={selected} steps={steps} sentLog={sentLog} today={today}
              onEdit={() => setEditing(selected)}
              onChange={(inv, msg) => { setInvoices((v) => v.map((i) => i.id === inv.id ? inv : i)); if (msg) log(msg); }}
              onDelete={() => { setInvoices((v) => v.filter((i) => i.id !== selected.id)); log(`Deleted invoice ${selected.number}.`); setSelectedId(null); }}
              onDownloadEml={(step) => download(`${selected.number}-${step.id}.eml`,
                C.emlDraft(selected.email, C.renderTemplate(step.subject, selected, today), C.renderTemplate(step.body, selected, today)), 'message/rfc822')}
            />}
          </section>
        )}

        {tab === 'chase' && (
          <section className="panel">
            <h2>Chase queue</h2>
            <p>Reminders whose trigger date has arrived and that have not been sent yet. Sending here is <strong>simulated</strong>.</p>
            {chase.queue.length === 0 && chase.held.length === 0 && <p className="empty">Nothing to chase right now. 🎉</p>}
            <ul className="queue">
              {chase.queue.map((q) => {
                const inv = invoices.find((i) => i.id === q.invoiceId); const step = steps.find((s) => s.id === q.stepId);
                if (!inv || !step) return null;
                return <li key={`${q.invoiceId}-${q.stepId}`}>
                  <div><strong>{step.name}</strong> · {inv.number} · {inv.client} · {C.formatMoney(C.balanceCents(inv))} due {inv.due}
                    <div className="muted">{C.renderTemplate(step.subject, inv, today)}</div></div>
                  <button className="btn primary" onClick={() => sendReminder(q)}>Send (simulated)</button>
                </li>;
              })}
              {chase.held.map((q) => {
                const inv = invoices.find((i) => i.id === q.invoiceId); const step = steps.find((s) => s.id === q.stepId);
                if (!inv || !step) return null;
                return <li key={`h-${q.invoiceId}-${q.stepId}`} className="held">
                  <div><strong>{step.name}</strong> · {inv.number} · {inv.client}
                    <div className="muted">Held until promise date {q.heldUntil}.</div></div>
                  <span className="pill">held</span>
                </li>;
              })}
            </ul>
          </section>
        )}

        {tab === 'templates' && (
          <section className="panel">
            <h2>Reminder schedule &amp; templates</h2>
            <p>Offsets are days relative to the due date (negative = before). Placeholders: <code>{'{{client}} {{invoice_number}} {{amount_due}} {{due_date}} {{days_overdue}}'}</code></p>
            {steps.map((s, idx) => (
              <fieldset key={s.id} className="step">
                <legend>{s.name} ({s.tone})</legend>
                <label>Offset days <input type="number" value={s.offsetDays} min="-60" max="180"
                  onChange={(e) => setSteps(steps.map((x, i) => i === idx ? { ...x, offsetDays: Number(e.target.value) || 0 } : x))} /></label>
                <label>Subject <input value={s.subject}
                  onChange={(e) => setSteps(steps.map((x, i) => i === idx ? { ...x, subject: e.target.value } : x))} /></label>
                <label>Body <textarea rows="4" value={s.body}
                  onChange={(e) => setSteps(steps.map((x, i) => i === idx ? { ...x, body: e.target.value } : x))} /></label>
              </fieldset>
            ))}
            <button className="btn" onClick={() => { setSteps(C.DEFAULT_STEPS); setNotice('Templates reset to defaults.'); }}>Reset defaults</button>
          </section>
        )}

        {tab === 'activity' && (
          <section className="panel"><h2>Activity</h2>
            {activity.length === 0 ? <p className="empty">No activity yet.</p>
              : <ul className="activity">{activity.map((a) => <li key={a.id}><time>{a.at.slice(0, 16).replace('T', ' ')}</time> {a.msg}</li>)}</ul>}
            <button className="btn danger" onClick={() => { repository.clear(); setInvoices(seedDemo()); setSentLog([]); setActivity([]); setNotice('Demo data reset.'); }}>Reset demo data</button>
          </section>
        )}
      </main>

      <section className="panel pricing" aria-label="Pricing">
        <h2>Pricing in the open</h2>
        <p><strong>14-day pilot, then $49/mo per location.</strong> No surprises. Don't see what you need? Ask us.</p>
        <a className="btn primary" href="mailto:asearerdev@gmail.com?subject=InvoiceChase%20pilot">Email asearerdev@gmail.com to start a pilot</a>
      </section>
      <footer><p>InvoiceChase · Omnica (OmniFlow) · Demo build — simulated sending/payments, localStorage only. Production gates: backend/auth/DB, email provider, Stripe, counsel-reviewed terms.</p></footer>
    </div>
  );
}

function Card({ label, value, sub, warn }) {
  return <div className={`card ${warn ? 'warn' : ''}`}><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>;
}

function InvoiceForm({ initial, invoices, today, onSave, onCancel }) {
  const [f, setF] = useState(initial ? {
    number: initial.number, client: initial.client, email: initial.email || '',
    amount: (initial.amountCents / 100).toFixed(2), issued: initial.issued, due: initial.due, notes: initial.notes || '',
  } : { number: '', client: '', email: '', amount: '', issued: today, due: C.addDays(today, 14), notes: '' });
  const [errors, setErrors] = useState([]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(e) {
    e.preventDefault();
    const { errors: errs, amountCents } = C.validateInvoiceInput(f, invoices, initial?.id || null);
    if (errs.length) { setErrors(errs); return; }
    onSave({ ...(initial || { id: uid(), status: 'open', payments: [], promise: null }),
      number: f.number.trim(), client: f.client.trim(), email: f.email.trim(),
      amountCents, issued: f.issued, due: f.due, notes: f.notes });
  }
  return (
    <form className="form" onSubmit={submit} noValidate aria-label={initial ? 'Edit invoice' : 'New invoice'}>
      <h3>{initial ? `Edit ${initial.number}` : 'New invoice'}</h3>
      {errors.length > 0 && <div className="alert" role="alert"><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      <div className="grid">
        <label>Invoice number *<input required value={f.number} onChange={set('number')} /></label>
        <label>Client *<input required value={f.client} onChange={set('client')} /></label>
        <label>Client email<input type="email" value={f.email} onChange={set('email')} /></label>
        <label>Amount (USD) *<input inputMode="decimal" required value={f.amount} onChange={set('amount')} placeholder="1250.00" /></label>
        <label>Issued *<input type="date" required value={f.issued} onChange={set('issued')} /></label>
        <label>Due *<input type="date" required value={f.due} onChange={set('due')} /></label>
        <label className="wide">Notes<textarea rows="2" value={f.notes} onChange={set('notes')} /></label>
      </div>
      <div className="row"><button className="btn primary" type="submit">{initial ? 'Save changes' : 'Add invoice'}</button>
        <button className="btn" type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function InvoiceDetail({ inv, steps, sentLog, today, onEdit, onChange, onDelete, onDownloadEml }) {
  const [payAmt, setPayAmt] = useState('');
  const [payErr, setPayErr] = useState('');
  const [promiseDate, setPromiseDate] = useState(inv.promise?.date || '');
  const st = C.derivedStatus(inv, today);
  function recordPayment(e) {
    e.preventDefault();
    const { error, amountCents } = C.validatePayment(inv, payAmt, today);
    if (error) { setPayErr(error); return; }
    setPayErr(''); setPayAmt('');
    onChange({ ...inv, payments: [...inv.payments, { amountCents, date: today, method: 'Simulated' }] },
      `Recorded simulated payment ${C.formatMoney(amountCents)} on ${inv.number}. No payment was processed.`);
  }
  return (
    <div className="detail" aria-label={`Details for ${inv.number}`}>
      <h3>{inv.number} — {inv.client} <span className={`pill ${st}`}>{st}</span></h3>
      <p>Amount {C.formatMoney(inv.amountCents)} · Paid {C.formatMoney(C.paymentsTotalCents(inv))} ·
        Balance <strong>{C.formatMoney(C.balanceCents(inv))}</strong> · Issued {inv.issued} · Due {inv.due}
        {inv.email ? ` · ${inv.email}` : ''}</p>
      {inv.notes && <p className="muted">{inv.notes}</p>}
      {inv.payments.length > 0 && <ul>{inv.payments.map((p, i) => <li key={i}>Payment {C.formatMoney(p.amountCents)} on {p.date} ({p.method || 'recorded'})</li>)}</ul>}

      <form onSubmit={recordPayment} className="row" aria-label="Record payment (simulated)">
        <label>Record payment (simulated) $<input inputMode="decimal" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} placeholder="0.00" /></label>
        <button className="btn" type="submit">Record</button>
        {payErr && <span className="alert inline" role="alert">{payErr}</span>}
      </form>

      <div className="row">
        <label>Promise-to-pay date <input type="date" value={promiseDate} onChange={(e) => setPromiseDate(e.target.value)} /></label>
        <button className="btn" onClick={() => onChange({ ...inv, promise: promiseDate ? { date: promiseDate, note: '' } : null },
          promiseDate ? `Promise-to-pay ${promiseDate} set on ${inv.number}; reminders held until then.` : `Promise cleared on ${inv.number}.`)}>Save promise</button>
      </div>

      <h4>Reminder schedule</h4>
      <ul className="schedule">
        {steps.map((s) => {
          const when = C.addDays(inv.due, s.offsetDays);
          const sent = sentLog.some((x) => x.invoiceId === inv.id && x.stepId === s.id);
          return <li key={s.id}><span>{s.name}</span><span>{when}</span>
            <span className="pill">{sent ? 'sent (simulated)' : when <= today ? 'due' : 'scheduled'}</span>
            <button className="btn small" onClick={() => onDownloadEml(s)}>Download .eml draft</button></li>;
        })}
      </ul>

      <div className="row">
        <button className="btn" onClick={onEdit}>Edit</button>
        {inv.status === 'void'
          ? <button className="btn" onClick={() => onChange({ ...inv, status: 'open' }, `Restored ${inv.number}.`)}>Restore</button>
          : <button className="btn" onClick={() => onChange({ ...inv, status: 'void' }, `Voided ${inv.number}.`)}>Void</button>}
        <button className="btn danger" onClick={() => { if (confirm(`Delete ${inv.number}? This cannot be undone.`)) onDelete(); }}>Delete</button>
      </div>
    </div>
  );
}
