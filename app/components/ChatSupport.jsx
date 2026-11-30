"use client";

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import Image from "next/image";
import { ArrowUp, ChevronLeft, RotateCcw } from "lucide-react";
import BotIcon from "./sitewide/BotIcon";
import Loading from "./Loading";
import styles from "./ChatSupport.module.css";

// The support chat, styled like a chat app on an iPhone: on computers it opens as a phone (frame,
// status bar, home bar) under the header's "Chat with us"; on phones and tablets it fills the screen
// like an app screen. Opened by the "open-chat" event (header, menus, contact cards, dashboard).

// Sent to /api/chat as the start of every conversation (the model sees it as its first message)
const WELCOME = { sender: "bot", text: "Hi there! 👋 Welcome to MMMiles. How can I help you today?" };

const SORRY =
  "I'm sorry, I couldn't connect just now. Please try again, or reach us at support@mmmiles.com or 8050953607.";

// Ready-made questions: under the greeting first, then the ones not asked yet sit above the box
const SUGGESTIONS = [
  { label: "How do I book a car?", query: "How do I book a self-drive car with MM Miles?" },
  { label: "Host my car", query: "How can I register and host my car with MM Miles?" },
  { label: "Documents I need", query: "What documents do I need to rent a car?" },
  { label: "Cancellation and refunds", query: "What is your cancellation and refund policy?" },
  { label: "Offers for me", query: "What offers and discounts do you have?" },
  { label: "Contact support", query: "What is the contact number, email and office address for MM Miles?" },
];

// Links in the assistant's replies: [text](https://…), plain web addresses, emails, Indian mobiles
const LINK =
  /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()\]]+|www\.[^\s<>()\]]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b[6-9]\d{9}\b)/g;

function linkify(text, key) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    let label = m[1] || m[3];
    let href = m[2] || m[3];
    let end = m.index + m[0].length;
    if (!m[1]) {
      // keep a full stop or comma after an address out of the link
      const trail = label.match(/[.,;:!?]+$/)?.[0] || "";
      if (trail) {
        label = label.slice(0, -trail.length);
        href = label;
        end -= trail.length;
      }
      if (/^\d{10}$/.test(label)) href = `tel:+91${label}`;
      else if (label.includes("@") && !/^https?:/.test(label)) href = `mailto:${label}`;
      else if (!/^https?:/.test(label)) href = `https://${label}`;
    }
    if (m.index > last) out.push(text.slice(last, m.index));
    const web = /^https?:/.test(href);
    out.push(
      <a key={`${key}-${m.index}`} href={href} {...(web ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {label}
      </a>
    );
    last = end;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// **bold** and *emphasis* (shown without the stars), then links
function inline(text, key) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={`${key}-${i}`}>{linkify(part.slice(2, -2), `${key}-${i}`)}</strong>;
    if (/^\*[^*\s][^*]*\*$/.test(part)) return <em key={`${key}-${i}`}>{linkify(part.slice(1, -1), `${key}-${i}`)}</em>;
    return linkify(part, `${key}-${i}`);
  });
}

