"use client";
// Shared pieces for the Host panel: sums for the tiles, time labels, labels for requests and
// complaints, lazy section data (useHostApi), the customer's call button and the handover-code
// sheet. The other forms (pause, approval request, complaint) are in HostSheets.js.
// Booking times are stored at face value (the Indian clock time written as UTC), so they're read
// with the UTC getters and "now" is shifted the same way.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, CircleAlert, Phone } from "lucide-react";
import { authHeaders, MO, rupees, Sheet, stamp, useApi } from "../../shared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

export const HOST_HELPLINE = "8660506570";
export const helplineText = `+91 ${HOST_HELPLINE.slice(0, 5)} ${HOST_HELPLINE.slice(5)}`;

const IST_MS = 330 * 60000;
export const nowFace = () => Date.now() + IST_MS;
export const faceTime = (iso) => new Date(iso).getTime() || 0;

// "2026-11" for a face-value time
export const monthKey = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
export const monthName = (key, long = false) => {
  const [y, m] = key.split("-").map(Number);
  return long ? `${MO[m - 1]} ${y}` : MO[m - 1];
};

// "Sat 29 Nov, 10 AM"
export function when(iso) {
  const s = stamp(iso);
  return s ? `${s.date}, ${s.time}` : "";
}

// Counts and sums for the tiles (cancelled bookings earn nothing)
export function hostSums(data) {
  const list = data?.bookings || [];
  const thisMonth = monthKey(nowFace());
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);
  const today = day(nowFace());
  const c = { upcoming: 0, onTrip: 0, completed: 0, cancelled: 0, earned: 0, month: 0, coming: 0, due: 0, today: 0 };
  for (const b of list) {
    c[b.status] = (c[b.status] || 0) + 1;
    if (b.next) c.due++;
    // pickups and returns that happen today
    if ((b.status === "upcoming" && day(faceTime(b.start)) === today) || (b.status === "onTrip" && day(faceTime(b.end)) === today)) c.today++;
    if (b.status === "completed") c.earned += b.share;
    if (b.status === "upcoming") c.coming += b.share;
    if ((b.status === "completed" || b.status === "onTrip") && monthKey(faceTime(b.start)) === thisMonth) c.month += b.share;
  }
  c.active = c.upcoming + c.onTrip;
  c.live = (data?.cars || []).filter((car) => car.live).length;
  return c;
}

export const initialsOf = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

// Call the renter: phones dial straight away, computers show the number
export function CallRenter({ phone, name }) {
  const [shown, setShown] = useState(false);
  if (!phone) return null;
  const pretty = String(phone).replace(/\D/g, "").slice(-10);
  const tel = `tel:+91${pretty}`;
  const call = (e) => {
    if (/Mobi|Android/i.test(navigator.userAgent)) return;
    e.preventDefault();
    setShown(true);
  };
  return (
    <a href={tel} className={`${styles.btnSm} ${styles.btnLine}`} onClick={shown ? undefined : call} aria-label={shown ? `Call ${name} on ${pretty}` : `Call ${name}`}>
      <Phone size={15} strokeWidth={2} aria-hidden="true" />
      {shown ? `+91 ${pretty.slice(0, 5)} ${pretty.slice(5)}` : "Call"}
    </a>
  );
}

/* ---------- Success screen for the host's forms (no popups in the host panel) ---------- */

// A tick, a headline, one short line and a hint, shown in the form's own sheet
export function DoneView({ title, text, note }) {
  return (
    <div className={hs.tsDone} role="status">
      <span className={hs.tsDoneIcon} aria-hidden="true">
        <Check size={30} strokeWidth={2.8} />
      </span>
      <p className={hs.tsDoneTitle}>{title}</p>
      {text && <p className={hs.tsDoneText}>{text}</p>}
      {note && <p className={hs.tsHelp}>{note}</p>}
    </div>
  );
}

// The sheet's only button after success; ready for Enter straight away
export function DoneFooter({ onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, []);
  return (
    <button type="button" ref={ref} className={`${styles.btn} ${styles.btnDark} ${hs.tsDoneBtn}`} onClick={onDone}>
      Done
    </button>
  );
}

/* ---------- Number plate, like a real Indian (HSRP) plate ---------- */

