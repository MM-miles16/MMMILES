"use client";
// Login with a mobile number and a one-time code sent on WhatsApp (no passwords, no Google).
// Left: animated characters who react to what you do (LoginBuddies). Right: the form.
// Step 1: +91 number, "Get code on WhatsApp". Step 2: four code boxes (auto-verify when full,
// paste and phone autofill supported), resend after the server's 60-second wait.
// After a correct code: phones hide everything and play a full-screen celebration, then move on;
// computers go straight to the next page (no celebration).
// The data side is unchanged: /api/auth/session, /api/auth/send-otp, /api/auth/verify-otp, and
// the same-site ?redirect= check.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, CircleAlert, CircleCheck, Clock, RotateCcw, ShieldCheck } from "lucide-react";
import ui from "../components/landing/ui.module.css";
import LoginBuddies from "./LoginBuddies";
import styles from "./login.module.css";

const RESEND_AFTER = 60; // seconds; the server refuses a new code sooner

// Where to go after login: the ?redirect= page if it's on this site, otherwise the dashboard.
// Only same-site paths are allowed, so a link like ?redirect=https://other-site can't send people
// elsewhere after they log in. (URLSearchParams already decodes the value.)
function safeRedirect() {
  const target = new URLSearchParams(window.location.search).get("redirect");
  return target && target.startsWith("/") && !target.startsWith("//") && !target.startsWith("/\\") ? target : "/dashboard";
}

