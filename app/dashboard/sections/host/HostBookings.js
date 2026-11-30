"use client";
// Host panel: Bookings. Every paid booking on the host's cars, with filters. Each card: the car,
// pickup → return, the customer, how the car and documents change hands, the host's share and what
// the host can do now:
//   - the customer's name always; their phone and delivery address only from 2 hours before pickup
//     until the trip is completed (the server sends them only then)
//   - Enter pickup / return code (starts and ends the trip)
//   - before the trip: Ask to cancel, and Can't deliver for home deliveries (the team approves)
//   - once the trip has started: Raise a complaint
//   - cancelled bookings say who cancelled them; one the host cancelled (or a car they didn't hand
//     over) shows the 20% that comes off their next payout
import { useMemo, useState } from "react";
import Image from "next/image";
import { BadgeCheck, CalendarCheck, ChevronDown, Clock3, Flag, IdCard, KeyRound, Lock, MapPin, MessageSquareWarning, Ticket, Truck, XCircle } from "lucide-react";
import { formatDuration } from "@/lib/tripPrice";
import { Empty, Head, rupees, stamp } from "../../shared";
import { CANCELLED_BY, CallRenter, CodeSheet, REQUEST_STATUS, faceTime, initialsOf, pendingFor, when } from "./hostShared";
import { ComplaintSheet, RequestSheet } from "./HostSheets";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const FILTERS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const STATUS = {
  upcoming: { label: "Upcoming", cls: "chipUpcoming" },
  onTrip: { label: "On trip", cls: "chipOnTrip" },
  completed: { label: "Completed", cls: "chipCompleted" },
  cancelled: { label: "Cancelled", cls: "chipCancelled" },
};

