"use client";
// The Host panel's forms, each in the dashboard's sheet (centred card on computers, bottom sheet on
// phones):
//   PauseSheet     pause a car for personal use or maintenance, only on dates with no booking (booked
//                  dates can't be given for maintenance, even with the team's approval)
//   RequestSheet   ask the team: cancel a booking, can't deliver, change the car's address,
//                  maintenance on booked dates
//   ComplaintSheet report a problem with a booking, with up to 4 photos (made smaller before upload)
// In the dev preview (sample) nothing is sent: answers are made up in the page.
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { BellRing, CalendarOff, CarFront, Check, ChevronDown, CircleAlert, Phone, CircleCheck, FileCheck2, ImagePlus, KeyRound, LoaderCircle, LocateFixed, Sparkles, TriangleAlert, UserRound, Wrench, X } from "lucide-react";
import { currentAddress } from "@/lib/geo";
import CalendarModal from "../../../components/CalendarModal";
import { rupees, Sheet } from "../../shared";
import { BookingTicket, COMPLAINT_CATEGORY, DoneFooter, DoneView, HOST_HELPLINE, NumberPlate, REQUEST_LABEL, faceTime, helplineText, hostSend, nowFace, when } from "./hostShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

// datetime-local value for a face-value time: "2026-11-29T09:00"
const localValue = (ms) => new Date(ms).toISOString().slice(0, 16);
const tomorrowAt = (hour) => {
  const d = new Date(nowFace() + 864e5);
  d.setUTCHours(hour, 0, 0, 0);
  return d.getTime();
};

/* ---------- A dropdown in the site's look (not the browser's) ---------- */

