"use client";
// Admin panel: Payouts (admins and finance). What each host is owed now (80% of the rental of every
// completed trip not yet paid, plus host referral bonuses, minus 20% of any booking the host
// cancelled), this week's payouts, and every transfer made. "Mark as paid" records a transfer the
// team has made by UPI or bank: it settles exactly the trips, bonuses and deductions listed, so
// nothing is paid twice. Admin and finance can both record payouts.
import { useState } from "react";
import { Copy, Wallet } from "lucide-react";
import { Empty, Head, Sheet, copyText, day } from "../../shared";
import { AdminLoad, DataTable, Person, Tiles, Two, adminSend, count, money, useAdminApi } from "./adminShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";
import ad from "../../admin.module.css";

const API = "/api/dashboard/admin/payouts";

export default function AdminPayouts({ staff, onBack }) {
  const api = useAdminApi(API, staff);
  const [paying, setPaying] = useState(null);
  const d = api.data;
  const weekText = d ? `${day(d.week.start)} to ${day(d.week.end)}` : "";

  return (
    <section aria-labelledby="dash-title">
      <Head title="Payouts" lead="What hosts are owed, and every transfer made to them." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="payouts" />
      {d && (
        <>
          {!d.ledgerReady && (
            <div className={styles.notice} role="status">
              <span>
                Payouts made before this panel aren&apos;t recorded here, so every completed trip shows as due. Recording payouts starts once the host panel database update (20261128_host_panel.sql) is applied.
              </span>
            </div>
          )}
          <Tiles
            cols={4}
            items={[
              { value: money(d.summary.due), label: "Due to hosts now", note: `${count(d.summary.hostsWaiting)} host${d.summary.hostsWaiting === 1 ? "" : "s"} waiting`, hot: true },
              { value: money(d.summary.paidThisWeek), label: "Paid this week", note: weekText },
              { value: money(d.hosts.reduce((s, h) => s + h.upcoming, 0)), label: "Coming up", note: "Trips not finished yet" },
              { value: money(d.summary.paidAllTime), label: "Paid in total", note: `${count(d.history.length)} transfers` },
            ]}
          />

          <h2 className={styles.subhead}>Due to hosts</h2>
          {d.hosts.length === 0 ? (
            <Empty Icon={Wallet} title="Nothing due" text="When a trip is completed, the host's share shows up here, ready to pay." />
          ) : (
            <DataTable
              caption="Due to hosts"
              rows={d.hosts}
              rowKey={(h) => h.id}
              columns={[
                { key: "host", label: "Host", cell: (h) => <Person name={h.name} phone={h.phone} sub={h.city} /> },
                {
                  key: "upi",
                  label: "Pay to",
                  cell: (h) =>
                    h.upiId ? (
                      <button type="button" className={ad.copy} onClick={() => copyText(h.upiId, "UPI ID copied")} aria-label={`Copy UPI ID ${h.upiId}`}>
                        {h.upiId}
                        <Copy size={13} strokeWidth={2} aria-hidden="true" />
                      </button>
                    ) : (
                      <span className={ad.muted}>No UPI ID yet</span>
                    ),
                },
                { key: "trips", label: "Trips ready", right: true, cell: (h) => <Two main={money(h.shares)} note={`${count(h.trips)} trip${h.trips === 1 ? "" : "s"}`} /> },
                { key: "bonus", label: "Bonuses", right: true, cell: (h) => (h.bonuses ? money(h.bonuses) : "None") },
                { key: "ded", label: "Deductions", right: true, cell: (h) => (h.deductions ? <span className={hs.minusText}>− {money(h.deductions)}</span> : "None") },
                { key: "due", label: "Due now", right: true, cell: (h) => <Two main={money(h.due)} note={h.lastPaidAt ? `Last paid ${day(h.lastPaidAt)}` : "Never paid"} muted={!h.due} /> },
                {
                  key: "act",
                  label: "Pay",
                  act: true,
                  cell: (h) => (
                    <button type="button" className={`${styles.btnSm} ${h.due ? styles.btnDark : styles.btnLine}`} disabled={!h.due || !d.ledgerReady} onClick={() => setPaying(h)}>
                      Mark as paid
                    </button>
                  ),
                },
              ]}
            />
          )}

          <h2 className={styles.subhead}>Transfers made</h2>
          {d.history.length === 0 ? (
            <Empty Icon={Wallet} title="No transfers yet" text="Every payout you mark as paid is listed here." />
          ) : (
            <DataTable
              caption="Transfers made"
              rows={d.history}
              rowKey={(p) => p.id}
              limit={20}
              columns={[
                { key: "date", label: "Paid on", cell: (p) => <Two main={day(p.paidAt)} note={p.note} /> },
                { key: "host", label: "Host", cell: (p) => p.host },
                { key: "ref", label: "Reference", cell: (p) => p.reference || "None" },
                { key: "trips", label: "Trips", right: true, cell: (p) => count(p.trips) },
                { key: "amount", label: "Amount", right: true, cell: (p) => <strong>{money(p.amount)}</strong> },
              ]}
            />
          )}
        </>
      )}

      <PaySheet
        host={paying}
        sample={api.sample}
        onClose={() => setPaying(null)}
        onDone={(payout) => {
          const h = paying;
          setPaying(null);
          if (api.sample) {
            const row = { id: Date.now(), hostId: h.id, host: h.name, amount: payout.amount, reference: payout.reference, paidAt: payout.paidAt, trips: h.trips, note: "Recorded by admin" };
            api.replace({
              ...d,
              hosts: d.hosts.map((x) => (x.id === h.id ? { ...x, trips: 0, shares: 0, bonuses: 0, deductions: 0, due: 0, lastPaidAt: payout.paidAt } : x)),
              history: [row, ...d.history],
              summary: { ...d.summary, due: d.summary.due - h.due, hostsWaiting: d.summary.hostsWaiting - 1, paidThisWeek: d.summary.paidThisWeek + h.due, paidAllTime: d.summary.paidAllTime + h.due },
            });
          } else api.reload();
        }}
      />
    </section>
  );
}