export default function HostBookings({ data, filter, setFilter, onBack, onCodeDone, onRequest }) {
  const [codeFor, setCodeFor] = useState(null); // { booking, kind }
  const [askFor, setAskFor] = useState(null); // { kind, bookingId }
  const [complainFor, setComplainFor] = useState(null); // { bookingId }
  const all = data.bookings;

  const counts = useMemo(() => {
    const c = { upcoming: 0, completed: 0, cancelled: 0, all: all.length };
    for (const b of all) {
      if (b.status === "upcoming" || b.status === "onTrip") c.upcoming++;
      else if (c[b.status] !== undefined) c[b.status]++;
    }
    return c;
  }, [all]);

  // Upcoming: on trip first, then the soonest. Past: the latest first.
  const list = useMemo(() => {
    const inFilter = (b) => filter === "all" || b.status === filter || (filter === "upcoming" && b.status === "onTrip");
    const rank = { onTrip: 0, upcoming: 1, completed: 2, cancelled: 3 };
    return all
      .filter(inFilter)
      .sort((a, b) => rank[a.status] - rank[b.status] || (rank[a.status] <= 1 ? faceTime(a.start) - faceTime(b.start) : faceTime(b.start) - faceTime(a.start)));
  }, [all, filter]);

  const filters = FILTERS.filter((f) => f.key !== "cancelled" || counts.cancelled > 0);
  const can = { requests: true, complaints: true }; // always offered; the server says if it isn't switched on yet

  return (
    <section aria-labelledby="dash-title">
      <Head title="Bookings" lead="Every booking on your cars, with the customer and the handover." onBack={onBack} backLabel="Hosting" />

      <div className={styles.segment} role="tablist" aria-label="Filter bookings">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            className={`${styles.segBtn} ${filter === f.key ? styles.segActive : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
            <span className={styles.segCount}>{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty
          Icon={CalendarCheck}
          title={filter === "all" ? "No bookings yet" : `No ${filter} bookings`}
          text={filter === "upcoming" || filter === "all" ? "When a customer books one of your cars, it shows up here with everything you need for the handover." : "Bookings will show up here when you have some."}
        />
      ) : (
        <div className={styles.trips}>
          {list.map((b) => (
            <BookingCard
              key={b.id}
              b={b}
              can={can}
              requests={data.requests}
              onCode={(kind) => setCodeFor({ booking: b, kind })}
              onAsk={(kind) => setAskFor({ kind, bookingId: b.id })}
              onComplain={() => setComplainFor({ bookingId: b.id })}
            />
          ))}
        </div>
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
      <RequestSheet
        open={askFor}
        data={data}
        onClose={() => setAskFor(null)}
        onDone={(request) => {
          setAskFor(null);
          onRequest(request);
        }}
      />
      <ComplaintSheet open={complainFor} data={data} onClose={() => setComplainFor(null)} onDone={() => setComplainFor(null)} />
    </section>
  );
}

function BookingCard({ b, can, requests, onCode, onAsk, onComplain }) {
  const start = stamp(b.start);
  const end = stamp(b.end);
  const hours = b.hours || Math.round((faceTime(b.end) - faceTime(b.start)) / 36e5);
  const status = STATUS[b.status] || STATUS.upcoming;
  const active = b.status === "upcoming" || b.status === "onTrip";
  const delivery = b.handover === "delivery";
  const asked = {
    cancel: pendingFor(requests, "cancel_booking", { bookingId: b.id }),
    delivery: pendingFor(requests, "no_delivery", { bookingId: b.id }),
  };
  const notStarted = b.status === "upcoming" && !b.startedAt;
  const [open, setOpen] = useState(false); // phones: the details behind "View more"

  return (
    <article className={`${styles.trip} ${b.status === "cancelled" ? styles.tripCancelled : ""} ${open ? "" : hs.foldShut}`}>
      <div className={styles.tripMedia}>{b.image ? <Image src={b.image} alt={b.car} fill sizes="(max-width: 760px) 90vw, 260px" className={styles.tripImage} /> : null}</div>

      <div className={styles.tripBody}>
        <div className={styles.tripHead}>
          <div className={styles.tripName}>
            <h2 className={styles.tripTitle}>{b.car}</h2>
            <ul className={styles.specs}>
              <li>
                <Ticket size={14} strokeWidth={2} aria-hidden="true" />
                {b.code}
              </li>
              {b.plate && <li>{b.plate}</li>}
            </ul>
          </div>
          <span className={`${styles.chip} ${styles[status.cls]}`}>{b.status === "cancelled" && b.cancelledBy ? CANCELLED_BY[b.cancelledBy] : status.label}</span>
        </div>

        <div className={styles.timeline}>
          <div className={styles.stop}>
            <span className={styles.stopLabel}>Pickup</span>
            <span className={styles.stopDate}>{start ? start.date : "N/A"}</span>
            <span className={styles.stopTime}>{start ? start.time : ""}</span>
          </div>
          <div className={styles.track}>
            {hours > 0 && (
              <span className={styles.duration}>
                <Clock3 size={13} strokeWidth={2} aria-hidden="true" />
                {formatDuration(hours)}
              </span>
            )}
          </div>
          <div className={`${styles.stop} ${styles.stopEnd}`}>
            <span className={styles.stopLabel}>Return</span>
            <span className={styles.stopDate}>{end ? end.date : "N/A"}</span>
            <span className={styles.stopTime}>{end ? end.time : ""}</span>
          </div>
        </div>

        {/* The customer: name always, phone only around the trip */}
        <div className={`${hs.renter} ${active && b.renter.phone ? "" : hs.foldMore}`}>
          <span className={hs.renterAvatar} aria-hidden="true">
            {initialsOf(b.renter.name) || "C"}
          </span>
          <span className={hs.renterText}>
            <strong>{b.renter.name}</strong>
            <span>
              {b.renter.phone
                ? "Your customer"
                : b.status === "upcoming" && b.contactFrom
                  ? `Phone and address show from ${when(b.contactFrom)}`
                  : b.status === "cancelled"
                    ? "Booking cancelled"
                    : "Trip finished"}
            </span>
          </span>
          {active && b.renter.phone ? (
            <CallRenter phone={b.renter.phone} name={b.renter.name} />
          ) : (
            active && (
              <span className={hs.locked} title="Shown 2 hours before pickup">
                <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
              </span>
            )
          )}
        </div>

        {active && (
          <ul className={`${hs.facts} ${hs.foldMore}`}>
            <li>
              {delivery ? <Truck size={16} strokeWidth={2} aria-hidden="true" /> : <MapPin size={16} strokeWidth={2} aria-hidden="true" />}
              <span>
                {delivery ? (
                  <>
                    <strong>Home delivery</strong>
                    {b.deliverTo ? `Deliver to ${b.deliverTo}. They return it to you.` : "The address shows 2 hours before pickup. The customer returns the car to you."}
                  </>
                ) : (
                  <>
                    <strong>Pickup from you</strong>
                    The customer collects the car at your address and returns it there.
                  </>
                )}
              </span>
            </li>
            <li>
              {b.docCheck === "digilocker" ? <BadgeCheck size={16} strokeWidth={2} aria-hidden="true" /> : <IdCard size={16} strokeWidth={2} aria-hidden="true" />}
              <span>
                {b.docCheck === "digilocker" ? (
                  <>
                    <strong>Licence verified on DigiLocker</strong>
                    Check it matches the person collecting the car.
                  </>
                ) : (
                  <>
                    <strong>Check documents at handover</strong>
                    See the original driving licence and Aadhaar before you hand over the keys.
                  </>
                )}
              </span>
            </li>
          </ul>
        )}

        {(asked.cancel || asked.delivery) && (
          <p className={`${hs.asked} ${hs.foldMore}`}>
            <Clock3 size={15} strokeWidth={2.2} aria-hidden="true" />
            {asked.cancel ? "You've asked to cancel this booking." : "You've told the team you can't deliver."} {REQUEST_STATUS.pending.label}.
          </p>
        )}

        <div className={hs.bookFoot}>
          <div className={styles.total}>
            <span>{b.status === "cancelled" ? (b.deducted ? "Off your next payout" : "Cancelled") : b.status === "completed" ? "You earned" : "You'll earn"}</span>
            <strong className={b.deducted ? hs.minusText : ""}>{b.status === "cancelled" ? (b.deducted ? `− ${rupees(b.deducted)}` : rupees(0)) : rupees(b.share)}</strong>
          </div>
          {b.rental > 0 && b.status !== "cancelled" && <span className={`${hs.ofRental} ${hs.foldMore}`}>of {rupees(b.rental)} car rental</span>}
          {b.deducted > 0 && <span className={`${hs.ofRental} ${hs.foldMore}`}>20% of the {rupees(b.total)} booking</span>}
          <div className={styles.actions}>
            {notStarted && can.requests && !asked.cancel && (
              <button type="button" className={`${styles.btnSm} ${styles.btnLine} ${hs.foldMore}`} onClick={() => onAsk("cancel_booking")}>
                <XCircle size={15} strokeWidth={2} aria-hidden="true" />
                Ask to cancel
              </button>
            )}
            {notStarted && delivery && can.requests && !asked.delivery && (
              <button type="button" className={`${styles.btnSm} ${styles.btnLine} ${hs.foldMore}`} onClick={() => onAsk("no_delivery")}>
                <Truck size={15} strokeWidth={2} aria-hidden="true" />
                Can&apos;t deliver
              </button>
            )}
            {(b.status === "onTrip" || b.status === "completed") && can.complaints && (
              <button type="button" className={`${styles.btnSm} ${styles.btnLine} ${hs.foldMore}`} onClick={onComplain}>
                <MessageSquareWarning size={15} strokeWidth={2} aria-hidden="true" />
                Raise a complaint
              </button>
            )}
            {b.next === "pickup" && (
              <button type="button" className={`${styles.btnSm} ${styles.btnDark}`} onClick={() => onCode("pickup")}>
                <KeyRound size={15} strokeWidth={2} aria-hidden="true" />
                Enter pickup code
              </button>
            )}
            {b.next === "return" && (
              <button type="button" className={`${styles.btnSm} ${styles.btnDark}`} onClick={() => onCode("return")}>
                <Flag size={15} strokeWidth={2} aria-hidden="true" />
                Enter return code
              </button>
            )}
          </div>
        </div>

        {/* phones only: the customer, handover notes and other buttons open here */}
        <button type="button" className={hs.foldToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "View less" : "View more"}
          <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
