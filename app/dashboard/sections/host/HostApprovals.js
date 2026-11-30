"use client";
// Host panel: Approvals. Things the host asks the MM Miles team before doing them:
//   cancel a booking (once it's cancelled, 20% of the booking comes off the next payout; if the
//   request is rejected the booking stays), can't deliver a home delivery, change a car's address,
//   maintenance on booked dates, putting a car that isn't live back on the site.
// "New request" opens a short chooser, then the form (HostSheets RequestSheet). Each request shows
// what was asked, the team's answer and note, and can be withdrawn while it's waiting.
import { useState } from "react";
import { ChevronRight, ClipboardCheck, MapPinned, Truck, XCircle } from "lucide-react";
import { day, Empty, Head, MoreText, rupees, Sheet } from "../../shared";
import { REQUEST_LABEL, REQUEST_STATUS, hostSend, when } from "./hostShared";
import { RequestSheet } from "./HostSheets";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const KINDS = [
  { kind: "cancel_booking", Icon: XCircle, text: "You can't give the car for a booking" },
  { kind: "no_delivery", Icon: Truck, text: "You can't take a booking to the customer" },
  { kind: "change_address", Icon: MapPinned, text: "The car is now collected somewhere else" },
];
const ICON = Object.fromEntries(KINDS.map((k) => [k.kind, k.Icon]));

const FILTERS = [
  { key: "pending", label: "Waiting", test: (r) => r.status === "pending" },
  { key: "answered", label: "Answered", test: (r) => r.status !== "pending" },
  { key: "all", label: "All", test: () => true },
];