// White reflective plate with an embossed black border, the blue Ashoka Chakra hologram over "IND"
// on the left, and the number in bold condensed black letters.
export function NumberPlate({ plate, className = "" }) {
  return (
    <span className={`${hs.realPlate} ${className}`} role="img" aria-label={`Number plate ${plate}`}>
      <span className={hs.realPlateSide} aria-hidden="true">
        <svg viewBox="0 0 20 20" width="11" height="11">
          <circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="10" cy="10" r="1.6" fill="currentColor" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return <line key={i} x1={10 + Math.cos(a) * 2.2} y1={10 + Math.sin(a) * 2.2} x2={10 + Math.cos(a) * 8} y2={10 + Math.sin(a) * 8} stroke="currentColor" strokeWidth="0.9" />;
          })}
        </svg>
        IND
      </span>
      <span className={hs.realPlateText} aria-hidden="true">
        {plate}
      </span>
    </span>
  );
}

/* ---------- Booking card (trip, cancel and complaint sheets) ---------- */

// The car centred on top (photo, name, plate), then customer, booking, pickup and return
export function BookingTicket({ booking }) {
  const name = booking.renter?.name || "MM Miles customer";
  return (
    <article className={hs.tsTicket}>
      <div className={hs.tsCar}>
        <span className={hs.tsThumb}>{booking.image ? <Image src={booking.image} alt="" fill sizes="96px" className={hs.tsThumbImg} /> : null}</span>
        <span className={hs.tsCarText}>
          <strong>{booking.car}</strong>
          {booking.plate ? <NumberPlate plate={booking.plate} /> : null}
        </span>
      </div>
      <dl className={hs.tsFacts}>
        <div>
          <dt>Customer</dt>
          <dd>
            <span className={hs.tsAvatar} aria-hidden="true">
              {initialsOf(name) || "C"}
            </span>
            {name}
          </dd>
        </div>
        <div>
          <dt>Booking</dt>
          <dd>{booking.code}</dd>
        </div>
        <div>
          <dt>Pickup</dt>
          <dd>{when(booking.start)}</dd>
        </div>
        <div>
          <dt>Return</dt>
          <dd>{when(booking.end)}</dd>
        </div>
      </dl>
    </article>
  );
}

/* ---------- Enter the renter's code ---------- */

// Starting or ending a trip, in one sheet:
//   1 "details"  who and what: the booking summary, one tick that the checks are done, and Verify
//   2 "code"     the customer's 4-digit code; it's checked as soon as the 4th digit is in
//   3 "done"     success; the bookings update when the host closes it
// booking: the host's view of it; kind: "pickup" | "return". In the dev preview (sample) the code
// is checked here: 1234 works, anything else doesn't.
// One line the host ticks before the code
const CHECK = {
  pickup: "Licence, Aadhaar, fuel and photos checked",
  pickupDigi: "DigiLocker licence, fuel and photos checked",
  return: "Car and fuel level checked",
};

