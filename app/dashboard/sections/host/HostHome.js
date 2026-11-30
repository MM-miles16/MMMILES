"use client";
// Host panel: Overview. Four tiles (upcoming bookings, on trip now, cars live, next payout),
// requests still waiting for the team, the next pickups and returns (with Enter code when it's due)
// and the host's cars. The team's updates are in the bell (HostBell), not on this page.
import { useMemo, useState } from "react";
import Image from "next/image";
import { CarFront, ChevronRight, ClipboardCheck, Flag, KeyRound, MapPinned, Power, Truck, Wrench, XCircle } from "lucide-react";
import { Head, rupees } from "../../shared";
import { CodeSheet, faceTime, nowFace, REQUEST_LABEL, useHostApi } from "./hostShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const SOON = 3;
const WAIT_ROWS = 3;
const KIND_ICON = { cancel_booking: XCircle, no_delivery: Truck, change_address: MapPinned, maintenance: Wrench, go_live: Power };

// The day column of the schedule: "Today", "Tomorrow", or "Thu 3 Dec" (face-value times)
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayLabel(ms, now) {
  const key = (t) => new Date(t).toISOString().slice(0, 10);
  if (key(ms) === key(now)) return "Today";
  if (key(ms) === key(now + 864e5)) return "Tomorrow";
  const d = new Date(ms);
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}
function clock(ms) {
  const d = new Date(ms);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
}
// "in 45 min", "in 5 hours", "in 3 days", or "45 min late" once it's past
function countdown(ms, now) {
  const mins = Math.round((ms - now) / 60000);
  const span = (m) => (m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} hour${Math.round(m / 60) > 1 ? "s" : ""}` : `${Math.round(m / 1440)} day${Math.round(m / 1440) > 1 ? "s" : ""}`);
  if (Math.abs(mins) < 1) return "now";
  return mins > 0 ? `in ${span(mins)}` : `${span(-mins)} late`;
}

const HANDOVER_KIND = {
  pickup: { label: "Pickup", Icon: KeyRound },
  delivery: { label: "Delivery", Icon: Truck },
  return: { label: "Return", Icon: Flag },
};

// "just now", "40 min ago", "3 hours ago", "2 days ago"
function ago(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (!iso || isNaN(mins)) return "";
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

export default function HostHome({ data, sums, onBack, go, onCodeDone }) {
  const [codeFor, setCodeFor] = useState(null);

  // Next handovers: on trip (the return), then upcoming pickups, soonest first
  const next = useMemo(() => {
    const at = (b) => (b.status === "onTrip" ? faceTime(b.end) : faceTime(b.start));
    return data.bookings
      .filter((b) => b.status === "onTrip" || b.status === "upcoming")
      .sort((a, b) => Boolean(b.next) - Boolean(a.next) || at(a) - at(b))
      .slice(0, SOON);
  }, [data.bookings]);

  const today = nowFace();
  const payouts = useHostApi("/api/dashboard/host/payouts", data);
  // Requests the team hasn't answered, the newest first
  const waiting = (data.requests || []).filter((r) => r.status === "pending").sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const bookingsById = new Map(data.bookings.map((b) => [String(b.id), b]));
  const carsById = new Map(data.cars.map((c) => [String(c.id), c]));
  // What a waiting request is about: the booking (code and car) or the car
  const about = (r) => {
    const b = bookingsById.get(String(r.bookingId));
    if (b) return `${b.code} · ${b.car}`;
    if (r.details?.bookingCode) return r.details.bookingCode;
    const c = carsById.get(String(r.carId));
    return c ? [c.name, c.plate].filter(Boolean).join(" · ") : "";
  };

  const tiles = [
    { key: "upcoming", value: sums.upcoming, label: "Upcoming bookings", to: "host-bookings" },
    { key: "onTrip", value: sums.onTrip, label: "On trip now", to: "host-bookings" },
    { key: "live", value: `${sums.live}${data.cars.length ? ` of ${data.cars.length}` : ""}`, label: "Cars live", to: "host-cars" },
    { key: "payout", value: payouts.data ? rupees(payouts.data.summary.next) : rupees(0), label: "Next payout", to: "host-payouts", hot: true, loading: !payouts.data && payouts.status === "loading" },
  ];

  return (
    <section aria-labelledby="dash-title">
      <Head title="Overview" lead="Your cars, bookings and earnings in one place." onBack={onBack} backLabel="Hosting" />

      <div className={`${styles.tiles} ${hs.tiles4}`}>
        {tiles.map((t) => (
          <button key={t.key} type="button" className={`${styles.tile} ${styles.tileLink} ${t.hot ? styles.tileHot : ""}`} onClick={() => go(t.to, t.key === "upcoming" || t.key === "onTrip" ? "upcoming" : undefined)}>
            <span className={`${styles.tileValue} ${t.loading ? hs.tileLoading : ""}`}>{t.value}</span>
            <span className={styles.tileLabel}>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ── Requests the team hasn't answered yet ── */}
      {waiting.length > 0 && (
        <section className={hs.wait} aria-labelledby="wait-title">
          <div className={hs.waitHead}>
            <span className={hs.waitIcon} aria-hidden="true">
              <ClipboardCheck size={20} strokeWidth={2} />
              <span className={hs.waitCount}>{waiting.length}</span>
            </span>
            <span className={hs.waitText}>
              <strong id="wait-title">
                {waiting.length === 1 ? "1 request is with the team" : `${waiting.length} requests are with the team`}
              </strong>
              <span>Their answer shows in Approvals.</span>
            </span>
            <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => go("host-approvals")}>
              Open Approvals
            </button>
          </div>
          <ul className={hs.waitRows}>
            {waiting.slice(0, WAIT_ROWS).map((r) => {
              const Icon = KIND_ICON[r.kind] || ClipboardCheck;
              return (
                <li key={r.id}>
                  <button type="button" className={hs.waitRow} onClick={() => go("host-approvals")}>
                    <span className={hs.waitRowIcon} aria-hidden="true">
                      <Icon size={16} strokeWidth={2} />
                    </span>
                    <span className={hs.waitRowText}>
                      <strong>{REQUEST_LABEL[r.kind]}</strong>
                      <span>{[about(r), r.createdAt ? `asked ${ago(r.createdAt)}` : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className={`${styles.chip} ${styles.chipUpcoming} ${hs.waitChip}`}>Waiting</span>
                    <ChevronRight size={16} strokeWidth={2} className={hs.waitChev} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          {waiting.length > WAIT_ROWS && (
            <button type="button" className={hs.waitMore} onClick={() => go("host-approvals")}>
              {waiting.length - WAIT_ROWS} more waiting
            </button>
          )}
        </section>
      )}

      {/* ── Next pickups and returns ── */}
      <div className={hs.rowHead}>
        <h2 className={styles.subhead}>Next handovers</h2>
        {sums.active > SOON && (
          <button type="button" className={hs.seeAll} onClick={() => go("host-bookings", "upcoming")}>
            All {sums.active}
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {next.length === 0 ? (
        <p className={hs.quiet}>No pickups or returns coming up. New bookings show up here.</p>
      ) : (
        <div className={hs.sched}>
          <table className={hs.schedTable}>
            <caption className={styles.srOnly}>Next pickups and returns</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Car</th>
                <th scope="col">Customer</th>
                <th scope="col">Handover</th>
                <th scope="col">
                  <span className={styles.srOnly}>Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {next.map((b) => {
                const back = b.status === "onTrip";
                const at = faceTime(back ? b.end : b.start);
                const kind = HANDOVER_KIND[back ? "return" : b.handover === "delivery" ? "delivery" : "pickup"];
                const KindIcon = kind.Icon;
                return (
                  <tr key={b.id}>
                    <td className={hs.schedWhen}>
                      <strong>
                        {dayLabel(at, today)}, {clock(at)}
                      </strong>
                      <span>{countdown(at, today)}</span>
                    </td>
                    <td>
                      <span className={hs.schedCar}>
                        <span className={hs.schedThumb}>{b.image ? <Image src={b.image} alt="" fill sizes="64px" className={hs.thumbImage} /> : <CarFront size={18} strokeWidth={1.8} aria-hidden="true" />}</span>
                        <span className={hs.schedCarText}>
                          <strong>{b.car}</strong>
                          {b.plate && <span>{b.plate}</span>}
                        </span>
                      </span>
                    </td>
                    <td className={hs.schedWho}>
                      <span className={hs.schedLabel}>Customer</span>
                      {b.renter.name}
                    </td>
                    <td className={hs.schedKind}>
                      <span className={hs.schedLabel}>Handover</span>
                      <span className={hs.schedKindText}>
                        <KindIcon size={15} strokeWidth={2} aria-hidden="true" />
                        {kind.label}
                      </span>
                    </td>
                    <td className={hs.schedAct}>
                      {b.next ? (
                        <button type="button" className={`${styles.btnSm} ${styles.btnDark}`} onClick={() => setCodeFor({ booking: b, kind: b.next })}>
                          {b.next === "pickup" ? "Enter pickup code" : "Enter return code"}
                        </button>
                      ) : (
                        <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => go("host-bookings", "upcoming")}>
                          View booking
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Cars ── */}
      <div className={hs.rowHead}>
        <h2 className={styles.subhead}>Your cars</h2>
        {data.cars.length > 0 && (
          <button type="button" className={hs.seeAll} onClick={() => go("host-cars")}>
            Manage
            <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {data.cars.length === 0 ? (
        <p className={hs.quiet}>Cars listed on MM Miles with your number show up here.</p>
      ) : (
        <ul className={hs.carStrip}>
          {data.cars.map((c) => (
            <li key={c.id}>
              <button type="button" className={hs.carMini} onClick={() => go("host-cars")}>
                <span className={hs.carMiniMedia}>{c.image ? <Image src={c.image} alt="" fill sizes="200px" className={hs.carImage} /> : <CarFront size={28} strokeWidth={1.6} aria-hidden="true" />}</span>
                <span className={hs.carMiniText}>
                  <strong>{c.name}</strong>
                  <span>{c.plate || c.city || ""}</span>
                </span>
                <span className={`${styles.chip} ${c.live ? styles.chipPaid : styles.chipMuted}`}>{c.live ? "Live" : "Not live"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <CodeSheet
        booking={codeFor?.booking || null}
        kind={codeFor?.kind || "pickup"}
        sample={data.sample}
        onClose={() => setCodeFor(null)}
        onDone={(id, status) => {
          setCodeFor(null);
          onCodeDone(id, status);
        }}
      />
    </section>
  );
}
