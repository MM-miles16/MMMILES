"use client";
// "Confirm and pay", shown inside the car page's booking card: Book now turns the card into this
// step (no popup, no checkout page). Back returns to the trip view.
//  - the trip: dates, pickup or home delivery (Change goes back)
//  - your details: filled from your profile; anything missing (name, email, address) is asked here
//    and saved to your profile before paying
//  - driving licence and Aadhaar: two choices: verify once with DigiLocker (comes back here; quick
//    on every later trip too) or show the original cards at pickup / delivery. Picking one hides
//    the other (only the pick stays); Edit shows both again. Nothing is picked at first unless
//    DigiLocker is already verified, and Pay asks for a choice.
// On computers the card keeps its place: the step scrolls inside it and Pay stays at its foot.
//  - the price from the server (first-trip offer and coupon included), the terms tick-box, and Pay,
//    which opens Razorpay directly; the booking is then saved and confirmed (lib/bookingPayment)
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, CalendarDays, Check, CircleAlert, Fingerprint, IdCard, Lock, MapPin, PartyPopper, Truck, UserRound } from "lucide-react";
import { makeAuthenticatedRequest } from "@/lib/customSupabaseClient";
import { checkAvailability, completeBooking, createOrder, holdCar, loadRazorpay, saveBooking } from "@/lib/bookingPayment";
import { formatINR } from "@/lib/tripPrice";
import styles from "./ConfirmStep.module.css";

const EMPTY = { first_name: "", last_name: "", email: "", address: "", phone: "" };
const complete = (c) => Boolean(c.first_name?.trim() && c.last_name?.trim() && c.email?.trim() && c.address?.trim());
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((e || "").trim());
const DOCS_MISSING = "Please choose how you'll show your driving licence and Aadhaar.";

