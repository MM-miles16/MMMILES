"use client";
// The frame every host-registration screen sits in: the site header stays on top, and under it one
// big card split in two:
//  - left half: the step's 3D illustration, the whole scene at its natural size on a matching grey
//    (the same pictures as before; their baked-in label is cropped off and rebuilt as a real badge)
//    and a short reassurance note; it stays in view while a long form scrolls
//  - right half: the stepper, the step's title, one line of context and the form
//  - phones and tablets: the illustration as a short banner at the top of the card, then the form
// The success screen uses the same card (step 4: every step ticked) with the envelope picture.
import Image from "next/image";
import { Check, CircleAlert } from "lucide-react";
import useNoFocusZoomOnIOS from "@/lib/useNoFocusZoomOnIOS"; // the fields use 14px text on phones
import ui from "../components/landing/ui.module.css";
import styles from "./reg.module.css";

export const STEPS = ["Profile", "Verify", "Confirm"];

const VISUALS = {
  1: {
    src: "/Best-car-hosting-registration1.webp",
    badge: "Trusted by hosts",
    title: "Takes about 3 minutes",
    text: "Keep your PAN or driving licence handy for the next step.",
  },
  2: {
    src: "/Best-car-hosting-registration2.webp",
    badge: "Every renter is verified",
    title: "Verified on both sides",
    text: "You verify once with DigiLocker, and every renter is verified before they can book your car.",
  },
  3: {
    src: "/Best-car-hosting-registration3.webp",
    badge: "Paid within 7 days",
    title: "Keep 80% or more",
    text: "We cap our commission at 20% and pay you within 7 days of every trip.",
  },
  4: {
    src: "/success-mail.webp",
    title: "Welcome to MM Miles hosting",
    text: "Keep 80% or more of every booking, paid within 7 days of every trip.",
    flat: true,
  },
};

// Profile, Verify, Confirm: done steps ticked, the current one dark, joined by a line
export function Stepper({ step }) {
  return (
    <ol className={styles.stepper} aria-label={step > STEPS.length ? "All steps done" : `Step ${step} of ${STEPS.length}`}>
      {STEPS.map((name, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "now" : "next";
        return (
          <li key={name} className={styles[state]} aria-current={state === "now" ? "step" : undefined}>
            <span className={styles.stepDot} aria-hidden="true">
              {state === "done" ? <Check size={13} strokeWidth={3} /> : n}
            </span>
            <span className={styles.stepName}>{name}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function RegShell({ step, title, lead, children, titleId = "reg-title" }) {
  useNoFocusZoomOnIOS();
  const v = VISUALS[step];
  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm data-reg-flow>
      <div className={styles.frame}>
        <div className={styles.split}>
          <aside className={`${styles.visual} ${v.flat ? styles.visualFlat : ""}`} aria-hidden="true">
            <div className={styles.visualPin}>
              <span className={styles.artFrame}>
                <Image src={v.src} alt="" fill priority sizes="(max-width: 900px) 100vw, 50vw" className={styles.artImg} />
              </span>
              {/* the success screen has no badge, just the envelope with the welcome note under it */}
              {!v.flat && (
                <span className={styles.badge}>
                  <span className={styles.badgeCheck}>
                    <Check size={14} strokeWidth={3} />
                  </span>
                  {v.badge}
                </span>
              )}
              <div className={styles.note}>
                <strong>{v.title}</strong>
                <span>{v.text}</span>
              </div>
            </div>
          </aside>

          <section className={styles.panel} aria-labelledby={titleId}>
            <div className={styles.card}>
              <Stepper step={step} />
              <h1 id={titleId} className={styles.title}>
                {title}
              </h1>
              {lead && <p className={styles.lead}>{lead}</p>}
              {children}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

// A labelled field with an optional hint, and an error line (with an icon) when something's wrong
export function Field({ id, label, hint, error, children }) {
  return (
    <div className={`${styles.field} ${error ? styles.fieldBad : ""}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className={styles.fieldError} id={`${id}-error`} role="alert">
          <CircleAlert size={14} strokeWidth={2.4} aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p className={styles.fieldHint} id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
