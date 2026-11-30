"use client";
// Host registration, step 2 of 3: verify with DigiLocker. "Verify with DigiLocker" saves the name
// from step 1 (/api/host/kyc/prepare) and opens DigiLocker; it comes back here with ?status=success
// or ?status=failed&error=…. A host who verified earlier is shown as verified straight away.
import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BadgeCheck, CircleAlert, Lock } from "lucide-react";
import RegShell from "../RegShell";
import styles from "../reg.module.css";

function VerifyProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("pending"); // pending | verifying | success | failed
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const s = searchParams.get("status");
    if (s === "success") setStatus("success");
    else if (s === "failed") {
      setStatus("failed");
      setErrorMessage(searchParams.get("error") || "Verification didn't finish. Please try again.");
    }
  }, [searchParams]);

  // Verified on an earlier visit with the same name as step 1: no need to do it again (a changed
  // name goes through DigiLocker again, so the new name is the one saved)
  useEffect(() => {
    if (searchParams.get("status")) return;
    const name = (localStorage.getItem("hreg_full_name") || "").trim().toLowerCase();
    fetch("/api/host/kyc")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.verified && name && (d.kyc?.declared_name || "").trim().toLowerCase() === name) setStatus("success");
      })
      .catch(() => {});
  }, [searchParams]);

  const verify = () => {
    const declaredName = localStorage.getItem("hreg_full_name") || "";
    if (!declaredName.trim()) {
      router.replace("/host-registration-form");
      return;
    }
    setStatus("verifying");
    fetch("/api/host/kyc/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ declaredName }),
    })
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || "Could not start verification.");
        }
        window.location.assign("/api/auth/digilocker");
      })
      .catch((error) => {
        setStatus("failed");
        setErrorMessage(error.message || "Could not start verification.");
      });
  };

  return (
    <RegShell
      step={2}
      title="Verify your identity"
      lead="We verify every host with DigiLocker, the Government of India's secure document wallet."
    >
      <div className={styles.form}>
        {/* DigiLocker: what happens, and the button */}
        <div className={`${styles.digi} ${status === "success" ? styles.digiDone : ""}`}>
          <div className={styles.digiTop}>
            <Image src="/digilocker.webp" alt="DigiLocker" width={56} height={64} className={styles.digiLogo} />
            <ol className={styles.digiSteps}>
              <li>Sign in to DigiLocker</li>
              <li>Share your PAN or driving licence</li>
              <li>You come back here automatically</li>
            </ol>
          </div>
          {status === "success" ? (
            <p className={styles.good} role="status">
              <BadgeCheck size={18} strokeWidth={2.2} aria-hidden="true" />
              Verified with DigiLocker. You&apos;re ready for the last step.
            </p>
          ) : (
            <button type="button" className={styles.digiBtn} onClick={verify} disabled={status === "verifying"}>
              {status === "verifying" ? "Opening DigiLocker…" : "Verify with DigiLocker"}
            </button>
          )}
          {status === "verifying" && <p className={styles.digiWait}>Opening the secure DigiLocker page. Please don&apos;t close this tab.</p>}
        </div>

        {status === "failed" && (
          <div className={styles.bad} role="alert">
            <CircleAlert size={18} strokeWidth={2.2} aria-hidden="true" />
            <div>
              <strong>Verification didn&apos;t finish</strong>
              <span>{errorMessage}</span>
              <span className={styles.badActions}>
                <button type="button" onClick={() => setStatus("pending")}>
                  Try again
                </button>
                <Link href="/contact">Contact us</Link>
              </span>
            </div>
          </div>
        )}

        <p className={styles.fine}>
          <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
          We never see your DigiLocker password. You choose what to share.
        </p>

        <div className={styles.actions}>
          <Link href="/host-registration-form" className={styles.back}>
            <ArrowLeft size={17} strokeWidth={2.2} aria-hidden="true" />
            Back
          </Link>
          <button
            type="button"
            className={styles.primary}
            disabled={status !== "success"}
            onClick={() => router.push("/host-registration-form/confirmation")}
          >
            Continue
          </button>
        </div>
      </div>
    </RegShell>
  );
}

export default function VerifyProfile() {
  return (
    <Suspense fallback={null}>
      <VerifyProfileContent />
    </Suspense>
  );
}
