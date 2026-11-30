import styles from "./BotIcon.module.css";

// The chatbot icon: a friendly robot whose head is a speech bubble (robot + chat in one shape),
// with a white face screen, two eyes, ears and an antenna. It blinks, the antenna tip glows and it
// tilts a little "hi" every few seconds. Still for reduced motion. Decorative: label the button.
export default function BotIcon({ size = 28, className = "" }) {
  return (
    <svg className={`${styles.bot} ${className}`} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <g className={styles.head}>
        <rect className={styles.ink} x="15.1" y="4.6" width="1.8" height="4.4" rx="0.9" />
        <circle className={styles.tip} cx="16" cy="4" r="2.3" />
        <rect className={styles.ink} x="1.6" y="12.8" width="3.2" height="6.4" rx="1.6" />
        <rect className={styles.ink} x="27.2" y="12.8" width="3.2" height="6.4" rx="1.6" />
        <rect className={styles.ink} x="4" y="8" width="24" height="16.5" rx="6.2" />
        {/* the speech-bubble tail */}
        <path className={styles.tail} d="M9.4 22.5 L7.6 28.4 L15.2 23.6 Z" />
        <rect className={styles.visor} x="7.8" y="11.6" width="16.4" height="9.4" rx="4.7" />
        <rect className={styles.eye} x="11.4" y="14.1" width="2.7" height="4.2" rx="1.35" />
        <rect className={styles.eye} x="17.9" y="14.1" width="2.7" height="4.2" rx="1.35" />
      </g>
    </svg>
  );
}