export function CodeSheet({ booking, kind, sample, onClose, onDone }) {
  const pickup = kind === "pickup";
  const [step, setStep] = useState("details");
  const [ticked, setTicked] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const inputRef = useRef(null);
  const doneRef = useRef(null);
  const name = booking?.renter?.name || "the customer";
  const first = name.split(" ")[0];
  const checkText = pickup ? (booking?.docCheck === "digilocker" ? CHECK.pickupDigi : CHECK.pickup) : CHECK.return;
  const allTicked = ticked;

  useEffect(() => {
    setStep("details");
    setTicked(false);
    setCode("");
    setError("");
    setLocked(false);
  }, [booking?.id, kind]);

  // The code field is ready as soon as step 2 opens; Done is ready after success
  useEffect(() => {
    if (step === "details") return undefined;
    const t = setTimeout(() => (step === "code" ? inputRef : doneRef).current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [step]);

  // Closing after success applies the new state to the bookings
  const finish = () => onDone(booking.id, pickup ? "onTrip" : "completed");
  const close = step === "done" ? finish : onClose;

  const check = async (value = code) => {
    if (busy) return;
    if (value.length !== 4) {
      setError("Enter all 4 digits.");
      setShake((n) => n + 1);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (sample) {
        await new Promise((r) => setTimeout(r, 500));
        if (value !== "1234") throw Object.assign(new Error("That code doesn't match. 4 tries left. (Preview: use 1234.)"), { status: 400 });
      } else {
        const res = await fetch("/api/dashboard/host/trip-code", {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ bookingId: booking.id, kind, code: value }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw Object.assign(new Error(json?.error || "Something went wrong. Please try again."), { status: res.status });
        if (json?.setup) throw new Error("Trip codes aren't switched on yet. Please call the host helpline.");
      }
      setStep("done");
    } catch (err) {
      setError(err.message);
      setShake((n) => n + 1);
      if (err.status === 429) setLocked(true);
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  // After a wrong code, straight back into the boxes
  useEffect(() => {
    if (step === "code" && shake) inputRef.current?.focus({ preventScroll: true });
  }, [shake, step]);

  const submit = (e) => {
    e.preventDefault();
    if (step === "details") return allTicked && setStep("code");
    if (step === "code") return check();
    finish();
  };


  const title = step === "done" ? (pickup ? "Trip started" : "Trip ended") : pickup ? "Start the trip" : "End the trip";
  const lead =
    step === "details"
      ? pickup
        ? "Check the booking before you hand over the keys."
        : "Check the car before you end the trip."
      : step === "code"
        ? `Ask ${first} for the 4-digit ${pickup ? "pickup" : "return"} code.`
        : null;

  const footer =
    step === "details" ? (
      <>
        <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={!allTicked} title={allTicked ? undefined : "Tick the check first"}>
          Verify
        </button>
      </>
    ) : step === "code" ? (
      <>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnLine}`}
          onClick={() => {
            setStep("details");
            setError("");
          }}
        >
          Back
        </button>
        <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy || locked || code.length !== 4} aria-busy={busy || undefined}>
          {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
          {busy ? "Checking…" : pickup ? "Start trip" : "End trip"}
        </button>
      </>
    ) : (
      <button type="submit" ref={doneRef} className={`${styles.btn} ${styles.btnDark} ${hs.tsDoneBtn}`}>
        Done
      </button>
    );


  const digits = code.padEnd(4, " ").split("");

  return (
    <Sheet open={Boolean(booking)} onClose={close} title={title} lead={lead} onSubmit={submit} footer={footer} className={hs.tsSheet}>

      {/* ── 1. The booking and the checklist ── */}
      {booking && step === "details" && (
        <div className={hs.tsBody}>
          <BookingTicket booking={booking} />

          <label className={`${hs.tsCheck} ${ticked ? hs.tsCheckOn : ""}`}>
            <input type="checkbox" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
            <span className={hs.tsBox} aria-hidden="true">
              {ticked && <Check size={13} strokeWidth={3} />}
            </span>
            <span>{checkText}</span>
          </label>
        </div>
      )}

      {/* ── 2. The code ── */}
      {booking && step === "code" && (
        <div className={hs.tsBody}>
          {/* Whose trip: the car and plate, then the customer and booking, centred */}
          <div className={hs.tsWho}>
            <span className={hs.tsWhoThumb}>{booking.image ? <Image src={booking.image} alt="" fill sizes="96px" className={hs.tsThumbImg} /> : null}</span>
            <span className={hs.tsWhoCar}>
              <strong>{booking.car}</strong>
              {booking.plate ? <NumberPlate plate={booking.plate} className={hs.realPlateSm} /> : null}
            </span>
            <span className={hs.tsWhoMeta}>
              <span className={hs.tsAvatar} aria-hidden="true">
                {initialsOf(name) || "C"}
              </span>
              {name}
              <span className={hs.tsWhoSep} aria-hidden="true" />
              Booking {booking.code}
            </span>
          </div>

          <div className={hs.tsCode}>
            <label htmlFor="trip-code" className={styles.srOnly}>
              {pickup ? "Pickup code" : "Return code"}
            </label>
            <div className={`${hs.codeField} ${hs.tsCodeField}`} onClick={() => inputRef.current?.focus()}>
              <input
                id="trip-code"
                ref={inputRef}
                className={hs.codeInput}
                value={code}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setCode(v);
                  setError("");
                  if (v.length === 4) check(v); // checked as soon as it's complete
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={4}
                disabled={locked}
                readOnly={busy}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "code-error" : "code-help"}
              />
              <span key={shake} className={`${hs.codeBoxes} ${hs.tsBoxes} ${shake && error ? hs.tsShake : ""}`} aria-hidden="true">
                {digits.map((d, i) => (
                  <span key={i} className={`${hs.codeBox} ${hs.tsDigit} ${i === code.length ? hs.codeBoxNow : ""} ${d.trim() ? hs.codeBoxFull : ""} ${error ? hs.codeBoxBad : ""}`}>
                    {d.trim()}
                  </span>
                ))}
              </span>
            </div>
            {error ? (
              <p id="code-error" className={`${styles.fieldError} ${hs.tsError}`} role="alert">
                <CircleAlert size={14} strokeWidth={2.2} aria-hidden="true" />
                {error}
              </p>
            ) : (
              <p id="code-help" className={hs.tsHelp}>
                {busy ? "Checking the code…" : `${first} can find it in My trips in their MM Miles account.`}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── 3. Done ── */}
      {booking && step === "done" && (
        <div className={hs.tsDone} role="status">
          <span className={hs.tsDoneIcon} aria-hidden="true">
            <Check size={30} strokeWidth={2.8} />
          </span>
          <p className={hs.tsDoneTitle}>{pickup ? `${first} is on the road` : "The car is back with you"}</p>
          <p className={hs.tsDoneText}>{pickup ? `The trip in the ${booking.car} has started.` : `${first}'s trip in the ${booking.car} has ended.`}</p>
          <dl className={hs.tsDoneFacts}>
            {pickup ? (
              <div>
                <dt>Return due</dt>
                <dd>{when(booking.end)}</dd>
              </div>
            ) : (
              <div>
                <dt>You earned</dt>
                <dd>{rupees(booking.share)}</dd>
              </div>
            )}
            <div>
              <dt>Booking</dt>
              <dd>{booking.code}</dd>
            </div>
          </dl>
          <p className={hs.tsHelp}>{pickup ? "At return, open this booking and enter the return code." : "Your share is ready to transfer in Payouts."}</p>
        </div>
      )}
    </Sheet>
  );
}

/* ---------- lazy section data ---------- */

// GET a host API for one section. In the dev preview (data.sample) the sample answers in
// data.extra[path] are used, and changes stay in the page.
export function useHostApi(path, data) {
  const live = useApi(data.sample ? null : path);
  const [local, setLocal] = useState(() => (data.sample ? data.extra?.[path] ?? null : null));
  if (!data.sample) return live;
  return { status: "ready", data: local, reload: () => {}, replace: setLocal };
}

// POST/PATCH with the login token; throws with the server's message (and its status)
export async function hostSend(url, method, body) {
  const form = typeof FormData !== "undefined" && body instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: authHeaders(form || !body ? {} : { "Content-Type": "application/json" }),
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.error || "Something went wrong. Please try again."), { status: res.status, data: json });
  if (json?.setup) throw new Error("This isn't switched on yet. Please call the host helpline.");
  return json;
}