export default function ConfirmStep({ onBack, onNeedLogin, car, carName, pickup, returnTime, whenFrom, whenTo, handover, couponCode, returnUrl, digilocker }) {
  const [phase, setPhase] = useState("loading"); // loading | ready | paying | done | failed
  const [user, setUser] = useState(null);
  const [customer, setCustomer] = useState(EMPTY);
  const [saved, setSaved] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [kyc, setKyc] = useState({ available: false, verified: false });
  const [docCheck, setDocCheck] = useState(null); // "digilocker" | "host", null until picked
  const [docOpen, setDocOpen] = useState(true); // both choices shown; false once one is picked (Edit shows them)
  const [docEdited, setDocEdited] = useState(false); // Edit was used: the card that comes back fades in
  const [agree, setAgree] = useState(false);
  const [order, setOrder] = useState(null);
  const [orderError, setOrderError] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const headingRef = useRef(null);
  const docsRef = useRef(null);
  const finished = phase === "done" || phase === "failed";
  const docSet = Boolean(docCheck) && !docOpen;
  // The server only takes "digilocker" for a verified licence; anything else is the host check
  const orderDoc = docCheck === "digilocker" ? "digilocker" : "host";

  // The step's heading takes focus (keyboard and screen-reader users land on it). Opening, the page
  // scrolls the card into view itself; once booked, the (shorter) card is brought back into view.
  useEffect(() => {
    const h = headingRef.current;
    if (!h) return;
    h.focus({ preventScroll: true });
    const r = h.getBoundingClientRect();
    if (finished && (r.top < 80 || r.bottom > window.innerHeight)) h.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [finished]);

  // Who you are, your profile, your DigiLocker status
  useEffect(() => {
    let alive = true;
    (async () => {
      setPhase("loading");
      setProblem("");
      try {
        const res = await fetch("/api/auth/session", { credentials: "include", cache: "no-store" });
        const session = res.ok ? await res.json() : null;
        if (!session?.authenticated || !session.user?.id) {
          onNeedLogin();
          return;
        }
        const me = { id: session.user.id, phone: session.user.phone || "" };
        const rows = await makeAuthenticatedRequest("GET", `customers?user_id=eq.${me.id}&select=*`).catch(() => null);
        const c = rows?.[0] || {};
        const profile = { first_name: c.first_name || "", last_name: c.last_name || "", email: c.email || "", address: c.address || "", phone: c.phone || me.phone };
        let k = { available: false, verified: false };
        try {
          const kr = await fetch("/api/dashboard/kyc", { credentials: "include", cache: "no-store" });
          const kd = kr.ok ? await kr.json() : null;
          if (kd && !kd.setup) k = { available: Boolean(kd.available), verified: Boolean(kd.licence?.verified) };
        } catch {
          // DigiLocker status unknown: offer the host check
        }
        if (!alive) return;
        setUser(me);
        setCustomer(profile);
        setSaved(profile);
        setEditing(!complete(profile));
        setKyc(k);
        setDocCheck(k.verified ? "digilocker" : null);
        setDocOpen(!k.verified);
        setPhase("ready");
      } catch {
        if (alive) {
          setProblem("We couldn't load your details. Please try again.");
          setPhase("ready");
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [onNeedLogin]);

  // The price from the server (offer + coupon applied) and a Razorpay order, refreshed when the
  // choices it depends on change
  const priceIt = useCallback(async () => {
    if (!car) return;
    setOrder(null);
    setOrderError("");
    try {
      setOrder(await createOrder({ carId: car.id, pickup, returnTime, couponCode, handover, docCheck: orderDoc }));
    } catch (e) {
      setOrderError(e.message);
    }
  }, [car, pickup, returnTime, couponCode, handover, orderDoc]);

  useEffect(() => {
    if (user) priceIt();
  }, [user, priceIt]);

  const detailsChanged = ["first_name", "last_name", "email", "address"].some((k) => (customer[k] || "").trim() !== (saved[k] || "").trim());
  const detailsReady = complete(customer) && emailOk(customer.email);
  const p = order?.pricing;

  const saveCustomer = async () => {
    const body = { first_name: customer.first_name.trim(), last_name: customer.last_name.trim(), email: customer.email.trim(), address: customer.address.trim(), phone: customer.phone };
    const exists = await makeAuthenticatedRequest("GET", `customers?user_id=eq.${user.id}&select=id`);
    if (exists?.length) {
      await makeAuthenticatedRequest("PATCH", `customers?user_id=eq.${user.id}`, { headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(body) });
    } else {
      await makeAuthenticatedRequest("POST", "customers", { headers: { "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ ...body, user_id: user.id }) });
    }
    setSaved({ ...customer, ...body });
    setEditing(false);
  };

  const pay = async () => {
    setProblem("");
    if (!detailsReady) {
      setEditing(true);
      setProblem(complete(customer) ? "Please check your email address." : "Please fill in your details first.");
      return;
    }
    if (!docCheck) {
      setDocOpen(true);
      setProblem(DOCS_MISSING);
      docsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    if (!agree) {
      setProblem("Please accept the Cancellation Policy and Terms of Service.");
      return;
    }
    setPhase("paying");
    try {
      if (detailsChanged || editing) {
        setBusy("Saving your details…");
        await saveCustomer();
      }
      setBusy("Checking the car is free…");
      const free = await checkAvailability(car.id, pickup, returnTime);
      if (!free.ok) throw new Error(free.message);
      setBusy("Holding the car for you…");
      const held = await holdCar(car.id, user.id, pickup, returnTime);
      if (!held.ok) throw new Error(held.message);
      const o = order || (await createOrder({ carId: car.id, pickup, returnTime, couponCode, handover, docCheck: orderDoc }));
      if (!(await loadRazorpay())) throw new Error("We couldn't open the payment window. Please check your connection and try again.");
      setBusy("Complete the payment in the Razorpay window…");

      const rzp = new window.Razorpay({
        key: o.key,
        amount: Math.round(o.pricing.total * 100),
        currency: "INR",
        order_id: o.orderId,
        name: "MM Miles",
        description: carName,
        image: "/logo.png",
        prefill: { name: `${customer.first_name} ${customer.last_name}`.trim(), email: customer.email, contact: customer.phone },
        notes: { vehicle_id: String(car.id), user_id: user.id },
        theme: { color: "#22222e" },
        modal: {
          ondismiss: () => {
            setBusy("");
            setPhase("ready");
          },
        },
        handler: async (resp) => {
          const pid = resp.razorpay_payment_id;
          setPaymentId(pid);
          setBusy("Payment received. Confirming your booking…");
          try {
            const bookingId = await saveBooking({ userId: user.id, car, pickup, returnTime, pricing: o.pricing, couponCode, paymentId: pid, orderId: resp.razorpay_order_id });
            await completeBooking({ carId: car.id, bookingId, paymentId: pid, expectedAmount: o.pricing.total });
            setBusy("");
            setPhase("done");
          } catch (err) {
            console.error("Booking after payment failed:", err);
            setBusy("");
            setPhase("failed");
          }
        },
      });
      rzp.on?.("payment.failed", (r) => {
        setBusy("");
        setPhase("ready");
        setProblem(r?.error?.description ? `${r.error.description} Please try again.` : "The payment didn't go through. Please try again.");
      });
      rzp.open();
    } catch (e) {
      setBusy("");
      setPhase("ready");
      setProblem(e.message || "Something went wrong. Please try again.");
      priceIt(); // a fresh order for the next try
    }
  };

  const digilockerHref = `/api/auth/digilocker?for=renter&back=${encodeURIComponent(returnUrl)}`;
  const back = () => phase !== "paying" && onBack();

  // Picking DigiLocker before it's verified goes to DigiLocker (it comes back here picked); any
  // other pick sets the choice and hides the other one
  const chooseDocs = (which) => {
    if (which === "digilocker" && !kyc.verified) {
      window.location.assign(digilockerHref);
      return;
    }
    setDocCheck(which);
    setDocOpen(false);
    setProblem((m) => (m === DOCS_MISSING ? "" : m));
  };

  // Edit: both choices shown again; focus moves to the current pick (the Edit link hides)
  const editDocs = () => {
    setDocEdited(true);
    setDocOpen(true);
    requestAnimationFrame(() => docsRef.current?.querySelector('[role="radio"][aria-checked="true"]')?.focus());
  };

  if (phase === "done" || phase === "failed") {
    const ok = phase === "done";
    return (
      <div className={styles.done}>
        <span className={`${styles.doneIcon} ${ok ? "" : styles.doneIconWarn}`} aria-hidden="true">
          {ok ? <PartyPopper size={30} strokeWidth={1.8} /> : <CircleAlert size={30} strokeWidth={1.8} />}
        </span>
        <h2 id="confirm-title" ref={headingRef} tabIndex={-1} className={styles.doneTitle}>
          {ok ? `Your ${carName} is booked` : "Payment received, booking not finished"}
        </h2>
        {ok ? (
          <p className={styles.doneText}>
            {whenFrom} to {whenTo}. We&apos;ve sent the details on WhatsApp. Your pickup code is in My trips: tell it to the host when you get the car.
          </p>
        ) : (
          <p className={styles.doneText}>
            Please contact support with your Payment ID <strong>{paymentId}</strong> and we&apos;ll sort it out right away.
          </p>
        )}
        {ok ? (
          <Link href="/dashboard?tab=orders" className={styles.payBtn}>
            View my trip
          </Link>
        ) : (
          <button type="button" className={styles.payBtn} onClick={() => window.dispatchEvent(new Event("open-chat"))}>
            Chat with us
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={styles.step}>
      <div className={styles.head}>
        <button type="button" className={styles.back} onClick={back} aria-label="Back to your trip" disabled={phase === "paying"}>
          <ArrowLeft size={18} strokeWidth={2.2} />
        </button>
        <h2 id="confirm-title" ref={headingRef} tabIndex={-1} className={styles.title}>
          Confirm and pay
        </h2>
      </div>

      <div className={styles.scroll}>
        {/* The trip */}
        <div className={styles.trip}>
          <p className={styles.line}>
            <CalendarDays size={16} strokeWidth={2} aria-hidden="true" />
            <span>
              {whenFrom} to {whenTo}
            </span>
          </p>
          <p className={styles.line}>
            {handover === "delivery" ? <Truck size={16} strokeWidth={2} aria-hidden="true" /> : <MapPin size={16} strokeWidth={2} aria-hidden="true" />}
            <span>{handover === "delivery" ? "Home delivery by the host (fee paid to the host)" : "Pick up at the host's location"}</span>
          </p>
          <button type="button" className={styles.link} onClick={back} disabled={phase === "paying"}>
            Change
          </button>
        </div>

        {phase === "loading" ? (
          <div className={styles.loading} aria-busy="true" aria-label="Loading your details">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <>
            {/* Your details */}
            <section className={styles.block} aria-labelledby="pay-details">
              <div className={styles.blockHead}>
                <h3 id="pay-details" className={styles.blockTitle}>
                  <UserRound size={16} strokeWidth={2.2} aria-hidden="true" />
                  Your details
                </h3>
                {!editing && (
                  <button type="button" className={styles.link} onClick={() => setEditing(true)}>
                    Edit
                  </button>
                )}
              </div>
              {editing ? (
                <div className={styles.form}>
                  {!complete(saved) && <p className={styles.hint}>Complete your profile to book. We save it for next time.</p>}
                  <div className={styles.row2}>
                    <label className={styles.field}>
                      <span>First name</span>
                      <input value={customer.first_name} onChange={(e) => setCustomer({ ...customer, first_name: e.target.value })} autoComplete="given-name" />
                    </label>
                    <label className={styles.field}>
                      <span>Last name</span>
                      <input value={customer.last_name} onChange={(e) => setCustomer({ ...customer, last_name: e.target.value })} autoComplete="family-name" />
                    </label>
                  </div>
                  <label className={styles.field}>
                    <span>Email</span>
                    <input type="email" value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} autoComplete="email" />
                  </label>
                  <label className={styles.field}>
                    <span>{handover === "delivery" ? "Delivery address" : "Your address"}</span>
                    <input value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} autoComplete="street-address" />
                  </label>
                </div>
              ) : (
                <p className={styles.summary}>
                  <strong>
                    {customer.first_name} {customer.last_name}
                  </strong>
                  <span>{customer.email}</span>
                  <span>{customer.address}</span>
                </p>
              )}
            </section>

            {/* Driving licence and Aadhaar: pick one; the other is hidden until Edit */}
            <section ref={docsRef} className={styles.block} aria-labelledby="pay-docs">
              <div className={`${styles.blockHead} ${styles.docsHead}`}>
                <h3 id="pay-docs" className={styles.blockTitle}>
                  <IdCard size={16} strokeWidth={2.2} aria-hidden="true" />
                  Driving licence and Aadhaar
                </h3>
                {/* always rendered (hidden until a pick) so the cards don't jump when it appears */}
                <button type="button" className={`${styles.link} ${docSet ? "" : styles.linkHidden}`} onClick={editDocs} aria-label="Edit how you'll show your driving licence and Aadhaar">
                  Edit
                </button>
              </div>
              {digilocker?.status === "success" && kyc.verified && <p className={styles.good}>Verified with DigiLocker. You&apos;re all set.</p>}
              {digilocker?.status === "failed" && <p className={styles.bad}>{digilocker.error || "DigiLocker verification didn't finish."} You can try again, or show the originals instead.</p>}
              <div className={`${styles.options} ${docSet ? styles.optionsSet : docEdited ? styles.optionsReveal : ""}`} role="radiogroup" aria-labelledby="pay-docs">
                {/* Once one is picked only that one shows; Edit brings the other back */}
                {/* DigiLocker: always offered; once verified it's picked for you */}
                {(!docSet || docCheck === "digilocker") && (
                  <div className={`${styles.option} ${docCheck === "digilocker" ? styles.optionOn : ""}`}>
                    <button type="button" role="radio" aria-checked={docCheck === "digilocker"} className={styles.optionMain} onClick={() => chooseDocs("digilocker")}>
                      <span className={styles.optionIcon} aria-hidden="true">
                        <Fingerprint size={18} strokeWidth={2} />
                      </span>
                      <span className={styles.optionBody}>
                        <span className={styles.optionName}>Verify with DigiLocker</span>
                        <span className={styles.optionText}>{kyc.verified ? "Verified. Nothing to show the host, now or on later trips." : "Quick and paperless. Do it once and every later trip is faster too."}</span>
                      </span>
                      {kyc.verified ? (
                        <span className={styles.optionTag}>
                          <BadgeCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                          Verified
                        </span>
                      ) : (
                        <span className={styles.optionGo}>Verify now</span>
                      )}
                    </button>
                  </div>
                )}
                {(!docSet || docCheck === "host") && (
                  <div className={`${styles.option} ${docCheck === "host" ? styles.optionOn : ""}`}>
                    <button type="button" role="radio" aria-checked={docCheck === "host"} className={styles.optionMain} onClick={() => chooseDocs("host")}>
                      <span className={styles.optionIcon} aria-hidden="true">
                        <IdCard size={18} strokeWidth={2} />
                      </span>
                      <span className={styles.optionBody}>
                        <span className={styles.optionName}>{handover === "delivery" ? "Show the originals at delivery" : "Show the originals at pickup"}</span>
                        <span className={styles.optionText}>Bring your original driving licence and Aadhaar card. The host checks them before handing over the keys.</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Price */}
            <section className={styles.block} aria-label="Price">
              {p ? (
                <dl className={styles.lines}>
                  <div>
                    <dt>Trip price (all-in)</dt>
                    <dd>{formatINR(p.costs?.totalBeforeDiscount ?? p.total + (p.discount || 0))}</dd>
                  </div>
                  {p.offer?.amount > 0 && (
                    <div className={styles.saving}>
                      <dt>{p.offer.label}</dt>
                      <dd>−{formatINR(p.offer.amount)}</dd>
                    </div>
                  )}
                  {p.couponDiscount > 0 && (
                    <div className={styles.saving}>
                      <dt>Coupon {couponCode}</dt>
                      <dd>−{formatINR(p.couponDiscount)}</dd>
                    </div>
                  )}
                  <div className={styles.total}>
                    <dt>To pay now</dt>
                    <dd>{formatINR(p.total)}</dd>
                  </div>
                </dl>
              ) : orderError ? (
                <p className={styles.bad}>
                  {orderError}{" "}
                  <button type="button" className={styles.link} onClick={priceIt}>
                    Try again
                  </button>
                </p>
              ) : (
                <p className={styles.hint}>Getting your price…</p>
              )}
              {p?.couponNote && <p className={styles.hint}>{p.couponNote}</p>}
              {handover === "delivery" && <p className={styles.hint}>Home delivery is paid to the host: ₹500 for the first 5 km, then ₹25 for every extra km.</p>}
            </section>

            <label className={styles.terms}>
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span className={styles.tick} aria-hidden="true">
                <Check size={13} strokeWidth={3} />
              </span>
              <span>
                I agree to the{" "}
                <a href="/refund" target="_blank" rel="noopener noreferrer">
                  Cancellation Policy
                </a>{" "}
                and{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer">
                  Terms of Service
                </a>
                .
              </span>
            </label>
          </>
        )}
      </div>

      <div className={styles.foot}>
        {problem && (
          <p className={styles.problem} role="alert">
            <CircleAlert size={16} strokeWidth={2.2} aria-hidden="true" />
            {problem}
          </p>
        )}
        {busy && (
          <p className={styles.busy} aria-live="polite">
            {busy}
          </p>
        )}
        <button type="button" className={styles.payBtn} onClick={pay} disabled={phase !== "ready" || !p}>
          <Lock size={16} strokeWidth={2.2} aria-hidden="true" />
          {p ? `Pay ${formatINR(p.total)}` : "Pay"}
        </button>
        <p className={styles.secure}>Secure payment by Razorpay. You can cancel as per the policy above.</p>
      </div>
    </div>
  );
}
