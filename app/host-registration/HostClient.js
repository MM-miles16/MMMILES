"use client";
// The interactive bits of the host page (the page itself is a server component):
//  - HostButton: "Host your car" (to the registration form), or "Open host panel" for a host
//    who's already registered
//  - CallButton + CallRequest: "Request a call" opens one shared form (event "open-call-request")
//    that sends name, number, city and car to the team (/api/host/call-request)
//  - StatsCount: the numbers count up once when they come into view
//  - InView: marks a block once it's on screen (the steps arc draws itself then)
//  - HostReviews: the reviews row with previous / next arrows
//  - HostRefCapture: keeps the code from a host's invite link for the registration
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleAlert, PhoneCall, X } from "lucide-react";
import styles from "./host.module.css";

const SUPPORT_PHONE = "8050953607";

// Every HostButton on the page (hero, phone bottom bar, closing panel) shares one /api/host/kyc
// request; it's asked again after 30 seconds so a host who just registered sees the panel link.
let hostCheck = null;
function checkHost() {
  if (!hostCheck || Date.now() - hostCheck.at > 30000) {
    hostCheck = {
      at: Date.now(),
      p: fetch("/api/host/kyc")
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => Boolean(s?.hostRegistered))
        .catch(() => false),
    };
  }
  return hostCheck.p;
}

export function HostButton({ className = "" }) {
  const [host, setHost] = useState(false);
  useEffect(() => {
    let alive = true;
    checkHost().then((yes) => alive && setHost(yes));
    return () => {
      alive = false;
    };
  }, []);
  return host ? (
    <a href="/dashboard?tab=hosting" className={className}>
      Open host panel
    </a>
  ) : (
    <a href="/host-registration-form" className={className}>
      Host your car
    </a>
  );
}

// A host's invite link (/host-registration?ref=H…): remember the code for 30 days so the
// registration can credit the host who invited them (/api/host/register)
export function HostRefCapture() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && /^H[A-Z0-9]{6}$/i.test(ref)) {
      document.cookie = `mm_host_ref=${encodeURIComponent(ref.toUpperCase())}; path=/; max-age=${30 * 86400}; samesite=lax`;
    }
  }, []);
  return null;
}

export function CallButton({ className = "", children = "Request a call" }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("open-call-request"))}>
      {children}
    </button>
  );
}