function PaySheet({ host, sample, onClose, onDone }) {
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);
  if ((host?.id ?? null) !== key) {
    setKey(host?.id ?? null);
    setReference("");
    setNote("");
    setError("");
    setBusy(false);
  }
  if (!host) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (reference.trim().length < 4) {
      setError("Enter the UPI or bank reference (UTR) of the transfer.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payout = sample ? { amount: host.due, reference: reference.trim(), paidAt: new Date().toISOString() } : (await adminSend(API, "POST", { hostId: host.id, reference: reference.trim(), note: note.trim() })).payout;
      onDone(payout);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Pay ${host.name}`}
      lead="Send the money by UPI or bank first, then record it here with the reference."
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            Mark {money(host.due)} as paid
          </button>
        </>
      }
    >
      <dl className={ad.payFacts}>
        <div>
          <dt>Amount</dt>
          <dd>{money(host.due)}</dd>
        </div>
        <div>
          <dt>Pay to</dt>
          <dd>{host.upiId || "No UPI ID yet: pay by bank"}</dd>
        </div>
        <div>
          <dt>Covers</dt>
          <dd>
            {[`${count(host.trips)} trip${host.trips === 1 ? "" : "s"}`, host.bonuses ? `${money(host.bonuses)} bonus` : null, host.deductions ? `− ${money(host.deductions)} deductions` : null].filter(Boolean).join(", ")}
          </dd>
        </div>
      </dl>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>UPI or bank reference (UTR)</span>
        <input className={styles.input} value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} placeholder="e.g. 432198765012" autoComplete="off" />
      </label>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Note (optional)</span>
        <input className={styles.input} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Weekly payout" />
      </label>
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}
