import styles from "./ChatIcon.module.css";

// Animated chat icon: a speech bubble whose two text lines "type" themselves in, with a small
// friendly wiggle each cycle. Faster while its button is hovered; still for reduced motion.
export default function ChatIcon({ size = 20 }) {
  return (
    <svg className={styles.icon} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 20.5l1.6-4.6A8.4 8.4 0 1 1 21 11.5z" />
      <path className={styles.line1} d="M8.2 10h7.6" pathLength="1" />
      <path className={styles.line2} d="M8.2 13.6h4.6" pathLength="1" />
    </svg>
  );
}