/* ---------- labels ---------- */

export const CANCELLED_BY = { customer: "Cancelled by the customer", host: "Cancelled by you", team: "Cancelled by MM Miles" };

export const REQUEST_LABEL = {
  cancel_booking: "Cancel a booking",
  no_delivery: "Can't deliver a booking",
  change_address: "Change a car's address",
  maintenance: "Maintenance on booked dates",
  go_live: "Put a car live",
};

export const REQUEST_STATUS = {
  pending: { label: "Waiting for the team", cls: "chipUpcoming" },
  approved: { label: "Approved", cls: "chipPaid" },
  rejected: { label: "Rejected", cls: "chipCancelled" },
  withdrawn: { label: "Withdrawn", cls: "chipMuted" },
};

export const COMPLAINT_CATEGORY = {
  damage: "Damage to the car",
  behaviour: "Customer's behaviour",
  late_return: "Late return",
  fuel: "Fuel not refilled",
  cleanliness: "Car left dirty",
  fine: "Fine or challan",
  other: "Something else",
};

export const COMPLAINT_STATUS = {
  open: { label: "Received", cls: "chipUpcoming" },
  in_review: { label: "Being looked into", cls: "chipPending" },
  resolved: { label: "Resolved", cls: "chipPaid" },
};

export const SUBMISSION_STATUS = {
  submitted: { label: "Sent to the team", cls: "chipUpcoming" },
  in_review: { label: "Being checked", cls: "chipPending" },
  changes_needed: { label: "Changes needed", cls: "chipCancelled" },
  approved: { label: "Approved", cls: "chipPaid" },
  rejected: { label: "Not approved", cls: "chipMuted" },
};

// The pending request of a kind for a booking or car, if any
export const pendingFor = (requests, kind, { bookingId, carId }) =>
  (requests || []).find((r) => r.kind === kind && r.status === "pending" && (bookingId != null ? String(r.bookingId) === String(bookingId) : String(r.carId) === String(carId)));
