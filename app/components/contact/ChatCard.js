"use client";
// "Chat with us", the main card of the contact block: a short line, "Start a chat" (opens the site's
// chat window; ChatSupport listens for "open-chat") and a small preview of the chat beside it.
import BotIcon from "../sitewide/BotIcon";

export default function ChatCard({ styles, Heading = "h3" }) {
  const open = () => window.dispatchEvent(new Event("open-chat"));
  return (
    <article className={`${styles.card} ${styles.chat}`} style={{ "--i": 0 }}>
      <div className={styles.chatCopy}>
        <span className={`${styles.tile} ${styles.tileWhite}`} aria-hidden="true">
          <BotIcon size={26} />
        </span>
        <Heading className={styles.cardTitle}>Chat with us</Heading>
        <p className={styles.cardText}>Instant answers from our assistant, any time of day.</p>
        <button type="button" className={styles.btnDark} onClick={open}>
          Start a chat
        </button>
      </div>

      {/* a glimpse of the chat (decorative; the button above opens the real one) */}
      <div className={styles.preview} aria-hidden="true">
        <div className={styles.previewHead}>
          <span className={styles.previewAvatar}>
            <BotIcon size={20} />
          </span>
          <span>
            <strong>Support assistant</strong>
            <small>Replies in seconds</small>
          </span>
        </div>
        <p className={`${styles.bubble} ${styles.bubbleBot}`}>Hi, I&apos;m the MM Miles assistant. How can I help?</p>
        <p className={`${styles.bubble} ${styles.bubbleUser}`}>Do I need to pay a deposit?</p>
        <p className={`${styles.bubble} ${styles.bubbleBot}`}>No. We never take a security deposit.</p>
      </div>
    </article>
  );
}