// Digits only; a pasted "+91 98765 43210" or "098765 43210" becomes "9876543210"
function cleanPhone(value) {
  let d = value.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

const showPhone = (p) => (p.length > 5 ? `${p.slice(0, 5)} ${p.slice(5)}` : p);

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(0); // bumps on every error, for the head shake
  const [shaking, setShaking] = useState(false);
  const [focused, setFocused] = useState(false);
  // After a correct code: phones play a full-screen celebration, computers go straight on
  const [celebrating, setCelebrating] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // A brand-new number: the button says "Creating your account…" instead of "Checking…"
  const [newAccount, setNewAccount] = useState(false);
  const verified = celebrating || leaving;
  const [wait, setWait] = useState(0);
  // Number step: the server's "wait N seconds before a new code", counted down live
  const [cooldown, setCooldown] = useState(0);
  const [cooldownFrom, setCooldownFrom] = useState(0); // where it started (announced once)

  const phoneRef = useRef(null);
  const otpRowRef = useRef(null);
  const boxes = useRef([]);

  const valid = /^[0-9]{10}$/.test(phone);

  // Computers: the number field is ready to type in. Phones: no keyboard popping up on arrival.
  useEffect(() => {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) phoneRef.current?.focus();
  }, []);

  // Already logged in (valid cookie session): go straight on
  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/auth/session");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) router.push(safeRedirect());
        }
      } catch (e) {
        console.error(e);
      }
    };
    checkSession();
  }, [router]);

  // Resend countdown
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // "Please wait N seconds" counts down; at 0 the message goes and the button works again
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // A short shake for each error
  useEffect(() => {
    if (!flash) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 1100);
    return () => clearTimeout(t);
  }, [flash]);

  // Step 2 opens with the first box ready
  useEffect(() => {
    if (step === 2) boxes.current[0]?.focus();
  }, [step]);

  const fail = (msg) => {
    setError(msg);
    setFlash((n) => n + 1);
  };

  const sendCode = async (e) => {
    e?.preventDefault();
    if (!/^[0-9]{10}$/.test(phone)) {
      fail("Enter your 10-digit mobile number.");
      phoneRef.current?.focus();
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `91${phone}` }),
      });
      const data = await res.json();
      // Asked again too soon: the server says how long to wait (older replies only say it in words)
      const retryAfter = res.status === 429 ? Number(data.retryAfter) || Number(/(\d+)\s*second/i.exec(data.error || "")?.[1]) || 0 : 0;
      if (res.ok) {
        setOtp(["", "", "", ""]);
        setStep(2);
        setWait(RESEND_AFTER);
        setCooldown(0);
      } else if (retryAfter > 0) {
        if (step === 2) setWait(retryAfter); // the resend timer shows it
        else {
          setCooldown(retryAfter);
          setCooldownFrom(retryAfter);
          setFlash((n) => n + 1);
        }
      } else fail(data.error || "We couldn't send the code. Please try again.");
    } catch (err) {
      console.error(err);
      fail("Something went wrong while sending the code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const verify = async (entered = otp.join("")) => {
    if (entered.length !== 4) {
      fail("Enter all 4 digits of the code.");
      return;
    }
    let done = false;
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `91${phone}`, otp: entered }),
      });
      const data = await res.json();
      if (res.ok) {
        done = true;
        setNewAccount(data.isNew === true);
        localStorage.removeItem("auth_token"); // clear any legacy token
        window.dispatchEvent(new Event("auth-change")); // the header updates at once
        const target = safeRedirect();
        if (window.matchMedia("(max-width: 760px)").matches) {
          // Phones: everything else goes, the characters celebrate, then on to the next page
          const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          setCelebrating(true);
          setLoading(false);
          router.prefetch(target);
          setTimeout(() => router.push(target), calm ? 900 : 1900);
        } else {
          // Computers: no celebration, straight on (the button keeps showing it's working)
          setLeaving(true);
          router.push(target);
        }
      } else {
        fail(data.error || "That code didn't match. Please try again.");
        setOtp(["", "", "", ""]);
        boxes.current[0]?.focus();
      }
    } catch (err) {
      console.error(err);
      fail("Something went wrong while checking the code. Please try again.");
    } finally {
      if (!done) setLoading(false);
    }
  };

  // Typing one digit moves on; a whole code (paste, phone autofill) fills every box
  const typeDigit = (value, index) => {
    const digits = value.replace(/\D/g, "");
    if (error) setError("");
    if (digits.length > 1) {
      const next = [...otp];
      digits
        .slice(0, 4 - index)
        .split("")
        .forEach((d, k) => (next[index + k] = d));
      setOtp(next);
      const last = Math.min(index + digits.length, 4) - 1;
      boxes.current[last]?.focus();
      if (next.every(Boolean)) verify(next.join(""));
      return;
    }
    const next = [...otp];
    next[index] = digits;
    setOtp(next);
    if (digits && index < 3) boxes.current[index + 1]?.focus();
    if (next.every(Boolean)) verify(next.join(""));
  };

  const onBoxKey = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      e.preventDefault();
      const next = [...otp];
      next[index - 1] = "";
      setOtp(next);
      boxes.current[index - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && index > 0) boxes.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < 3) boxes.current[index + 1]?.focus();
  };

  const onPaste = (e) => {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    e.preventDefault();
    if (!digits) return;
    const next = ["", "", "", ""].map((_, i) => digits[i] || "");
    setOtp(next);
    boxes.current[Math.min(digits.length, 4) - 1]?.focus();
    if (digits.length === 4) verify(digits);
  };

  const changeNumber = () => {
    setStep(1);
    setError("");
    setOtp(["", "", "", ""]);
    setTimeout(() => phoneRef.current?.focus(), 50);
  };

  // What the characters do
  let mood = "idle";
  if (celebrating) mood = "happy";
  else if (leaving) mood = "waiting"; // computers: calm while the next page opens
  else if (shaking) mood = "error";
  else if (loading) mood = step === 1 ? "busy" : "checking";
  else if (step === 1) mood = focused ? (valid ? "valid" : "typing") : "idle";
  else mood = focused ? "private" : "waiting";

  // Focus leaving the form for good (not just moving between the code boxes)
  const formFocus = {
    onFocus: () => setFocused(true),
    onBlur: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
    },
  };

  // The number step's wait message, live (screen readers hear it once, not every second)
  const waitText = step === 1 && cooldown > 0 ? `Please wait ${cooldown} second${cooldown === 1 ? "" : "s"} before requesting a new code.` : "";
  const shownError = waitText || error;
  const errorLine = shownError && (
    <p className={styles.error} role={waitText ? undefined : "alert"} aria-hidden={waitText ? true : undefined}>
      <CircleAlert size={16} strokeWidth={2.2} aria-hidden="true" />
      {shownError}
    </p>
  );

  return (
    <main className={`${ui.homeType} ${styles.page} ${celebrating ? styles.celebrating : ""}`} data-mm>
      {celebrating && (
        <p className={styles.srOnly} role="status">
          You&apos;re logged in. Taking you on.
        </p>
      )}
      <div className={`${ui.container} ${styles.shell}`}>
        <LoginBuddies mood={mood} celebrate={celebrating} lookAt={step === 1 ? phoneRef.current?.parentElement : otpRowRef.current} />

        <section className={styles.panel}>
          {step === 1 ? (
            <form key="phone" className={styles.form} onSubmit={sendCode} noValidate {...formFocus}>
              <h1 className={styles.title}>Log in</h1>
              <p className={styles.lead}>Enter your mobile number and we&apos;ll send a 4-digit code on WhatsApp.</p>

              <label className={styles.label} htmlFor="login-phone">
                Mobile number
              </label>
              <div className={`${styles.field} ${shownError ? styles.fieldError : ""} ${shaking ? styles.shake : ""}`}>
                <span className={styles.prefix}>+91</span>
                <input
                  ref={phoneRef}
                  id="login-phone"
                  className={styles.input}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="98765 43210"
                  value={showPhone(phone)}
                  onChange={(e) => {
                    setPhone(cleanPhone(e.target.value));
                    if (error) setError("");
                    if (cooldown) setCooldown(0); // the wait is per number
                  }}
                  aria-invalid={!!shownError}
                  aria-describedby={shownError ? "login-error" : undefined}
                />
                <span className={`${styles.ok} ${valid ? styles.okOn : ""}`} aria-hidden="true">
                  <CircleCheck size={20} strokeWidth={2.2} />
                </span>
              </div>
              {shownError && <div id="login-error">{errorLine}</div>}
              {waitText && (
                <p className={styles.srOnly} role="status">
                  Please wait {cooldownFrom} seconds before requesting a new code.
                </p>
              )}

              <button type="submit" className={`${styles.primary} ${loading ? styles.busy : ""} ${cooldown > 0 ? styles.primaryWait : ""}`} disabled={loading || cooldown > 0}>
                {loading ? (
                  "Sending code…"
                ) : (
                  "Get code on WhatsApp"
                )}
              </button>

              <p className={styles.note}>
                <ShieldCheck size={16} strokeWidth={2.2} aria-hidden="true" />
                New here? Logging in creates your account.
              </p>
              <p className={styles.fine}>
                By continuing you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.
              </p>
            </form>
          ) : (
            <form
              key="code"
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                verify();
              }}
              noValidate
              {...formFocus}
            >
              <button type="button" className={styles.back} onClick={changeNumber}>
                <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
                Change number
              </button>
              <h1 className={styles.title}>Enter the code</h1>
              <p className={styles.lead}>
                We sent a 4-digit code on WhatsApp to <strong>+91 {showPhone(phone)}</strong>.
              </p>

              <div ref={otpRowRef} className={`${styles.otp} ${shaking ? styles.shake : ""}`} role="group" aria-label="4-digit code">
                {otp.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => (boxes.current[i] = el)}
                    className={`${styles.box} ${digit ? styles.boxFilled : ""} ${error ? styles.fieldError : ""}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    maxLength={i === 0 ? 4 : 1}
                    value={digit}
                    onChange={(e) => typeDigit(e.target.value, i)}
                    onKeyDown={(e) => onBoxKey(e, i)}
                    onPaste={onPaste}
                    onFocus={(e) => e.target.select()}
                    aria-label={`Digit ${i + 1}`}
                    disabled={verified}
                  />
                ))}
              </div>
              {errorLine}

              <button type="submit" className={`${styles.primary} ${loading ? styles.busy : ""}`} disabled={loading || verified}>
                {leaving && newAccount ? "Creating your account…" : leaving || loading ? "Checking…" : "Verify and continue"}
              </button>

              <div className={styles.resendRow}>
                <span className={styles.expiry}>
                  <Clock size={15} strokeWidth={2.2} aria-hidden="true" />
                  The code works for 2 minutes
                </span>
                {wait > 0 ? (
                  <span className={styles.wait} aria-live="polite">
                    Resend in 0:{String(wait).padStart(2, "0")}
                  </span>
                ) : (
                  <button type="button" className={styles.resend} onClick={() => sendCode()} disabled={loading || verified}>
                    <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
                    Resend code
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
