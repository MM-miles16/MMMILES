"use client";
// Host panel: Payouts — money from MM Miles to the host (not what customers paid).
//   - tiles: next payout, from upcoming trips, transferred so far
//   - a column chart of the host's share for the last 6 months (one series, so no legend; hover or
//     focus a column for its value) with the same months as a table
//   - where payouts go: the host's UPI ID (add or change it)
//   - payment history with filters: each booking's share (Upcoming → Ready to transfer →
//     Transferred; cancelled ones earn nothing), 20% deductions for bookings the host cancelled
//     (or cars they didn't hand over) and ₹500 referral bonuses
//   - the transfers the team has made
// The list comes from /api/dashboard/host/payouts; the chart from the bookings already loaded.
import { useMemo, useState } from "react";
import { ArrowDownLeft, Gift, Landmark, ReceiptText, TriangleAlert, Wallet } from "lucide-react";
import { day, Head, rupees, SkeletonRows } from "../../shared";
import { CANCELLED_BY, faceTime, monthKey, monthName, nowFace, useHostApi, when } from "./hostShared";
import { UpiSheet } from "./HostAddCar";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const MONTHS = 6;
const PAGE = 12;

const ITEM_STATUS = {
  upcoming: { label: "Upcoming", cls: "chipUpcoming" },
  ready: { label: "Ready to transfer", cls: "chipPaid" },
  transferred: { label: "Transferred", cls: "chipCompleted" },
  cancelled: { label: "Cancelled", cls: "chipCancelled" },
  pending: { label: "From next payout", cls: "chipCancelled" },
  deducted: { label: "Deducted", cls: "chipCompleted" },
};

const FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "ready", label: "Ready", test: (i) => i.status === "ready" },
  { key: "upcoming", label: "Upcoming", test: (i) => i.status === "upcoming" },
  { key: "transferred", label: "Transferred", test: (i) => i.status === "transferred" || i.status === "deducted" },
  { key: "deductions", label: "Deductions", test: (i) => i.kind === "penalty" },
];

