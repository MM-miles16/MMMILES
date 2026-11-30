"use client";
// "Write a blog": visitors write about their trip, the car, hosting or anything else and post it on
// MM Miles's Google Maps page as a review. Google only accepts reviews posted from the person's own
// Google account (no website can post one for them), so the last step happens on Google: we copy
// the story and open the review page; they pick their stars, paste and post.
// Desktop: a centred card. Phones: a bottom sheet. The draft stays in this browser until they say
// they've posted it, so closing the popup never loses their writing.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ArrowUpRight, Check, ClipboardCopy, MapPin, PenLine, Star, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { copyNow, GOOGLE_REVIEW_URL } from "@/lib/googleReview";
import styles from "./ShareStory.module.css";

const DRAFT_KEY = "mm-story-draft";
const MIN = 30; // enough for a real sentence or two
const MAX = 4000; // Google reviews stop at 4,096 characters
const EXIT_MS = 200;

const TOPICS = [
  { id: "trip", label: "Road trip", prompt: "Where did you go, and what made the drive special?" },
  { id: "car", label: "The car", prompt: "Which car did you take, and how did it feel on the road?" },
  { id: "delivery", label: "Delivery & pickup", prompt: "How did the doorstep delivery and pickup go?" },
  { id: "host", label: "Hosting", prompt: "What's it like listing your car with MM Miles?" },
  { id: "other", label: "Something else", prompt: "Anything you'd like to share: a tip, a moment, an idea for our blog." },
];

const readDraft = () => {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || "null") || {};
  } catch {
    return {};
  }
};
const writeDraft = (d) => {
  try {
    if (d) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // private window or blocked storage: the draft just isn't kept
  }
};

