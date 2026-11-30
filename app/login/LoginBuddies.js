"use client";
// The login scene: four characters in the brand colours who react to what you do.
// - Their eyes follow the mouse; while you type they look at the field you are typing in.
// - Typing the code: two look away and two close their eyes ("we're not peeking").
// - A valid number gets a little hop; a wrong code gets a head shake; logging in gets a jump.
// - They blink now and then.
// - celebrate (phones, after a correct code): the scene fills the screen with a tick, "You're in!"
//   and confetti while they jump.
// Purely decorative (aria-hidden): the page carries every message itself.
import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import styles from "./login.module.css";

// Confetti strips: where they start (%), sideways drift, spin, delay, fall time, colour
const COLOURS = ["var(--mm-lavender-deep)", "#8ecbf1", "var(--mm-midnight)", "var(--mm-lavender)", "#ffffff"];
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  "--x": `${(i * 37) % 100}%`,
  "--dx": `${((i * 53) % 60) - 30}px`,
  "--r": `${(i * 71) % 360}deg`,
  "--d": `${((i * 29) % 70) / 100}s`,
  "--t": `${1.3 + ((i * 17) % 7) / 10}s`,
  "--c": COLOURS[i % COLOURS.length],
}));

// Moods where everyone looks at the field (or button) in use
const LOOK_AT_FIELD = ["typing", "valid", "busy", "checking", "error"];

const Eyes = ({ white }) =>
  [0, 1].map((i) =>
    white ? (
      <i key={i} className={styles.eye}>
        <b />
      </i>
    ) : (
      <i key={i} className={styles.dot} />
    )
  );

export default function LoginBuddies({ mood = "idle", lookAt = null, celebrate = false }) {
  const sceneRef = useRef(null);
  const pointer = useRef(null);

  useEffect(() => {
    const el = sceneRef.current;
    if (!el) return;
    let raf = 0;

    // Direction from the middle of the characters to a point, as a vector no longer than 1
    const toward = (px, py) => {
      const r = el.getBoundingClientRect();
      let x = (px - (r.left + r.width / 2)) / (r.width / 2);
      let y = (py - (r.top + r.height * 0.6)) / (r.height / 2);
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return [x, y];
    };

    const update = () => {
      raf = 0;
      let v = [0, 0];
      if (mood === "private") v = [-0.95, -0.55];
      else if (lookAt && LOOK_AT_FIELD.includes(mood)) {
        const t = lookAt.getBoundingClientRect();
        v = toward(t.left + t.width / 2, t.top + t.height / 2);
      } else if (pointer.current) v = toward(pointer.current[0], pointer.current[1]);
      el.style.setProperty("--lx", v[0].toFixed(3));
      el.style.setProperty("--ly", v[1].toFixed(3));
    };

    // Mouse and pen only: on touch screens they look at the field in use instead
    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      pointer.current = [e.clientX, e.clientY];
      if (!raf) raf = requestAnimationFrame(update);
    };
    const onResize = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
    };
  }, [mood, lookAt]);

  return (
    <div ref={sceneRef} className={styles.scene} data-mood={mood} aria-hidden="true">
      <span className={`${styles.glow} ${styles.glowA}`} />
      <span className={`${styles.glow} ${styles.glowB}`} />

      {celebrate && (
        <>
          <div className={styles.cheer}>
            <span className={styles.cheerTick}>
              <Check size={38} strokeWidth={3} />
            </span>
            <p className={styles.cheerTitle}>You&apos;re in!</p>
            <p className={styles.cheerText}>Let&apos;s get you driving.</p>
          </div>
          <div className={styles.confetti}>
            {CONFETTI.map((style, i) => (
              <i key={i} style={style} />
            ))}
          </div>
        </>
      )}

      <div className={styles.stage}>
        <div className={`${styles.buddy} ${styles.lav}`}>
          <span className={styles.face}>
            <Eyes white />
          </span>
        </div>
        <div className={`${styles.buddy} ${styles.mid}`}>
          <span className={styles.face}>
            <Eyes white />
          </span>
        </div>
        <div className={`${styles.buddy} ${styles.sky}`}>
          <span className={styles.face}>
            <Eyes />
          </span>
        </div>
        <div className={`${styles.buddy} ${styles.pill}`}>
          <span className={styles.face}>
            <Eyes />
            <span className={styles.mouth} />
          </span>
        </div>
      </div>
    </div>
  );
}