export default function HostApprovals({ data, onBack, onRequest, onRequestsChange }) {
  const [choosing, setChoosing] = useState(false);
  const [askFor, setAskFor] = useState(null);
  const [filter, setFilter] = useState("pending");
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(""); // a withdraw that didn't work
  const requests = data.requests || [];
  const waiting = requests.filter((r) => r.status === "pending").length;
  const active = waiting || filter !== "pending" ? filter : "all";
  const list = requests.filter(FILTERS.find((f) => f.key === active).test);
  const cars = new Map(data.cars.map((c) => [String(c.id), c]));

  const withdraw = async (r) => {
    setBusy(r.id);
    try {
      const { request } = data.sample ? { request: { ...r, status: "withdrawn" } } : await hostSend("/api/dashboard/host/requests", "PATCH", { id: r.id, action: "withdraw" });
      onRequestsChange(requests.map((x) => (x.id === r.id ? request : x)));
      setNotice("");
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="dash-title">
      <Head
        title="Approvals"
        lead="Ask the team before you cancel a booking, skip a delivery, move your car or service it on booked dates."
        onBack={onBack}
        backLabel="Hosting"
        action={
          <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setChoosing(true)}>
            New request
          </button>
        }
      />

      {notice && (
        <div className={styles.notice} role="alert">
          <span>{notice}</span>
          <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setNotice("")}>
            OK
          </button>
        </div>
      )}

      {requests.length > 0 && (
        <div className={styles.segment} role="tablist" aria-label="Filter requests">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={active === f.key} className={`${styles.segBtn} ${active === f.key ? styles.segActive : ""}`} onClick={() => setFilter(f.key)}>
              {f.label}
              <span className={styles.segCount}>{requests.filter(f.test).length}</span>
            </button>
          ))}
        </div>
      )}

      {requests.length === 0 ? (
        <Empty Icon={ClipboardCheck} title="No requests yet" text="Need to cancel a booking or take your car in for a service on booked dates? Ask here and the team will reply." />
      ) : (
        <div className={hs.requests}>
          {list.map((r) => {
            const Icon = ICON[r.kind] || ClipboardCheck;
            const st = REQUEST_STATUS[r.status] || REQUEST_STATUS.pending;
            const car = cars.get(String(r.carId));
            const d = r.details || {};
            return (
              <article key={r.id} className={hs.request}>
                <span className={`${styles.updateIcon} ${r.status === "rejected" ? hs.iconBad : ""}`} aria-hidden="true">
                  <Icon size={19} strokeWidth={2} />
                </span>
                <div className={hs.requestBody}>
                  <div className={hs.requestHead}>
                    <h2 className={styles.updateTitle}>
                      {REQUEST_LABEL[r.kind]}
                      {d.bookingCode ? ` · ${d.bookingCode}` : car ? ` · ${car.name}` : ""}
                    </h2>
                    <span className={`${styles.chip} ${styles[st.cls]}`}>{st.label}</span>
                  </div>
                  <dl className={hs.requestFacts}>
                    {d.reason && (
                      <div>
                        <dt>Reason</dt>
                        <dd>{d.reason}</dd>
                      </div>
                    )}
                    {d.address && (
                      <div>
                        <dt>New address</dt>
                        <dd>{d.address}</dd>
                      </div>
                    )}
                    {d.lat != null && d.lng != null && (
                      <div>
                        <dt>Location</dt>
                        <dd>
                          <a href={`https://www.google.com/maps?q=${d.lat},${d.lng}`} target="_blank" rel="noopener noreferrer" className={hs.fleetLink}>
                            Open in Google Maps
                          </a>
                        </dd>
                      </div>
                    )}
                    {d.start && (
                      <div>
                        <dt>{r.kind === "maintenance" ? "Dates" : "Trip"}</dt>
                        {/* two lines, never broken inside a date: the start, then "to" the end */}
                        <dd className={hs.factRange}>
                          <span>{when(d.start)}</span>
                          <span>to {when(d.end)}</span>
                        </dd>
                      </div>
                    )}
                    {d.bookings?.length > 0 && (
                      <div>
                        <dt>Booked then</dt>
                        <dd>{d.bookings.join(", ")}</dd>
                      </div>
                    )}
                    {d.note && (
                      <div>
                        <dt>Your note</dt>
                        <dd>{d.note}</dd>
                      </div>
                    )}
                  </dl>
                  {r.teamNote && (
                    <MoreText className={hs.teamNote}>
                      <strong>From the team:</strong> {r.teamNote}
                    </MoreText>
                  )}
                  {r.kind === "cancel_booking" && d.penalty > 0 && r.status === "pending" && (
                    <p className={hs.requestWarn}>If it&apos;s cancelled, {rupees(d.penalty)} (20% of the booking) comes off your next payout.</p>
                  )}
                  {r.kind === "cancel_booking" && d.penalty > 0 && r.status === "approved" && (
                    <p className={hs.requestWarn}>Cancelled. {rupees(d.penalty)} (20% of the booking) comes off your next payout.</p>
                  )}
                  {r.kind === "cancel_booking" && d.penalty > 0 && r.status === "rejected" && (
                    <p className={hs.requestWarn}>The booking stays. If you don&apos;t hand over the car, {rupees(d.penalty)} comes off your next payout.</p>
                  )}
                  <div className={hs.requestFoot}>
                    <span className={styles.updateDate}>
                      Asked {day(r.createdAt)}
                      {r.decidedAt && r.status !== "withdrawn" ? ` · Answered ${day(r.decidedAt)}` : ""}
                    </span>
                    {r.status === "pending" && (
                      <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => withdraw(r)} disabled={busy === r.id}>
                        Withdraw
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Which request */}
      {/* Which request: one plain list, a row each (muted icon, name, one line, arrow) */}
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="What do you need?" className={hs.tsSheet}>
        <ul className={hs.kinds}>
          {KINDS.map(({ kind, Icon, text }) => (
            <li key={kind}>
              <button
                type="button"
                className={hs.kind}
                onClick={() => {
                  setChoosing(false);
                  setAskFor({ kind });
                }}
              >
                <Icon size={18} strokeWidth={1.8} className={hs.kindIcon} aria-hidden="true" />
                <span className={hs.kindText}>
                  <strong>{REQUEST_LABEL[kind]}</strong>
                  <span>{text}</span>
                </span>
                <ChevronRight size={17} strokeWidth={2} className={hs.kindGo} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <RequestSheet
        open={askFor}
        data={data}
        onClose={() => setAskFor(null)}
        onDone={(request) => {
          setAskFor(null);
          setFilter("pending");
          onRequest(request);
        }}
      />
    </section>
  );
}