// options: [{ value, title, sub, image }]. The chosen one shows in the field; tapping it opens a
// short list (car photo, title, a muted line, a tick on the chosen one). Arrow keys, Enter and
// Escape work; a tap outside closes it.
export function Picker({ label, value, options, onChange, placeholder = "Choose" }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(0);
  const box = useRef(null);
  const chosen = options.find((o) => String(o.value) === String(value));
  const listId = useMemo(() => `pick-${Math.random().toString(36).slice(2, 8)}`, []);

  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const choose = (o) => {
    onChange(o.value);
    setOpen(false);
  };
  const onKey = (e) => {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setFocus(Math.max(0, options.indexOf(chosen)));
      } else setFocus((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      if (options[focus]) choose(options[focus]);
    }
  };

  const Row = ({ o }) => (
    <>
      <span className={hs.pkThumb}>{o.image ? <Image src={o.image} alt="" fill sizes="56px" className={hs.glImg} /> : <CarFront size={16} strokeWidth={1.8} aria-hidden="true" />}</span>
      <span className={hs.pkText}>
        <strong>{o.title}</strong>
        {o.sub && <span>{o.sub}</span>}
      </span>
    </>
  );

  return (
    <div className={styles.field} ref={box}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={hs.pk}>
        <button
          type="button"
          className={`${hs.pkField} ${open ? hs.pkFieldOpen : ""}`}
          onClick={() => {
            setOpen(!open);
            setFocus(Math.max(0, options.indexOf(chosen)));
          }}
          onKeyDown={onKey}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`${label}: ${chosen ? chosen.title : placeholder}`}
        >
          {chosen ? <Row o={chosen} /> : <span className={hs.pkPlaceholder}>{placeholder}</span>}
          <ChevronDown size={17} strokeWidth={2} className={hs.pkChevron} aria-hidden="true" />
        </button>
        {open && (
          <ul className={hs.pkList} role="listbox" id={listId} aria-label={label}>
            {options.map((o, i) => {
              const on = String(o.value) === String(value);
              return (
                <li key={o.value} role="option" aria-selected={on}>
                  <button type="button" className={`${hs.pkOption} ${on ? hs.pkOn : ""} ${i === focus ? hs.pkFocus : ""}`} onClick={() => choose(o)} onMouseEnter={() => setFocus(i)} tabIndex={-1}>
                    <Row o={o} />
                    {on && <Check size={16} strokeWidth={2.4} className={hs.pkTick} aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function FieldError({ children }) {
  if (!children) return null;
  return (
    <p className={styles.fieldError} role="alert">
      <CircleAlert size={14} strokeWidth={2.2} aria-hidden="true" />
      {children}
    </p>
  );
}

export function Choices({ label, options, value, onChange }) {
  return (
    <fieldset className={styles.field}>
      <legend className={styles.fieldLabel}>{label}</legend>
      <div className={hs.choiceRow}>
        {options.map(([key, text]) => (
          <button key={key} type="button" className={`${hs.choice} ${value === key ? hs.choiceOn : ""}`} aria-pressed={value === key} onClick={() => onChange(key)}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Footer({ busy, label, onClose, disabled }) {
  return (
    <>
      <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
        Cancel
      </button>
      <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy || disabled} aria-busy={busy || undefined}>
        {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
        {label}
      </button>
    </>
  );
}

/* ---------- Pause a car ---------- */

const PAUSE_REASONS = [
  ["personal", "Personal use", UserRound],
  ["maintenance", "Maintenance", Wrench],
];

// The site's calendar, with words for a pause (it opens over this pop-up)
const PAUSE_LABELS = {
  start: "From",
  end: "Until",
  startTime: "Start time",
  endTime: "End time",
  chooseStart: "Choose when the pause starts",
  chooseEnd: "Now choose when it ends",
  past: "That start time has passed, pick a later one",
  tooShort: "A pause needs to be at least 1 hour",
  title: "When should the car be paused?",
  rule: "Only dates with no bookings",
  length: "Pause length",
};
const pad2 = (n) => String(n).padStart(2, "0");
const toValue = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const toDate = (v) => (v ? new Date(v) : null); // "2026-12-01T09:00" read as the local (Indian) time
const fieldText = (v) => {
  const d = toDate(v);
  if (!d) return "Choose";
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: d.getMinutes() ? "2-digit" : undefined })}`;
};

// How long a pause is, in words ("12 hours", "2 days 6 hours")
function lengthText(from, until) {
  const hours = Math.round((new Date(until) - new Date(from)) / 36e5);
  if (!(hours > 0)) return "";
  const d = Math.floor(hours / 24);
  const h = hours % 24;
  return [d ? `${d} day${d > 1 ? "s" : ""}` : "", h ? `${h} hour${h > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ");
}

// car: the car to pause (null = closed). onDone(block) after a pause. Classic compact look
// (user, 2026-11-30): the car as tiles (photo, name, plate; one car shows centred), why as two equal
// tiles, then from / until with how long it is. Only dates with no bookings can be paused: the sheet
// checks the car's bookings first (and the server checks again); if the dates are booked it stops
// there and offers the host helpline (user, 2026-11-30).
// bookings: the host's bookings (data.bookings), to check the chosen dates against.
export function PauseSheet({ car, cars, bookings = [], hostName = "", sample, onClose, onDone, onRequest }) {
  const [carId, setCarId] = useState(null);
  const [reason, setReason] = useState("personal");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // { block } or { request }
  const [clash, setClash] = useState(null); // bookings in the way: [{ code, start, end }]
  const [picking, setPicking] = useState(false); // the calendar is open
  const [showPhone, setShowPhone] = useState(false); // the helpline number, after tapping the call icon

  useEffect(() => {
    if (!car) return;
    setDone(null);
    setClash(null);
    setPicking(false);
    setShowPhone(false);
    setCarId(car.id);
    setReason("personal");
    setFrom(localValue(tomorrowAt(9)));
    setUntil(localValue(tomorrowAt(21)));
    setError("");
  }, [car]);

  const change = (fn) => (v) => {
    fn(v);
    setError("");
    setClash(null);
  };

  // This car's bookings that overlap the chosen dates (not cancelled, not finished)
  const overlapping = () => {
    const a = new Date(`${from}:00.000Z`).getTime();
    const b = new Date(`${until}:00.000Z`).getTime();
    return bookings.filter((x) => String(x.carId) === String(carId) && (x.status === "upcoming" || x.status === "onTrip") && faceTime(x.start) < b && faceTime(x.end) > a);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!from || !until) return setError("Choose when the pause starts and ends.");
    if (until <= from) return setError("The end must be after the start.");
    const booked = overlapping();
    if (booked.length) return setClash(booked.map((x) => ({ code: x.code, start: x.start, end: x.end, penalty: Number(x.penalty) || 0 })));
    setBusy(true);
    setError("");
    try {
      let block;
      if (sample) {
        await new Promise((r) => setTimeout(r, 400));
        block = { id: `sample-${Date.now()}`, carId, start: `${from}:00.000Z`, end: `${until}:00.000Z`, kind: reason, own: true };
      } else {
        ({ block } = await hostSend("/api/dashboard/host/blocks", "POST", { carId, reason, start: from, end: until }));
      }
      setDone({ block });
    } catch (err) {
      // the server found a booking the panel didn't know about yet
      if (err.data?.clash) setClash((err.data.bookings || []).map((x) => ({ code: x.code, start: null, end: null, penalty: 0 })));
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const finish = () => (done.block ? onDone(done.block) : onRequest(done.request));
    const name = cars.find((c) => String(c.id) === String(carId))?.name || "Your car";
    return (
      <Sheet
        open={Boolean(car)}
        onClose={finish}
        title={done.block ? "Car paused" : "Sent to the team"}
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        footer={<DoneFooter onDone={finish} />}
      >
        {done.block ? (
          <DoneView
            title={done.block.kind === "maintenance" ? "Paused for maintenance" : "Paused for personal use"}
            text={`${name} can't be booked from ${when(done.block.start)} to ${when(done.block.end)}.`}
            note="You'll find it in Pauses, where you can remove it."
          />
        ) : (
          <DoneView title="Waiting for the team" text={`${name} is booked then, so the team will review your request and look after the customer.`} note="You'll see their answer in Approvals." />
        )}
      </Sheet>
    );
  }

  const one = cars.find((c) => String(c.id) === String(carId)) || car;
  const length = from && until && until > from ? lengthText(from, until) : "";

  return (
    <Sheet
      open={Boolean(car)}
      onClose={onClose}
      title="Pause car"
      lead="Customers can't book it while it's paused. Only dates with no bookings."
      onSubmit={submit}
      className={hs.tsSheet}
      footer={<Footer busy={busy} label="Pause car" onClose={onClose} />}
    >
      <div className={hs.form}>
        {cars.length > 1 ? (
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>Car</legend>
            <div className={hs.psCars} role="radiogroup" aria-label="Car">
              {cars.map((c) => (
                <button key={c.id} type="button" role="radio" aria-checked={String(c.id) === String(carId)} className={`${hs.psCar} ${String(c.id) === String(carId) ? hs.psCarOn : ""}`} onClick={() => change(setCarId)(c.id)}>
                  <span className={hs.psThumb}>{c.image ? <Image src={c.image} alt="" fill sizes="64px" className={hs.glImg} /> : <CarFront size={16} strokeWidth={1.8} aria-hidden="true" />}</span>
                  <span className={hs.psCarText}>
                    <strong>{c.name}</strong>
                    {c.plate && <span>{c.plate}</span>}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          one && (
            <div className={hs.psOne}>
              <strong>{one.name}</strong>
              {one.plate ? <NumberPlate plate={one.plate} className={hs.realPlateSm} /> : null}
            </div>
          )
        )}
        <fieldset className={styles.field}>
          <legend className={styles.fieldLabel}>Why</legend>
          <div className={hs.acCity} role="radiogroup" aria-label="Why">
            {PAUSE_REASONS.map(([key, label, Icon]) => (
              <button key={key} type="button" role="radio" aria-checked={reason === key} className={`${hs.acCityBtn} ${reason === key ? hs.acCityOn : ""}`} onClick={() => change(setReason)(key)}>
                <Icon size={15} strokeWidth={2} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        {/* the dates open the site's own calendar (not the browser's) */}
        <div className={hs.psWhen}>
          {[
            ["From", from],
            ["Until", until],
          ].map(([label, v]) => (
            <button key={label} type="button" className={hs.psWhenBtn} onClick={() => setPicking(true)}>
              <span>{label}</span>
              <strong>{fieldText(v)}</strong>
            </button>
          ))}
        </div>
        <CalendarModal
          isOpen={picking}
          onClose={() => setPicking(false)}
          onApply={(a, b) => {
            change(setFrom)(toValue(a));
            setUntil(toValue(b));
          }}
          initialPickupDate={toDate(from)}
          initialReturnDate={toDate(until)}
          labels={PAUSE_LABELS}
          minHours={1}
          zIndex={10050}
        />
        {length && !error && !clash && <p className={hs.psLength}>Paused for {length}.</p>}
        {clash && (
          // booked dates: no pause here; maintenance only through the team, at 20% of the booking
          <div className={hs.psClash} role="alert">
            <div className={hs.psClashText}>
              <p className={hs.psClashTitle}>
                {hostName ? `${hostName.split(" ")[0]}, it's` : "It's"} booked then
              </p>
              <p>
                {clash.map((x) => (x.start ? `${x.code} | ${when(x.start)} to ${when(x.end)}` : x.code)).join(", ")}
              </p>
              <p>
                For maintenance, call us. 20%
                {clash.some((x) => x.penalty) ? ` (${rupees(clash.reduce((s, x) => s + x.penalty, 0))})` : ""} comes off your payout.
              </p>
            </div>
            {/* only an icon; tapping it shows the number to call */}
            {showPhone ? (
              <a href={`tel:+91${HOST_HELPLINE}`} className={hs.psCallNumber}>
                <Phone size={14} strokeWidth={2} aria-hidden="true" />
                {helplineText}
              </a>
            ) : (
              <button type="button" className={hs.psCallIcon} onClick={() => setShowPhone(true)} aria-label="Show the number to call">
                <Phone size={17} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        <FieldError>{error}</FieldError>
      </div>
    </Sheet>
  );
}

/* ---------- Go live (no approval) ---------- */

// The host puts a car live straight away (user, 2026-11-30): a short checklist of what that means,
// then "Go live now". car: the car (null = closed); onDone(carId) once it's live.
const GO_LIVE_CHECKS = [
  [Sparkles, "Clean and fuelled", "Customers can book it from now on."],
  [FileCheck2, "Papers valid", "RC, insurance and PUC in the car."],
  [BellRing, "Phone on", "We call you for every booking and handover."],
  [KeyRound, "Codes at handover", "Pickup code to start, return code to end."],
  [CalendarOff, "Need the car?", "Pause it in Pauses for free dates."],
];

export function GoLiveSheet({ car, sample, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!car) return;
    setBusy(false);
    setError("");
    setDone(false);
  }, [car]);
  if (!car) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!sample) await hostSend("/api/dashboard/host/cars/live", "POST", { carId: car.id });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const finish = () => onDone(car.id);
    return (
      <Sheet
        open
        onClose={finish}
        title="Car is live"
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        className={hs.tsSheet}
        footer={<DoneFooter onDone={finish} />}
      >
        <DoneView title={`${car.name} is live`} text="Customers can see and book it now." note="To stop bookings for some dates, pause it in Pauses." />
      </Sheet>
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Go live"
      lead="Before your car goes live, a quick check."
      onSubmit={submit}
      className={hs.tsSheet}
      footer={<Footer busy={busy} label="Go live now" onClose={onClose} />}
    >
      <div className={hs.form}>
        <div className={hs.psOne}>
          <strong>{car.name}</strong>
          {car.plate ? <NumberPlate plate={car.plate} className={hs.realPlateSm} /> : null}
        </div>
        <ul className={hs.glChecks}>
          {GO_LIVE_CHECKS.map(([Icon, title, text]) => (
            <li key={title}>
              <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
              <span>
                <strong>{title}</strong>
                {text}
              </span>
            </li>
          ))}
        </ul>
        <FieldError>{error}</FieldError>
      </div>
    </Sheet>
  );
}

/* ---------- Ask the team (approvals) ---------- */

const REQUEST_FORMS = {
  cancel_booking: {
    title: "Ask to cancel a booking",
    lead: "The team checks every cancellation. If the booking is cancelled, 20% of it comes off your next payout.",
    reasons: ["Car broke down", "Accident or damage", "Personal emergency", "I need the car myself", "Something else"],
    submit: "Send request",
  },
  no_delivery: {
    title: "Can't deliver a booking",
    lead: "Tell the team before the trip. They'll help the customer collect the car or arrange another way.",
    reasons: ["Too far from me", "No one free to deliver", "Car won't be ready in time", "Something else"],
    submit: "Send request",
  },
  change_address: {
    title: "Change a car's address",
    lead: "Where customers collect the car. The team checks the new address before customers see it.",
    submit: "Send request",
  },
  maintenance: {
    title: "Maintenance on booked dates",
    lead: "For free dates, use Pause car instead. Booked dates need the team's approval.",
    reasons: ["Scheduled service", "Repair", "Accident repair", "Something else"],
    submit: "Send request",
  },
  go_live: {
    title: "Go live",
    // no lead: the car and three short steps say it
    submit: "Ask to go live",
  },
};

// open: { kind, bookingId?, carId? } or null. data: the host data (bookings, cars).
export function RequestSheet({ open, data, onClose, onDone }) {
  const kind = open?.kind;
  const form = REQUEST_FORMS[kind] || REQUEST_FORMS.cancel_booking;
  const [bookingId, setBookingId] = useState(null);
  const [carId, setCarId] = useState(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [address, setAddress] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // the request, once sent
  const [step, setStep] = useState("form"); // cancel_booking: "info" (instructions and warning) → "form"
  // change_address: the host's live location (fills the address; the pin goes to the team)
  const [loc, setLoc] = useState({ status: "idle", error: "", lat: null, lng: null });

  // Bookings this kind can be asked about (upcoming, not started; deliveries for no_delivery)
  const choices = useMemo(
    () =>
      (data.bookings || [])
        .filter((b) => b.status === "upcoming" && (kind !== "no_delivery" || b.handover === "delivery"))
        .sort((a, b) => faceTime(a.start) - faceTime(b.start)),
    [data.bookings, kind]
  );

  useEffect(() => {
    if (!open) return;
    setBookingId(open.bookingId ?? choices[0]?.id ?? null);
    setCarId(open.carId ?? (open.kind === "go_live" ? data.cars.find((c) => !c.live) : open.kind === "change_address" ? data.cars.find((c) => c.live) : data.cars[0])?.id ?? null);
    setReason("");
    setNote("");
    setAddress("");
    setFrom(localValue(tomorrowAt(9)));
    setUntil(localValue(tomorrowAt(18)));
    setError("");
    setDone(null);
    setLoc({ status: "idle", error: "", lat: null, lng: null });
    setStep(open.kind === "cancel_booking" ? "info" : "form");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const forBooking = kind === "cancel_booking" || kind === "no_delivery";
  const booking = choices.find((b) => String(b.id) === String(bookingId));
  // the cars this kind is about (go live: only cars that aren't live)
  // (change address: only live cars; one that isn't live is locked until it goes live)
  const carChoices = kind === "go_live" ? data.cars.filter((c) => !c.live) : kind === "change_address" ? data.cars.filter((c) => c.live) : data.cars;
  // go live: the car, and the team's last "no" for it (their note says why)
  const goCar = kind === "go_live" ? carChoices.find((c) => String(c.id) === String(carId)) : null;
  const lastNo = goCar ? (data.requests || []).find((r) => r.kind === "go_live" && String(r.carId) === String(goCar.id) && r.status !== "withdrawn") : null;

  const locate = async () => {
    setLoc({ status: "busy", error: "", lat: null, lng: null });
    try {
      const found = await currentAddress();
      setAddress(found.address);
      setError("");
      setLoc({ status: "done", error: "", lat: found.lat, lng: found.lng });
    } catch (err) {
      setLoc({ status: "error", error: err.message, lat: null, lng: null });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (forBooking && !booking) return setError("Choose the booking.");
    if (form.reasons && !reason) return setError("Choose a reason.");
    if (kind === "change_address" && address.trim().length < 10) return setError("Enter the full new address.");
    if (kind === "maintenance" && (!from || !until || until <= from)) return setError("Choose when the maintenance starts and ends.");
    if (kind === "go_live" && !carChoices.some((c) => String(c.id) === String(carId))) return setError("Choose the car.");
    setBusy(true);
    setError("");
    const pin = kind === "change_address" && loc.lat != null ? { lat: loc.lat, lng: loc.lng } : {};
    const body = { kind, bookingId: forBooking ? booking.id : undefined, carId: forBooking ? undefined : carId, reason, note, address, start: from, end: until, ...pin };
    try {
      let request;
      if (data.sample) {
        await new Promise((r) => setTimeout(r, 450));
        request = {
          id: `sample-r${Date.now()}`,
          kind,
          bookingId: forBooking ? booking.id : null,
          carId: forBooking ? booking.carId : carId,
          status: "pending",
          details: {
            reason,
            note,
            address: kind === "change_address" ? address : undefined,
            ...pin,
            start: kind === "maintenance" ? `${from}:00.000Z` : booking?.start,
            end: kind === "maintenance" ? `${until}:00.000Z` : booking?.end,
            bookingCode: booking?.code,
            penalty: kind === "cancel_booking" ? booking.penalty : undefined,
          },
          penalty: 0,
          createdAt: new Date().toISOString(),
        };
      } else {
        ({ request } = await hostSend("/api/dashboard/host/requests", "POST", body));
      }
      setDone(request);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const finish = () => onDone(done);
    const carName = data.cars.find((c) => String(c.id) === String(carId))?.name || "";
    const what =
      forBooking && booking
        ? `${booking.code} · ${booking.car}`
        : kind === "change_address"
          ? [carName, done.details?.address].filter(Boolean).join(": ")
          : kind === "go_live"
            ? `The team will check ${carName || "your car"} and put it live.`
            : [carName, done.details?.start ? `${when(done.details.start)} to ${when(done.details.end)}` : ""].filter(Boolean).join(" · ");
    const titles = { cancel_booking: "Cancellation requested", no_delivery: "Delivery issue reported", change_address: "New address sent", maintenance: "Maintenance request sent", go_live: "Go-live request sent" };
    return (
      <Sheet
        open={Boolean(open)}
        onClose={finish}
        title="Sent to the team"
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        footer={<DoneFooter onDone={finish} />}
      >
        <DoneView
          title={titles[kind] || REQUEST_LABEL[kind]}
          text={what}
          note={kind === "cancel_booking" && booking?.penalty ? `You'll see their answer in Approvals. If it's cancelled, ${rupees(booking.penalty)} comes off your next payout.` : "You'll see their answer in Approvals."}
        />
      </Sheet>
    );
  }

  // Cancel, step 1: what happens, and what it costs
  if (step === "info") {
    return (
      <Sheet
        open={Boolean(open)}
        onClose={onClose}
        title="Before you cancel"
        onSubmit={(e) => {
          e.preventDefault();
          setStep("form");
        }}
        className={hs.tsSheet}
        footer={
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.btnDark}`}>
              I understand
            </button>
          </>
        }
      >
        <div className={hs.tsBody}>
          <ol className={hs.cxSteps}>
            <li>
              <strong>Send a request</strong>
              <span>Choose the booking and tell the team why.</span>
            </li>
            <li>
              <strong>The team checks it</strong>
              <span>Their answer shows in Approvals.</span>
            </li>
            <li>
              <strong>If they approve it</strong>
              <span>The booking is cancelled and the team tells the customer.</span>
            </li>
          </ol>
          <div className={hs.cxWarn} role="note">
            <TriangleAlert size={18} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>20% comes off your next payout</strong>
              {open?.bookingId && booking?.penalty
                ? `If ${booking.code} is cancelled, ${rupees(booking.penalty)} of the ${rupees(booking.total)} booking is taken from your next payout. The same applies if you don't hand over the car.`
                : "If a booking is cancelled, 20% of it is taken from your next payout. The same applies if you don't hand over the car."}
            </span>
          </div>
          <p className={hs.tsHelp}>Hosts who keep every booking get more push from our team.</p>
        </div>
      </Sheet>
    );
  }

  const pickBooking = forBooking && !open?.bookingId && choices.length > 1;
  return (
    <Sheet
      open={Boolean(open)}
      onClose={onClose}
      title={form.title}
      lead={kind === "cancel_booking" ? null : form.lead || null}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnLine}`}
            onClick={() => {
              if (kind === "cancel_booking") {
                setStep("info");
                setError("");
              } else onClose();
            }}
          >
            {kind === "cancel_booking" ? "Back" : "Cancel"}
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy || (forBooking && !choices.length)} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            {form.submit}
          </button>
        </>
      }
    >
      <div className={`${hs.form} ${hs.formTight}`}>
        {pickBooking && (
            <Picker
              label="Booking"
              value={bookingId}
              onChange={(id) => setBookingId(id)}
              options={choices.map((b) => ({ value: b.id, title: `${b.car} | ${b.code}`, sub: `${b.renter?.name ? `${b.renter.name} | ` : ""}${when(b.start)}`, image: b.image }))}
            />
        )}
        {forBooking && !choices.length && <p className={hs.quiet}>{kind === "no_delivery" ? "You have no upcoming home deliveries." : "You have no upcoming bookings."}</p>}
        {forBooking && booking && <BookingTicket booking={booking} />}

        {kind === "cancel_booking" && booking?.penalty > 0 && (
          <p className={hs.cxLine}>
            <TriangleAlert size={14} strokeWidth={2.2} aria-hidden="true" />
            If it&apos;s cancelled: <strong>− {rupees(booking.penalty)}</strong> from your next payout
          </p>
        )}

        {!forBooking && carChoices.length > 1 && (
            <Picker label="Car" value={carId} onChange={(id) => setCarId(id)} options={carChoices.map((c) => ({ value: c.id, title: c.name, sub: [c.plate, c.area].filter(Boolean).join(" | "), image: c.image }))} />
        )}

        {/* Go live: the car, centred; what happens; the team's last answer if it was no */}
        {goCar && (
          <div className={hs.glCar}>
            <span className={hs.glPhoto}>{goCar.image ? <Image src={goCar.image} alt="" fill sizes="160px" className={hs.glImg} /> : null}</span>
            <span className={hs.tsWhoCar}>
              <strong>{goCar.name}</strong>
              {goCar.plate ? <NumberPlate plate={goCar.plate} className={hs.realPlateSm} /> : null}
            </span>
            {(goCar.area || goCar.city) && <span className={hs.tsWhoMeta}>{[goCar.area, goCar.city].filter(Boolean).join(", ")}</span>}
          </div>
        )}
        {kind === "go_live" && (
          <ol className={hs.cxSteps}>
            <li>
              <strong>You ask</strong>
              <span>Add a note if something changed.</span>
            </li>
            <li>
              <strong>The team checks it</strong>
              <span>The car and its papers.</span>
            </li>
            <li>
              <strong>It goes live</strong>
              <span>Customers can find and book it.</span>
            </li>
          </ol>
        )}
        {lastNo?.status === "rejected" && (
          <div className={hs.cxWarn} role="note">
            <CircleAlert size={18} strokeWidth={2} aria-hidden="true" />
            <span>
              <strong>Last time the team said no</strong>
              {lastNo.teamNote || "Call the host helpline to find out why."}
            </span>
          </div>
        )}

        {kind === "change_address" && (
          <div className={hs.liveLocWrap}>
            <button type="button" className={`${hs.liveLoc} ${loc.status === "done" ? hs.liveLocDone : ""}`} onClick={locate} disabled={loc.status === "busy"}>
              {loc.status === "busy" ? (
                <LoaderCircle size={18} strokeWidth={2} className={hs.spin} aria-hidden="true" />
              ) : loc.status === "done" ? (
                <CircleCheck size={18} strokeWidth={2} aria-hidden="true" />
              ) : (
                <LocateFixed size={18} strokeWidth={2} aria-hidden="true" />
              )}
              <span className={hs.liveLocText} aria-live="polite">
                <strong>{loc.status === "busy" ? "Finding your location" : loc.status === "done" ? "Location added" : "Use my live location"}</strong>
                <span>{loc.status === "done" ? "Check the address below" : "Stand where the car is parked"}</span>
              </span>
            </button>
            <FieldError>{loc.error}</FieldError>
          </div>
        )}

        {kind === "change_address" && (
          <label className={styles.field}>
            <span className={styles.fieldLabel}>New address</span>
            <textarea className={styles.input} rows={3} value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} placeholder="House or flat, street, area, city and PIN code" />
          </label>
        )}

        {kind === "maintenance" && (
          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>From</span>
              <input type="datetime-local" className={styles.input} value={from} min={localValue(nowFace())} step={900} onChange={(e) => setFrom(e.target.value)} required />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Until</span>
              <input type="datetime-local" className={styles.input} value={until} min={from} step={900} onChange={(e) => setUntil(e.target.value)} required />
            </label>
          </div>
        )}

        {form.reasons && <Choices label="Reason" options={form.reasons.map((r) => [r, r])} value={reason} onChange={setReason} />}

        <label className={styles.field}>
          <span className={styles.fieldLabel}>
            {kind === "go_live" ? "Note for the team" : "Anything the team should know"} <span className={styles.fieldOptional}>(optional)</span>
          </span>
          <textarea
            className={styles.input}
            rows={2}
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder={kind === "go_live" ? "For example: insurance renewed" : undefined}
          />
        </label>
        <FieldError>{error}</FieldError>
      </div>
    </Sheet>
  );
}

/* ---------- Report a problem ---------- */

const MAX_PHOTOS = 4;

// Large photos are made smaller (longest side 1600px, JPEG) before they're sent
// Every photo is turned into a WebP (at most 1600px on its longest side) as soon as it's added, so
// uploads stay small. A browser that can't make WebP (older Safari) gets a JPEG instead.
export async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Photos must be JPG, PNG or WebP.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) {
    if (file.size > 5 * 1024 * 1024) throw new Error("Each photo must be under 5 MB.");
    return file;
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const base = file.name.replace(/\.\w+$/, "") || "photo";
  const encode = (type) => new Promise((r) => canvas.toBlob(r, type, 0.82));
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return new File([webp], `${base}.webp`, { type: "image/webp" });
  const jpeg = await encode("image/jpeg");
  return jpeg ? new File([jpeg], `${base}.jpg`, { type: "image/jpeg" }) : file;
}

// open: { bookingId? } or null
export function ComplaintSheet({ open, data, onClose, onDone }) {
  const [bookingId, setBookingId] = useState(null);
  const [category, setCategory] = useState("");
  const [details, setDetails] = useState("");
  const [photos, setPhotos] = useState([]); // { file, url }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // the complaint, once sent
  const [step, setStep] = useState("trip"); // "trip" (which booking) → "what" (what happened)
  const fileRef = useRef(null);

  // Bookings that have started, the latest first
  const choices = useMemo(
    () => (data.bookings || []).filter((b) => b.status === "onTrip" || b.status === "completed").sort((a, b) => faceTime(b.start) - faceTime(a.start)),
    [data.bookings]
  );

  useEffect(() => {
    if (!open) return;
    setBookingId(open.bookingId ?? choices[0]?.id ?? null);
    setCategory("");
    setDetails("");
    setPhotos([]);
    setError("");
    setDone(null);
    setStep("trip");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Previews are freed when removed or when the page closes (the dev preview keeps them for its list)
  const urls = useRef([]);
  useEffect(
    () => () => {
      if (!data.sample) urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const remove = (p) => {
    setPhotos((list) => list.filter((x) => x !== p));
    if (!data.sample) URL.revokeObjectURL(p.url);
  };

  const add = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    setError("");
    try {
      const room = MAX_PHOTOS - photos.length;
      if (files.length > room) setError(`You can add ${MAX_PHOTOS} photos.`);
      const ready = await Promise.all(files.slice(0, room).map(shrink));
      const added = ready.map((file) => ({ file, url: URL.createObjectURL(file) }));
      urls.current.push(...added.map((a) => a.url));
      setPhotos((p) => [...p, ...added]);
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!bookingId) return setError("Choose the booking.");
    if (!category) return setError("Choose what the problem is.");
    if (details.trim().length < 10) return setError("Tell us a little more about what happened.");
    setBusy(true);
    setError("");
    try {
      let complaint;
      if (data.sample) {
        await new Promise((r) => setTimeout(r, 500));
        const b = choices.find((x) => String(x.id) === String(bookingId));
        complaint = { id: `sample-c${Date.now()}`, bookingId, carId: b?.carId, category, details: details.trim(), photos: photos.map((p) => p.url), status: "open", teamNote: null, createdAt: new Date().toISOString() };
      } else {
        const body = new FormData();
        body.set("bookingId", String(bookingId));
        body.set("category", category);
        body.set("details", details.trim());
        photos.forEach((p) => body.append("photos", p.file, p.file.name));
        ({ complaint } = await hostSend("/api/dashboard/host/complaints", "POST", body));
      }
      setDone(complaint);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const finish = () => onDone(done);
    const b = choices.find((x) => String(x.id) === String(done.bookingId));
    return (
      <Sheet
        open={Boolean(open)}
        onClose={finish}
        title="Complaint sent"
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        footer={<DoneFooter onDone={finish} />}
      >
        <DoneView title="The team has your complaint" text={[COMPLAINT_CATEGORY[done.category], b ? `${b.code} · ${b.car}` : null].filter(Boolean).join(" · ")} note="They'll look into it. Follow it in Complaints." />
      </Sheet>
    );
  }

  const booking = choices.find((b) => String(b.id) === String(bookingId));

  // Step 1: which trip
  if (step === "trip") {
    return (
      <Sheet
        open={Boolean(open)}
        onClose={onClose}
        title="Raise a complaint"
        lead="Which trip is it about?"
        onSubmit={(e) => {
          e.preventDefault();
          if (booking) setStep("what");
        }}
        className={hs.tsSheet}
        footer={
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={!booking}>
              Next
            </button>
          </>
        }
      >
        <div className={`${hs.form} ${hs.formTight}`}>
          {!open?.bookingId && choices.length > 1 && (
              <Picker
                label="Booking"
                value={bookingId}
                onChange={(id) => setBookingId(id)}
                options={choices.map((b) => ({ value: b.id, title: `${b.car} | ${b.code}`, sub: `${b.renter?.name || "Customer"} | ${when(b.start)}`, image: b.image }))}
              />
          )}
          {booking ? <BookingTicket booking={booking} /> : <p className={hs.quiet}>You can raise a complaint once a trip has started.</p>}
        </div>
      </Sheet>
    );
  }

  // Step 2: what happened
  return (
    <Sheet
      open={Boolean(open)}
      onClose={onClose}
      title="What happened?"
      lead={booking ? `${booking.car} · ${booking.code} · ${booking.renter.name}` : null}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnLine}`}
            onClick={() => {
              setStep("trip");
              setError("");
            }}
          >
            Back
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            Send complaint
          </button>
        </>
      }
    >
      <div className={`${hs.form} ${hs.formTight}`}>
        <Choices label="Reason" options={Object.entries(COMPLAINT_CATEGORY)} value={category} onChange={setCategory} />

        <label className={styles.field}>
          <span className={styles.fieldLabel}>Details</span>
          <textarea className={styles.input} rows={3} value={details} maxLength={1500} onChange={(e) => setDetails(e.target.value)} placeholder="What happened, where on the car, and when you noticed it" />
        </label>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>
            Photos <span className={styles.fieldOptional}>(up to {MAX_PHOTOS})</span>
          </span>
          <div className={hs.photoRow}>
            {photos.map((p, i) => (
              <span key={p.url} className={hs.photo}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1}`} />
                <button type="button" className={hs.photoRemove} onClick={() => remove(p)} aria-label={`Remove photo ${i + 1}`}>
                  <X size={14} strokeWidth={2.4} />
                </button>
              </span>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className={hs.photoAdd} onClick={() => fileRef.current?.click()}>
                <ImagePlus size={20} strokeWidth={1.9} aria-hidden="true" />
                Add photo
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={add} />
        </div>
        <FieldError>{error}</FieldError>
      </div>
    </Sheet>
  );
}
