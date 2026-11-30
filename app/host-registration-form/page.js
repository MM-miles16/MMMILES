"use client";
// Host registration, step 1 of 3: your profile (name, email, address). Logged-in only. The answers
// are kept in localStorage (hreg_*) so they survive the DigiLocker round trip in step 2.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import RegShell, { Field } from "./RegShell";
import styles from "./reg.module.css";

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((e || "").trim());

export default function HostRegistrationForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [tried, setTried] = useState(false);
  const [left, setLeft] = useState({}); // fields the person has typed in and left
  const refs = { fullName: useRef(null), email: useRef(null), address: useRef(null) };

  // Earlier answers, and logged-in only
  useEffect(() => {
    setFullName(localStorage.getItem("hreg_full_name") || "");
    setEmail(localStorage.getItem("hreg_email") || "");
    setAddress(localStorage.getItem("hreg_address") || "");

    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/session");
        const data = res.ok ? await res.json() : null;
        if (!data?.authenticated) router.push("/login?redirect=/host-registration-form");
      } catch (e) {
        console.error("Auth check failed", e);
        router.push("/login?redirect=/host-registration-form");
      }
    };
    checkAuth();
  }, [router]);

  const errors = {
    fullName: fullName.trim().length < 2 ? "Please enter your full name." : "",
    email: !email.trim() ? "Please enter your email address." : !emailOk(email) ? "That email address doesn't look right." : "",
    address: address.trim().length < 6 ? "Please enter your address." : "",
  };

  const next = (e) => {
    e.preventDefault();
    setTried(true);
    const first = Object.keys(errors).find((k) => errors[k]);
    if (first) {
      refs[first].current?.focus();
      return;
    }
    localStorage.setItem("hreg_full_name", fullName.trim());
    localStorage.setItem("hreg_email", email.trim());
    localStorage.setItem("hreg_address", address.trim());
    router.push("/host-registration-form/verify-profile");
  };

  // Errors show after Continue, or once you leave a field you've typed something wrong into
  const values = { fullName, email, address };
  const err = (k) => (tried || (left[k] && values[k].trim()) ? errors[k] : "");
  const leave = (k) => () => setLeft((l) => ({ ...l, [k]: true }));
  const describe = (k, hint) => (err(k) ? `${k}-error` : hint ? `${k}-hint` : undefined);

  return (
    <RegShell step={1} title="Tell us about yourself" lead="These details set up your host account.">
      <form className={styles.form} onSubmit={next} noValidate>
        <Field id="fullName" label="Full name" hint="As it appears on your PAN or driving licence" error={err("fullName")}>
          <input
            ref={refs.fullName}
            id="fullName"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            onBlur={leave("fullName")}
            placeholder="e.g. Ravi Kumar"
            autoComplete="name"
            aria-invalid={!!err("fullName")}
            aria-describedby={describe("fullName", true)}
          />
        </Field>
        <Field id="email" label="Email" hint="We'll send booking and payout updates here" error={err("email")}>
          <input
            ref={refs.email}
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={leave("email")}
            placeholder="name@example.com"
            autoComplete="email"
            aria-invalid={!!err("email")}
            aria-describedby={describe("email", true)}
          />
        </Field>
        <Field id="address" label="Address" hint="Your home or business address" error={err("address")}>
          <textarea
            ref={refs.address}
            id="address"
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={leave("address")}
            placeholder="House or flat, street, area, city"
            autoComplete="street-address"
            aria-invalid={!!err("address")}
            aria-describedby={describe("address", true)}
          />
        </Field>

        <button type="submit" className={styles.primary}>
          Continue to verification
        </button>
        <p className={styles.fine}>
          <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
          Your details are only used for your host account.
        </p>
      </form>
    </RegShell>
  );
}