// The assistant writes light markdown: paragraphs, "- " / "* " bullets, "### " headings, bold
function RichText({ text }) {
  const blocks = [];
  text.split("\n").forEach((line, i) => {
    const t = line.trim();
    if (!t) return blocks.push({ type: "gap" });
    if (/^[-*•]\s+/.test(t)) {
      const item = { key: i, text: t.replace(/^[-*•]\s+/, "") };
      const prev = blocks[blocks.length - 1];
      if (prev?.type === "ul") prev.items.push(item);
      else blocks.push({ type: "ul", key: i, items: [item] });
      return;
    }
    const heading = /^#{1,6}\s+/.test(t);
    blocks.push({ type: "p", key: i, heading, text: t.replace(/^#{1,6}\s+/, "") });
  });
  return blocks
    .filter((b) => b.type !== "gap")
    .map((b) =>
      b.type === "ul" ? (
        <ul key={b.key}>
          {b.items.map((it) => (
            <li key={it.key}>{inline(it.text, it.key)}</li>
          ))}
        </ul>
      ) : (
        <p key={b.key} className={b.heading ? styles.msgHead : undefined}>
          {inline(b.text, b.key)}
        </p>
      )
    );
}

// Computers: the phone is drawn at one fixed size (PHONE_H tall, real iPhone proportions) and scaled
// as a whole to fit the screen, so it never squashes into a stubby box on short laptop screens.
// It hangs under "Chat with us" when it fits there at a readable size; otherwise it uses the full
// height of the window (over the header). Laptops under 1440px wide get a smaller phone (at most
// 80%, about 300 x 625) with smaller type (set in the CSS).
const PHONE_H = 780;
const EDGE = 14; // space kept from the window's top and bottom edges

// Returns true when the phone covers the header (the page behind is then dimmed)
function placePhone(el) {
  if (!el) return false;
  if (!window.matchMedia("(min-width: 1024px)").matches) {
    el.style.removeProperty("--phone-s");
    el.style.removeProperty("--chat-top");
    return false;
  }
  const vh = window.innerHeight;
  // the dashboard's own "Chat with us", else the site header (both measured as shown on screen)
  let below = 0;
  for (const a of document.querySelectorAll("[data-chat-anchor], #global-header")) {
    const r = a.getBoundingClientRect();
    if (r.height > 0 && r.bottom > 0) {
      below = r.bottom + 10;
      break;
    }
  }
  const laptop = window.innerWidth < 1440;
  const max = laptop ? 0.8 : 1; // largest scale
  const readable = laptop ? 0.74 : 0.86; // smallest scale worth keeping it under the header for
  let top = below;
  let s = (vh - below - EDGE) / PHONE_H;
  const over = !below || s < readable;
  if (over) {
    top = EDGE;
    s = (vh - EDGE * 2) / PHONE_H;
  }
  s = Math.max(0.6, Math.min(max, s));
  el.style.setProperty("--phone-s", s.toFixed(3));
  el.style.setProperty("--chat-top", `${Math.round(top)}px`);
  return over && below > 0;
}

// The phone's clock (computers only), like the "9:41" in an iPhone status bar
function useClock(on) {
  const [now, setNow] = useState("");
  useEffect(() => {
    if (!on) return undefined;
    const tick = () => {
      const d = new Date();
      setNow(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`);
    };
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

export default function ChatSupport() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [overHeader, setOverHeader] = useState(false);

  const wrapRef = useRef(null);
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const abortRef = useRef(null);
  const clock = useClock(isOpen);

  const started = messages.length > 1;
  const asked = new Set(messages.filter((m) => m.sender === "user").map((m) => m.text));
  const ideas = SUGGESTIONS.filter((s) => !asked.has(s.query));

  // "Chat with us" in the header, its phone menu, contact cards and the dashboard open this window
  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener("open-chat", open);
    return () => window.removeEventListener("open-chat", open);
  }, []);

  // While open: Esc closes; with a mouse the cursor goes straight to the box (not on touch screens,
  // where the keyboard would cover the greeting); phones lock the page behind the full-screen chat
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) inputRef.current?.focus({ preventScroll: true });
    document.documentElement.classList.add("mm-chat-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("mm-chat-open");
    };
  }, [isOpen]);

  // Size and place the phone before it's painted, and again when the window changes size
  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const place = () => setOverHeader(placePhone(wrapRef.current));
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isOpen]);

  // Keep the newest message in view (the greeting screen starts at its top)
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = started ? el.scrollHeight : 0;
  }, [messages, busy, isOpen, started]);

  const send = async (raw) => {
    const text = raw.trim();
    if (!text || busy) return;

    const history = [...messages, { sender: "user", text }];
    setMessages([...history, { sender: "bot", text: "" }]); // the empty reply shows "typing"
    setInput("");
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let reply = "";
    const show = (t) =>
      setMessages((prev) => {
        if (ctrl.signal.aborted) return prev; // "Start a new chat" was tapped meanwhile
        const next = prev.slice();
        next[next.length - 1] = { sender: "bot", text: t };
        return next;
      });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) throw new Error("Failed to reach chat server");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        show(reply);
      }
      reply += decoder.decode();
      if (!reply.trim()) throw new Error("Empty reply");
      show(reply);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      console.error(err);
      show(reply.trim() ? reply : SORRY);
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  };

  const startOver = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setMessages([WELCOME]);
    setInput("");
  };

  return (
    <>
      {/* Floating button: only on pages without the site header (it hides itself elsewhere) */}
      <button className={styles.chatFloatingBtn} onClick={() => setIsOpen(true)} aria-label="Chat with us">
        <Image src="/chat-bot.png" alt="" width={70} height={70} className={styles.chatFloatingIcon} />
      </button>

      {/* Short computer screens: the phone covers the header, so the page behind is dimmed and a
          click outside closes it */}
      {isOpen && overHeader && <div className={styles.scrim} onClick={() => setIsOpen(false)} aria-hidden="true" />}

      {isOpen && (
        <div ref={wrapRef} className={styles.chatWrapper} role="dialog" aria-label="Chat with the MM Miles support assistant" data-mm>
          <div className={styles.device}>
            {/* side buttons: action, volume up, volume down (left), power (right); computers only */}
            <span className={styles.sideBtns} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <div className={styles.screen}>
              {/* iPhone status bar (computers only) */}
              <div className={styles.statusBar} aria-hidden="true">
                <span className={styles.clock}>{clock}</span>
                <span className={styles.island} />
                <span className={styles.sysIcons}>
                  <svg viewBox="0 0 18 12" width="17" height="11">
                    <rect x="0" y="7.5" width="3.2" height="4.5" rx="1" />
                    <rect x="4.9" y="5" width="3.2" height="7" rx="1" />
                    <rect x="9.8" y="2.5" width="3.2" height="9.5" rx="1" />
                    <rect x="14.7" y="0" width="3.2" height="12" rx="1" />
                  </svg>
                  <svg viewBox="0 0 16 12" width="16" height="11" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                    <path d="M1.3 4.4a9.9 9.9 0 0 1 13.4 0" />
                    <path d="M3.9 7.2a6.1 6.1 0 0 1 8.2 0" />
                    <path d="M8 11.4 6.1 9.5a2.8 2.8 0 0 1 3.8 0Z" fill="currentColor" stroke="none" />
                  </svg>
                  <svg viewBox="0 0 27 12" width="25" height="12">
                    <rect x="0.6" y="0.6" width="22.6" height="10.8" rx="3.2" fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.1" />
                    <rect x="2.2" y="2.2" width="19.4" height="7.6" rx="1.8" />
                    <path d="M24.8 4v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" fillOpacity="0.45" />
                  </svg>
                </span>
              </div>

              <header className={styles.chatHeader}>
                <button type="button" className={styles.roundBtn} onClick={() => setIsOpen(false)} aria-label="Close chat">
                  <ChevronLeft size={21} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <div className={styles.headTitle}>
                  <h3>Support assistant</h3>
                  <p>Replies in seconds</p>
                </div>
                {started ? (
                  <button type="button" className={styles.roundBtn} onClick={startOver} aria-label="Start a new chat" title="Start a new chat">
                    <RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                ) : (
                  <span className={styles.roundSpacer} aria-hidden="true" />
                )}
              </header>

              <div className={styles.chatBody} ref={bodyRef}>
                {!started ? (
                  <div className={styles.hello}>
                    <span className={styles.helloAvatar} aria-hidden="true">
                      <BotIcon size={64} />
                    </span>
                    <h4>Hi, I&apos;m the MM Miles assistant. How can I help?</h4>
                    <p>Ask me about booking a car, hosting yours, prices or our policies.</p>
                  </div>
                ) : (
                  <div className={styles.thread} role="log" aria-label="Conversation">
                    <span className={styles.day}>Today</span>
                    {messages.slice(1).map((m, i) =>
                      m.sender === "user" ? (
                        <div key={i} className={styles.userRow}>
                          <div className={styles.userBubble}>{m.text}</div>
                        </div>
                      ) : (
                        <div key={i} className={styles.botRow}>
                          <span className={styles.botAvatar} aria-hidden="true">
                            <BotIcon size={20} />
                          </span>
                          <div className={styles.botCol}>
                            <span className={styles.botName}>Support assistant</span>
                            <div className={styles.botBubble}>
                              {m.text ? (
                                <RichText text={m.text} />
                              ) : (
                                <Loading fullScreen={false} size={26} className={styles.typing} label="The assistant is typing" />
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Quick questions: wrapped under the greeting, one swipeable row once chatting */}
              {!busy && ideas.length > 0 && (
                <div className={`${styles.chips} ${started ? styles.chipsRow : ""}`}>
                  {ideas.map((s) => (
                    <button key={s.label} type="button" onClick={() => send(s.query)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              <form
                className={styles.composer}
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <div className={styles.inputPill}>
                  <input
                    ref={inputRef}
                    type="text"
                    placeholder="Ask anything…"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-label="Type your message"
                    maxLength={600}
                    enterKeyHint="send"
                    autoComplete="off"
                  />
                  <button type="submit" className={styles.send} disabled={busy || !input.trim()} aria-label="Send">
                    <ArrowUp size={18} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
              </form>

              <span className={styles.homeBar} aria-hidden="true" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
