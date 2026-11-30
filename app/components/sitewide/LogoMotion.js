"use client";
// The header logo's little scene, on every screen size, every 10 seconds (LogoMotion.module.css).
// At rest it is just the logo, where it always was. Then:
//  1. a black sports car rolls in from the left edge of the screen, eases up to the M, and dashes it:
//     the M rocks on its base and the shock flips the letters of "MILES" upside down, one after
//     another
//  2. the car recoils, backs up, revs (shuddering, two exhaust puffs) and dashes again: the letters
//     flip back the right way up
//  3. a burnout (wheelspin, tyre smoke), then it races straight across the whole header, smoothly,
//     behind the logo's letters and the nav, and off the right edge of the screen; a glossy shine
//     sweeps across the logo
// The race distance (to the header's right edge) is measured from the live header as --race on the
// logo: on mount, on every resize and at the start of every cycle.
// Bold touches: a lavender impact burst and a little camera shake on each hit, a lavender racing
// stripe on the car, a double flash of its headlights before the second dash.
// Pure CSS. The logo keeps its place and width throughout (no layout shift), and with reduced motion
// it's just the still logo.
// Every piece of the logo is the same image (logo-midnight.webp, 440×114: the M mark is its left
// 114px, then M-I-L-E-S from 133px), each clipped to its part, so the brand artwork is untouched.
import { useEffect, useRef } from "react";
import Image from "next/image";
import styles from "./LogoMotion.module.css";

const LOGO = "/brand/logo-midnight.webp";
const LETTERS = ["m", "i", "l", "e", "s"];

// How far the car races: from the logo's left edge to the right edge of the header bar (the
// screen's right edge), in the logo's own CSS pixels (so it holds under the laptop zoom).
function useRaceDistance(ref) {
  useEffect(() => {
    const logo = ref.current;
    const header = logo?.closest("header");
    if (!logo || !header) return;
    const measure = () => {
      const L = logo.getBoundingClientRect();
      const H = header.getBoundingClientRect();
      if (!L.width || !H.width) return;
      const scale = logo.offsetWidth / L.width;
      logo.style.setProperty("--race", `${Math.round((H.right - L.left) * scale)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    window.addEventListener("resize", measure);
    logo.addEventListener("animationiteration", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      logo.removeEventListener("animationiteration", measure);
    };
  }, [ref]);
}

export default function LogoMotion() {
  const ref = useRef(null);
  useRaceDistance(ref);
  return (
    <span ref={ref} className={styles.logo}>
      <span className={`${styles.piece} ${styles.mark}`}>
        <Image src={LOGO} alt="" width={124} height={32} priority className={styles.art} />
      </span>
      {LETTERS.map((k) => (
        // outer: the hop and the landing squash; inner: the flip about the letter's centre
        <span key={k} className={`${styles.piece} ${styles.letter} ${styles[k]}`}>
          <Image src={LOGO} alt="" width={124} height={32} priority className={styles.art} />
        </span>
      ))}

      {/* a glossy shine that sweeps across the logo once it's right again (masked to the logo) */}
      <span className={styles.gloss} aria-hidden="true">
        <span className={styles.glossBand} />
      </span>

      {/* an impact burst at the point where the car hits the M */}
      <svg className={styles.burst} viewBox="-10 -10 20 20" aria-hidden="true" focusable="false">
        <line x1="-2.6" y1="-1.5" x2="-6.5" y2="-3.75" />
        <line x1="-1.27" y1="-2.72" x2="-3.17" y2="-6.8" />
        <line x1="0.52" y1="-2.95" x2="1.3" y2="-7.39" />
        <line x1="2.12" y1="-2.12" x2="5.3" y2="-5.3" />
        <line x1="2.9" y1="-0.78" x2="7.24" y2="-1.94" />
      </svg>

      {/* tyre smoke from the burnout before the race */}
      <span className={`${styles.burn} ${styles.b1}`} />
      <span className={`${styles.burn} ${styles.b2}`} />
      <span className={`${styles.burn} ${styles.b3}`} />

      {/* dust kicked up where the car hits the M */}
      <span className={`${styles.dust} ${styles.d1}`} />
      <span className={`${styles.dust} ${styles.d2}`} />

      <span className={styles.car}>
        <span className={styles.shadow} />
        <span className={`${styles.exhaust} ${styles.x1}`} />
        <span className={`${styles.exhaust} ${styles.x2}`} />

        {/* a low black coupe facing right (towards the logo), with speed lines behind it on a dash */}
        <svg className={styles.side} viewBox="0 0 64 20" aria-hidden="true" focusable="false">
          <defs>
            {/* warm yellow, so the headlight flash shows on the light header bar */}
            <radialGradient id="mm-car-beam">
              <stop offset="0" stopColor="#ffd84a" stopOpacity="0.95" />
              <stop offset="1" stopColor="#ffd84a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className={styles.speed}>
            <line x1="-11" y1="8.6" x2="-3" y2="8.6" />
            <line x1="-13" y1="12.4" x2="-4" y2="12.4" />
            <line x1="-10" y1="16" x2="-3.5" y2="16" />
          </g>
          <path
            className={styles.body}
            d="M4.2 16.4C3.7 15.4 3.5 14.3 3.6 13.2 3.7 12.3 4 11.7 4.6 11.2L3.9 10.3 8.8 9.9C13.5 9.2 18.5 6.6 24 5.3 27.5 4.5 32.5 4.4 35.5 5.2 38.5 6 41 7.9 43.2 9.3 49 9.8 55 10.4 59.2 11.3 61.4 11.8 62.4 12.9 62.3 14.3 62.2 15.6 61.5 16.4 60.3 16.4H56.2A5.7 5.7 0 0 0 44.8 16.4H20.7A5.7 5.7 0 0 0 9.3 16.4Z"
          />
          <path className={styles.glass} d="M16.8 9.6C20 7.9 23.5 6.6 27 6.2L34.6 6.1C36.8 6.4 38.8 7.6 40.6 9.2L40.8 9.6Z" />
          <rect className={styles.body} x="30.5" y="6" width="0.9" height="3.7" />
          <path className={styles.shine} d="M33.6 6.4 36 6.5 33.2 9.4 31.7 9.4Z" />
          <path className={styles.shoulder} d="M9 10.7C22 10.3 40 10.5 58.5 12" />
          <path className={styles.stripe} d="M10.5 13.7C25 13.3 45 13.5 58.6 14.3" />
          <path className={styles.lamp} d="M57.8 11.3 61 11.95 60.6 12.75 57.6 12.15Z" />
          <rect className={styles.tail} x="3.8" y="11.7" width="1.8" height="1.2" rx="0.4" />
          <circle className={styles.tyre} cx="15" cy="15.4" r="4.2" />
          <circle className={styles.rim} cx="15" cy="15.4" r="2.6" />
          <circle className={styles.hub} cx="15" cy="15.4" r="0.9" />
          <circle className={styles.tyre} cx="50.5" cy="15.4" r="4.2" />
          <circle className={styles.rim} cx="50.5" cy="15.4" r="2.6" />
          <circle className={styles.hub} cx="50.5" cy="15.4" r="0.9" />
          <ellipse className={styles.beam} cx="65" cy="12.2" rx="7" ry="3.4" fill="url(#mm-car-beam)" />
        </svg>
      </span>
    </span>
  );
}
