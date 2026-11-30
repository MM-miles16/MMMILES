"use client";
// Host registration, step 3 of 3: check the details, choose home delivery, accept the terms and
// submit (/api/host/register). Needs the DigiLocker check from step 2; without it, it sends you back.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgeCheck, Check, IdCard, Info, Lock, Truck } from "lucide-react";
import RegShell, { Field } from "../RegShell";
import styles from "../reg.module.css";

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((e || "").trim());

export default function ConfirmationPage() {
  const router = useRouter();
  const [kyc, setKyc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);
  // Hosts who can bring the car to the customer: the car page then offers "Home delivery"
  const [homeDelivery, setHomeDelivery] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    setFullName(localStorage.getItem("hreg_full_name") || "");
    setEmail(localStorage.getItem("hreg_email") || "");
    setAddress(localStorage.getItem("hreg_address") || "");

    // The verified documents (server side); straight here without verifying → back to step 2
    fetch("/api/host/kyc")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to contact KYC API");
        return res.json();
      })
      .then((data) => {
        if (data.verified && data.kyc) {
          setKyc(data.kyc);
          setFullName(data.kyc.declared_name || "");
        } else {
          router.push("/host-registration-form/verify-profile?status=failed&error=Please complete DigiLocker verification first");
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to retrieve host KYC data:", err);
        setError("We couldn't load your verification. Please verify again.");
        setLoading(false);
      });
  }, [router]);

  const submit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!emailOk(email)) return setError("Please check your email address.");
    if (address.trim().length < 6) return setError("Please enter your address.");
    if (!termsAccepted) return setError("Please accept the Terms and Privacy Policy to continue.");
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/host/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email: email.trim(), address: address.trim(), homeDelivery }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Failed to submit host registration.");

      // Done: clear the saved answers. The entry before becomes Home, so Back never reopens a
      // finished DigiLocker step.
      localStorage.removeItem("hreg_full_name");
      localStorage.removeItem("hreg_email");
      localStorage.removeItem("hreg_address");
      sessionStorage.setItem("registered_host_name", fullName || "Host");
      window.history.replaceState(null, "", "/");
      router.push("/host-registration-form/success");
    } catch (err) {
      console.error("Submission error:", err);
      setError(err.message || "We couldn't complete your registration. Please try again.");
      setSubmitting(false);
    }
  };

  const nameDiffers = kyc?.aadhaar_name && fullName && fullName.toLowerCase() !== kyc.aadhaar_name.toLowerCase();

  return (
    <RegShell step={3} title="Review and submit" lead="Check your details, choose how you hand over your car, and you're done.">
      {loading ? (
        <div className={styles.loading} aria-busy="true" aria-label="Loading your verification">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          {/* Your details */}
          <section className={styles.block} aria-labelledby="sec-details">
            <h2 id="sec-details" className={styles.blockTitle}>
              Your details
            </h2>
            <Field id="fullName" label="Full name" hint={nameDiffers ? null : "From your profile. It can't be changed here."}>
              <span className={styles.readonly}>
                <Lock size={15} strokeWidth={2.2} aria-hidden="true" />
                <input id="fullName" value={fullName} readOnly aria-readonly="true" />
              </span>
            </Field>
            {nameDiffers && (
              <p className={styles.notice}>
                <Info size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  Your DigiLocker name is <strong>{kyc.aadhaar_name}</strong>. Your host profile will use the name you entered.
                </span>
              </p>
            )}
            <Field id="email" label="Email">
              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <Field id="address" label="Address">
              <textarea id="address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" />
            </Field>
          </section>

          {/* Verified identity */}
          <section className={styles.block} aria-labelledby="sec-identity">
            <h2 id="sec-identity" className={styles.blockTitle}>
              Verified identity
            </h2>
            <ul className={styles.idList}>
              {[
                ["PAN", kyc?.pan_number],
                ["Driving licence", kyc?.driving_licence],
              ].map(([label, ok]) => (
                <li key={label}>
                  <span className={styles.idName}>
                    <IdCard size={17} strokeWidth={2} aria-hidden="true" />
                    {label}
                  </span>
                  {ok ? (
                    <span className={styles.idOk}>
                      <BadgeCheck size={16} strokeWidth={2.2} aria-hidden="true" />
                      Verified
                    </span>
                  ) : (
                    <span className={styles.idNo}>Not shared</span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Hosting options */}
          <section className={styles.block} aria-labelledby="sec-options">
            <h2 id="sec-options" className={styles.blockTitle}>
              How you hand over your car
            </h2>
            <label className={styles.option}>
              <span className={styles.optionIcon} aria-hidden="true">
                <Truck size={18} strokeWidth={2} />
              </span>
              <span className={styles.optionText}>
                <strong>I can deliver my car</strong>
                <span>
                  Customers can choose home delivery. They pay you directly: ₹500 for the first 5 km, then ₹25 for every extra km.
                  Pickup from your address is always on.
                </span>
              </span>
              <input type="checkbox" role="switch" className={styles.switchInput} checked={homeDelivery} onChange={(e) => setHomeDelivery(e.target.checked)} />
              <span className={styles.switch} aria-hidden="true" />
            </label>
          </section>

          <label className={styles.terms}>
            <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />
            <span className={styles.tick} aria-hidden="true">
              <Check size={13} strokeWidth={3} />
            </span>
            <span>
              I agree to the{" "}
              <a href="/terms" target="_blank" rel="noopener noreferrer">
                Terms
              </a>{" "}
              and{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer">
                Privacy Policy
              </a>
              .
            </span>
          </label>

          {error && (
            <p className={styles.formError} role="alert">
              {error}
            </p>
          )}

          <div className={styles.actions}>
            <Link href="/host-registration-form/verify-profile" className={styles.back}>
              <ArrowLeft size={17} strokeWidth={2.2} aria-hidden="true" />
              Back
            </Link>
            <button type="submit" className={styles.primary} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit registration"}
            </button>
          </div>
        </form>
      )}
    </RegShell>
  );
}