// The top of the axis: 4 clean steps just above the best month (0 / 3K / 6K / 9K / 12K …)
function niceMax(v) {
  if (v <= 0) return 4000;
  const p = 10 ** Math.floor(Math.log10(v / 4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((s) => s * 4 >= v) || 10 * p;
  return step * 4;
}
const compact = (n) => (n >= 1e5 ? `${+(n / 1e5).toFixed(1)}L` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n));
const signed = (n) => (n < 0 ? `− ${rupees(-n)}` : rupees(n));

export default function HostPayouts({ data, onBack, onUpiChange }) {
  const api = useHostApi("/api/dashboard/host/payouts", data);
  const [upiOpen, setUpiOpen] = useState(false);
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const pct = Math.round((data.shareRate || 0.8) * 100);

  const payouts = api.data;
  const items = payouts?.items || [];
  const filters = FILTERS.filter((f) => f.key === "all" || items.some(f.test));
  const list = items.filter((FILTERS.find((f) => f.key === filter) || FILTERS[0]).test);

  return (
    <section aria-labelledby="dash-title">
      <Head title="Payouts" lead={`What MM Miles pays you: ${pct}% of the car rental on every completed trip.`} onBack={onBack} backLabel="Hosting" />

      {api.status === "loading" && <SkeletonRows count={2} height={96} />}
      {api.status === "error" && (
        <div className={styles.notice} role="alert">
          <span>We couldn&apos;t load your payouts right now.</span>
          <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={api.reload}>
            Try again
          </button>
        </div>
      )}

      {payouts && (
        <div className={`${styles.tiles} ${hs.tiles3}`}>
          <div className={`${styles.tile} ${styles.tileHot}`}>
            <span className={styles.tileValue}>{rupees(payouts.summary.next)}</span>
            <span className={styles.tileLabel}>Next payout</span>
          </div>
          <div className={styles.tile}>
            <span className={styles.tileValue}>{rupees(payouts.summary.upcoming)}</span>
            <span className={styles.tileLabel}>From upcoming trips</span>
          </div>
          <div className={styles.tile}>
            <span className={styles.tileValue}>{rupees(payouts.summary.transferred)}</span>
            <span className={styles.tileLabel}>Transferred so far</span>
          </div>
        </div>
      )}

      <UpiCard upiId={data.host.upiId} onEdit={() => setUpiOpen(true)} />

      <ShareChart bookings={data.bookings} />

      {/* ── Payment history ── */}
      {payouts && (
        <>
          <h2 className={styles.subhead}>Payment history</h2>
          {items.length === 0 ? (
            <p className={hs.quiet}>Your payouts show up here after your first booking.</p>
          ) : (
            <>
              <div className={styles.segment} role="tablist" aria-label="Filter payment history">
                {filters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === f.key}
                    className={`${styles.segBtn} ${filter === f.key ? styles.segActive : ""}`}
                    onClick={() => {
                      setFilter(f.key);
                      setShown(PAGE);
                    }}
                  >
                    {f.label}
                    <span className={styles.segCount}>{items.filter(f.test).length}</span>
                  </button>
                ))}
              </div>
              <ul className={hs.ledger}>
                {list.slice(0, shown).map((i) => (
                  <LedgerRow key={i.id} item={i} />
                ))}
              </ul>
              {list.length > shown && (
                <button type="button" className={`${styles.btn} ${styles.btnLine} ${hs.more}`} onClick={() => setShown((n) => n + PAGE)}>
                  Show more
                </button>
              )}
            </>
          )}

          {payouts.transfers?.length > 0 && (
            <>
              <h2 className={styles.subhead}>Transfers from MM Miles</h2>
              <ul className={hs.ledger}>
                {payouts.transfers.map((t) => (
                  <li key={t.id} className={hs.ledgerRow}>
                    <span className={hs.ledgerMain}>
                      <strong>
                        <Landmark size={15} strokeWidth={2} aria-hidden="true" className={hs.ledgerIcon} />
                        {day(t.paidAt)}
                      </strong>
                      <span>
                        {t.count ? `${t.count} trip${t.count > 1 ? "s" : ""}` : "Payout"}
                        {t.reference ? ` · Ref ${t.reference}` : ""}
                      </span>
                    </span>
                    <span />
                    <span className={hs.ledgerAmount}>
                      <strong>{rupees(t.amount)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <p className={hs.note}>
        Your share is {pct}% of the car rental, the price before GST, insurance and the convenience fee. A trip&apos;s share is ready to transfer once the trip is completed, and the
        MM Miles team sends it to you. If you cancel a booking or don&apos;t hand over the car, 20% of that booking comes off your next payout.
      </p>

      <UpiSheet
        open={upiOpen}
        current={data.host.upiId}
        sample={data.sample}
        onClose={() => setUpiOpen(false)}
        onDone={(upiId) => {
          setUpiOpen(false);
          onUpiChange(upiId);
        }}
      />
    </section>
  );
}

// Where payouts go
export function UpiCard({ upiId, onEdit }) {
  return (
    <div className={`${hs.upi} ${upiId ? "" : hs.upiMissing}`}>
      <span className={`${styles.updateIcon} ${upiId ? "" : hs.iconWarn}`} aria-hidden="true">
        <Wallet size={19} strokeWidth={2} />
      </span>
      <span className={hs.upiText}>
        <strong>{upiId ? "Payouts go to" : "Add your UPI ID to get paid"}</strong>
        <span>{upiId || "The team sends your payouts to this UPI ID."}</span>
      </span>
      <button type="button" className={`${styles.btnSm} ${upiId ? styles.btnLine : styles.btnDark}`} onClick={onEdit}>
        {upiId ? "Change" : "Add UPI ID"}
      </button>
    </div>
  );
}

function LedgerRow({ item: i }) {
  const st = ITEM_STATUS[i.status] || ITEM_STATUS.upcoming;
  let title;
  let meta;
  let Icon = ReceiptText;
  if (i.kind === "penalty") {
    Icon = TriangleAlert;
    title = `Booking you cancelled${i.car ? `: ${i.car}` : ""}`;
    meta = `20% of booking ${i.code || ""}`.trim();
  } else if (i.kind === "bonus") {
    Icon = Gift;
    title = `Referral bonus: ${i.name}`;
    meta = "Their car finished its first trip";
  } else {
    title = i.car;
    meta = i.status === "cancelled" ? `${i.code} · ${CANCELLED_BY[i.cancelledBy] || "Cancelled"}` : `${i.code} · ${i.status === "upcoming" ? "Trip on" : "Trip ended"} ${when(i.date)}`;
  }
  return (
    <li className={hs.ledgerRow}>
      <span className={hs.ledgerMain}>
        <strong>
          <Icon size={15} strokeWidth={2} aria-hidden="true" className={hs.ledgerIcon} />
          {title}
        </strong>
        <span>
          {meta}
          {i.transfer?.paidAt ? ` · ${i.kind === "penalty" ? "Deducted" : "Paid"} ${day(i.transfer.paidAt)}` : ""}
          {i.transfer?.reference ? ` · Ref ${i.transfer.reference}` : ""}
        </span>
      </span>
      <span className={`${styles.chip} ${hs.ledgerChip} ${styles[st.cls]} ${i.status === "transferred" || i.status === "deducted" ? hs.ledgerDone : ""}`}>{st.label}</span>
      <span className={`${hs.ledgerAmount} ${i.amount < 0 ? hs.minus : ""}`}>
        <strong>
          {i.kind === "bonus" && <ArrowDownLeft size={14} strokeWidth={2.4} aria-hidden="true" />}
          {i.status === "cancelled" ? rupees(0) : signed(i.amount)}
        </strong>
        {i.kind === "booking" && i.rental > 0 && i.status !== "cancelled" && <span>of {rupees(i.rental)}</span>}
      </span>
    </li>
  );
}

// The host's share by month for the last 6 months (trips that happened: completed or on trip)
function ShareChart({ bookings }) {
  const [hover, setHover] = useState(null);
  const months = useMemo(() => {
    const now = new Date(nowFace());
    const keys = Array.from({ length: MONTHS }, (_, i) => monthKey(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1 - i), 1)));
    const m = new Map(keys.map((k) => [k, { key: k, share: 0, rental: 0, trips: 0 }]));
    for (const b of bookings) {
      if (b.status !== "completed" && b.status !== "onTrip") continue;
      const row = m.get(monthKey(faceTime(b.start)));
      if (!row) continue;
      row.share += b.share;
      row.rental += b.rental;
      row.trips++;
    }
    return keys.map((k) => m.get(k));
  }, [bookings]);

  const top = niceMax(Math.max(...months.map((r) => r.share)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);
  const best = months.reduce((a, r) => (r.share > (a?.share || 0) ? r : a), null);

  return (
    <figure className={hs.chartCard}>
      <figcaption className={hs.chartHead}>
        <span className={hs.chartTitle}>Your share by month</span>
        <span className={hs.chartSub}>Last {MONTHS} months, by trip start</span>
      </figcaption>
      <div className={hs.chart} onMouseLeave={() => setHover(null)}>
        <div className={hs.chartGrid} aria-hidden="true">
          {ticks
            .slice()
            .reverse()
            .map((t) => (
              <span key={t} className={hs.gridLine}>
                <span className={hs.gridLabel}>{t ? `₹${compact(t)}` : "0"}</span>
              </span>
            ))}
        </div>
        <ol className={hs.cols}>
          {months.map((r) => {
            const h = r.share ? Math.max(2, (r.share / top) * 100) : 0;
            const on = hover === r.key;
            return (
              <li
                key={r.key}
                className={`${hs.col} ${on ? hs.colOn : ""}`}
                tabIndex={0}
                aria-label={`${monthName(r.key, true)}: ${rupees(r.share)} from ${r.trips} trip${r.trips === 1 ? "" : "s"}`}
                onMouseEnter={() => setHover(r.key)}
                onFocus={() => setHover(r.key)}
                onBlur={() => setHover(null)}
              >
                <span className={hs.colTrack}>
                  {r.share > 0 && best?.key === r.key && !on && (
                    <span className={hs.colValue} style={{ bottom: `${h}%` }}>
                      ₹{compact(r.share)}
                    </span>
                  )}
                  <span className={hs.colBar} style={{ height: `${h}%` }} />
                  {on && (
                    <span className={hs.tip} style={{ bottom: `${h}%` }} role="tooltip">
                      <strong>{rupees(r.share)}</strong>
                      <span>
                        {monthName(r.key, true)} · {r.trips} trip{r.trips === 1 ? "" : "s"}
                      </span>
                    </span>
                  )}
                </span>
                <span className={hs.colLabel}>{monthName(r.key)}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <table className={hs.monthTable}>
        <caption className={styles.srOnly}>Your share by month</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Trips</th>
            <th scope="col">Car rental</th>
            <th scope="col">Your share</th>
          </tr>
        </thead>
        <tbody>
          {months
            .slice()
            .reverse()
            .map((r) => (
              <tr key={r.key}>
                <th scope="row">{monthName(r.key, true)}</th>
                <td>{r.trips}</td>
                <td>{rupees(r.rental)}</td>
                <td>{rupees(r.share)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </figure>
  );
}