export default function ShareStory({ className }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <PenLine size={16} strokeWidth={2.2} aria-hidden="true" />
        Write a blog
      </button>
      <StoryDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function StoryDialog({ open, onClose }) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [step, setStep] = useState("write"); // "write" | "posted"
  const [topic, setTopic] = useState("trip");
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const panelRef = useRef(null);
  const storyRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Mount on open (bringing back any saved draft); on close, play the exit animation first
  useEffect(() => {
    if (open) {
      const d = readDraft();
      setTopic(TOPICS.some((t) => t.id === d.topic) ? d.topic : "trip");
      setTitle(d.title || "");
      setStory(d.story || "");
      setStep("write");
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const t = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, EXIT_MS);
    return () => clearTimeout(t);
  }, [open, mounted]);

  // Keep the draft as they type
  useEffect(() => {
    if (open && step === "write") writeDraft(title || story ? { topic, title, story } : null);
  }, [open, step, topic, title, story]);

  // While open: lock page scroll, hide the chat bubble, focus inside (the story box on computers;
  // phones keep the keyboard closed until they tap), Escape closes, Tab stays inside, focus goes
  // back to the button afterwards
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement;
    document.body.classList.add("sheet-open");
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const focusTimer = setTimeout(() => (fine ? storyRef.current : panelRef.current)?.focus({ preventScroll: true }), 40);

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll("a[href], button:not([disabled]), input, textarea")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
      document.body.style.overflow = prevOverflow;
      back?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!mounted || typeof document === "undefined") return null;

  const current = TOPICS.find((t) => t.id === topic) || TOPICS[0];
  const length = story.trim().length;
  const ready = length >= MIN;
  const text = [title.trim(), story.trim()].filter(Boolean).join("\n\n");

  // Copy inside the click (before Google's tab takes focus), then show the "now post it" step
  const post = () => {
    if (!copyNow(text)) toast.error("Couldn't copy it. Please copy your story yourself before posting.");
    setStep("posted");
  };
  const copyAgain = () => {
    if (copyNow(text)) toast.success("Copied. Paste it on Google.");
  };
  const finish = () => {
    writeDraft(null);
    setTitle("");
    setStory("");
    onCloseRef.current();
    toast.success("Thank you for sharing your story!");
  };

  return createPortal(
    <div className={`${styles.root} ${closing ? styles.closing : ""}`} data-mm>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-title"
        aria-describedby="story-lead"
        tabIndex={-1}
      >
        <span className={styles.handle} aria-hidden="true" />

        <div className={styles.header}>
          <span className={styles.logo} aria-hidden="true">
            <Image src="/google-icon.png" alt="" width={24} height={24} />
          </span>
          <div className={styles.heading}>
            <h2 id="story-title" className={styles.title}>
              {step === "write" ? "Write a blog" : "Copied. Now post it on Google"}
            </h2>
            <p id="story-lead" className={styles.lead}>
              {step === "write"
                ? "Share your trip, the car or anything about MM Miles. It goes up on our Google Maps page as your review."
                : "Google Maps opened in a new tab. Pick your stars, paste your story and tap Post."}
            </p>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>

        {step === "write" ? (
          <>
            <div className={styles.body}>
              <div className={styles.field}>
                <span className={styles.label} id="story-topic">
                  What&apos;s it about?
                </span>
                <div className={styles.topics} role="radiogroup" aria-labelledby="story-topic">
                  {TOPICS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={topic === t.id}
                      className={`${styles.topic} ${topic === t.id ? styles.topicOn : ""}`}
                      onClick={() => setTopic(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className={styles.field}>
                <span className={styles.label}>
                  Title <span className={styles.optional}>(optional)</span>
                </span>
                <input
                  className={styles.input}
                  value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, 90))}
                  placeholder="e.g. A rainy drive to Pondicherry"
                  maxLength={90}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Your story</span>
                <span className={styles.storyBox}>
                  <textarea
                    ref={storyRef}
                    className={styles.textarea}
                    value={story}
                    onChange={(e) => setStory(e.target.value.slice(0, MAX))}
                    placeholder={current.prompt}
                    rows={6}
                    maxLength={MAX}
                  />
                  <span className={styles.count} aria-live="polite">
                    {length > 0 && !ready ? `${MIN - length} more characters to go` : `${length.toLocaleString("en-IN")} / ${MAX.toLocaleString("en-IN")}`}
                  </span>
                </span>
              </label>

              <ol className={styles.steps} aria-label="How it gets posted">
                <li>
                  <ClipboardCopy size={16} strokeWidth={2} aria-hidden="true" />
                  We copy your story
                </li>
                <li>
                  <MapPin size={16} strokeWidth={2} aria-hidden="true" />
                  Google Maps opens
                </li>
                <li>
                  <Star size={16} strokeWidth={2} aria-hidden="true" />
                  Pick stars, paste, post
                </li>
              </ol>
            </div>

            <div className={styles.footer}>
              {ready ? (
                <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={styles.primary} onClick={post}>
                  Post on Google
                  <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                  <span className={styles.srOnly}> (opens Google Maps in a new tab)</span>
                </a>
              ) : (
                <button type="button" className={styles.primary} disabled>
                  Post on Google
                  <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                </button>
              )}
              <p className={styles.note}>Google only takes reviews from your own Google account, so the last tap happens there.</p>
            </div>
          </>
        ) : (
          <>
            <div className={styles.body}>
              <figure className={styles.preview}>
                <span className={styles.previewBadge}>
                  <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                  On your clipboard
                </span>
                {title.trim() && <strong className={styles.previewTitle}>{title.trim()}</strong>}
                <blockquote className={styles.previewText}>{story.trim()}</blockquote>
              </figure>
              <div className={styles.actions}>
                <button type="button" className={styles.secondary} onClick={copyAgain}>
                  <ClipboardCopy size={16} strokeWidth={2.1} aria-hidden="true" />
                  Copy again
                </button>
                <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={styles.secondary} onClick={() => copyNow(text)}>
                  <MapPin size={16} strokeWidth={2.1} aria-hidden="true" />
                  Open Google again
                  <span className={styles.srOnly}> (opens in a new tab)</span>
                </a>
              </div>
            </div>

            <div className={styles.footer}>
              <button type="button" className={styles.primary} onClick={finish}>
                <Check size={17} strokeWidth={2.4} aria-hidden="true" />
                I&apos;ve posted it
              </button>
              <button type="button" className={styles.textBtn} onClick={() => setStep("write")}>
                Back to edit
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