// One "Request a call" form for the whole page: a centred dialog on computers, a bottom sheet on phones
export function CallRequest() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", city: "Chennai", car: "" });
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [error, setError] = useState("");
  const firstRef = useRef(null);

  useEffect(() => {
    const show = () => {
      setOpen(true);
      setState((s) => (s === "sent" ? "idle" : s));
      setError("");
    };
    window.addEventListener("open-call-request", show);
    return () => window.removeEventListener("open-call-request", show);
  }, []);

  // While open: Esc closes, the page behind stays put, the first field is ready
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sheet-open");
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setTimeout(() => firstRef.current?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      document.body.classList.remove("sheet-open");
    };
  }, [open]);

  if (!open) return null;

  // Editing a field clears the last error
  const edit = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    if (error) setError("");
  };

  const phone = form.phone.replace(/\D/g, "").slice(0, 10);
  const ready = form.name.trim().length >= 2 && /^[6-9]\d{9}$/.test(phone);

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) {
      setError(form.name.trim().length < 2 ? "Please enter your name." : "Please enter a valid 10-digit mobile number.");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/host/call-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.trim(), phone, city: form.city, car: form.car.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't send your request.");
      setState("sent");
    } catch (err) {
      setState("error");
      setError(err.message || "We couldn't send your request.");
    }
  };

  return (
    <div className={styles.callRoot}>
      <div className={styles.callBackdrop} onClick={() => setOpen(false)} />
      <div className={styles.callSheet} role="dialog" aria-modal="true" aria-labelledby="call-title">
        <button type="button" className={styles.callClose} onClick={() => setOpen(false)} aria-label="Close">
          <X size={18} strokeWidth={2.2} />
        </button>

        {state === "sent" ? (
          <div className={styles.callDone}>
            <span className={styles.callDoneIcon} aria-hidden="true">
              <Check size={28} strokeWidth={2.6} />
            </span>
            <h2 id="call-title" className={styles.callTitle}>
              Thanks, {form.name.trim().split(" ")[0]}
            </h2>
            <p className={styles.callLead}>Our host team will call you on +91 {phone} within 12 hours.</p>
            <button type="button" className={styles.callSubmit} onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <span className={styles.callIcon} aria-hidden="true">
              <PhoneCall size={20} strokeWidth={2} />
            </span>
            <h2 id="call-title" className={styles.callTitle}>
              Request a call
            </h2>
            <p className={styles.callLead}>Tell us about your car and our host team will call you within 12 hours.</p>

            <div className={styles.callFields}>
              <label className={styles.callField}>
                <span>Your name</span>
                <input ref={firstRef} value={form.name} onChange={(e) => edit({ name: e.target.value })} autoComplete="name" maxLength={60} />
              </label>
              <label className={styles.callField}>
                <span>Mobile number</span>
                <span className={styles.callPhone}>
                  <b>+91</b>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => edit({ phone: e.target.value })}
                    autoComplete="tel-national"
                    placeholder="98765 43210"
                  />
                </span>
              </label>
              <label className={styles.callField}>
                <span>City</span>
                <select value={form.city} onChange={(e) => edit({ city: e.target.value })}>
                  <option>Chennai</option>
                  <option>Bengaluru</option>
                  <option>Other</option>
                </select>
              </label>
              <label className={styles.callField}>
                <span>
                  Your car <em>(optional)</em>
                </span>
                <input value={form.car} onChange={(e) => edit({ car: e.target.value })} placeholder="e.g. Hyundai Creta 2023" maxLength={60} />
              </label>
            </div>

            {error && (
              <p className={styles.callError} role="alert">
                <CircleAlert size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  {error}
                  {state === "error" && (
                    <>
                      {" "}
                      You can also call us on <a href={`tel:+91${SUPPORT_PHONE}`}>{SUPPORT_PHONE}</a>.
                    </>
                  )}
                </span>
              </p>
            )}

            <button type="submit" className={styles.callSubmit} disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Request a call"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

// Counts up from 0 the first time it scrolls into view (shows the final number before that, so
// search engines and no-JS visitors see it; still for reduced motion)
export function StatsCount({ to }) {
  const ref = useRef(null);
  const [value, setValue] = useState(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 1400);
          setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        setValue(0);
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return <span ref={ref}>{value.toLocaleString("en-IN")}</span>;
}

// Adds data-inview once the block is on screen (CSS plays its entrance then) and starts any SVG
// motion inside it (the car on the steps arc); nothing moves for reduced motion
export function InView({ as: Tag = "div", className = "", children, ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            el.querySelectorAll("animateMotion").forEach((a) => {
              try {
                a.beginElement();
              } catch {
                // no SMIL: the car just stays hidden
              }
            });
          }
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={className} data-inview={seen ? "" : undefined} {...rest}>
      {children}
    </Tag>
  );
}

// The reviews row: swipe on phones, arrows on every size
export function HostReviews({ head, children, label }) {
  const track = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  const go = (dir) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 16 : el.clientWidth * 0.8;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * step, behavior: calm ? "auto" : "smooth" });
  };
  return (
    <>
      <div className={styles.reviewHead}>
        {head}
        <div className={styles.reviewNav}>
          <button type="button" className={styles.reviewArrow} onClick={() => go(-1)} disabled={edge.start} aria-label="Previous reviews">
            <ArrowLeft size={18} strokeWidth={2.2} />
          </button>
          <button type="button" className={styles.reviewArrow} onClick={() => go(1)} disabled={edge.end} aria-label="More reviews">
            <ArrowRight size={18} strokeWidth={2.2} />
          </button>
        </div>
      </div>
      <ul ref={track} className={styles.reviewTrack} onScroll={update} aria-label={label}>
        {children}
      </ul>
    </>
  );
}
