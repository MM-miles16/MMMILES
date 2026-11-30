import { CalendarDays, Check, TriangleAlert, X } from "lucide-react";
import ui from "../landing/ui.module.css";
import styles from "./PolicyPage.module.css";

// Shared layout for the Support pages (FAQs, Insurance, Terms, Privacy, Refund) in the landing design:
// a centred heading with the updated date, "At a glance" key facts, the policy as numbered section
// cards, an optional notice and a closing line. (The dark "Questions about this?" help band was
// removed from every page, user 2026-11-27.)
// The policy wording itself is passed in unchanged; this only decides how it looks.
//
// A section is { title, blocks } and each block is one of:
//   "text"                        a paragraph
//   { list: [item, ...] }          a list; an item may be { text, sub: [...] } for a nested list
//   { checks: [...] }              what's covered (green ticks)
//   { crosses: [...] }             exclusions (red crosses)
//   { steps: [...] }               a numbered procedure

function ListItem({ item }) {
  if (typeof item === "string") return <li>{item}</li>;
  return (
    <li>
      {item.text}
      <ul className={styles.subList}>
        {item.sub.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </li>
  );
}

function Block({ block }) {
  if (typeof block === "string") return <p className={styles.text}>{block}</p>;
  if (block.list)
    return (
      <ul className={styles.list}>
        {block.list.map((item, i) => (
          <ListItem key={i} item={item} />
        ))}
      </ul>
    );
  if (block.checks || block.crosses) {
    const good = Boolean(block.checks);
    return (
      <ul className={`${styles.marks} ${good ? styles.marksGood : styles.marksBad}`}>
        {(block.checks || block.crosses).map((t) => (
          <li key={t}>
            <span className={styles.markIcon} aria-hidden="true">
              {good ? <Check size={13} strokeWidth={3} /> : <X size={13} strokeWidth={3} />}
            </span>
            <span>{t}</span>
            <span className={styles.srOnly}>{good ? " (covered)" : " (not covered)"}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.steps)
    return (
      <ol className={styles.steps}>
        {block.steps.map((t, i) => (
          <li key={t}>
            <span className={styles.stepNum} aria-hidden="true">
              {i + 1}
            </span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    );
  return null;
}

export default function PolicyPage({ title, accent, lead, dateLabel, date, glance = [], intro, sections = [], notice, closing, children }) {
  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      {/* Heading */}
      <section className={styles.hero} aria-labelledby="policy-title">
        <div className={`${ui.container} ${styles.heroInner}`}>
          <h1 id="policy-title" className={styles.title}>
            {title} {accent && <span>{accent}</span>}
          </h1>
          {lead && <p className={styles.lead}>{lead}</p>}
          {date && (
            <p className={styles.date}>
              <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
              {dateLabel} {date}
            </p>
          )}
        </div>
      </section>

      <div className={ui.container}>
        {/* At a glance */}
        {glance.length > 0 && (
          <section className={styles.glanceSection} aria-labelledby="glance-title">
            <h2 id="glance-title" className={styles.glanceTitle}>
              At a glance
            </h2>
            <ul className={styles.glance}>
              {glance.map(({ Icon, value, label }, i) => (
                <li key={label} className={styles.glanceCard} style={{ "--i": i }}>
                  <span className={styles.glanceIcon} aria-hidden="true">
                    <Icon size={20} strokeWidth={2} />
                  </span>
                  <span className={styles.glanceValue}>{value}</span>
                  <span className={styles.glanceLabel}>{label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {intro && <p className={styles.intro}>{intro}</p>}

        {/* Custom content (the FAQ page) */}
        {children}

        {/* The policy */}
        {sections.length > 0 && (
        <div className={styles.sections}>
          {sections.map((s, i) => (
            <section key={i} className={styles.card} style={{ "--i": i }} aria-labelledby={`policy-s${i + 1}`}>
              <span className={styles.num} aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h2 id={`policy-s${i + 1}`} className={styles.cardTitle}>
                <span className={styles.srOnly}>{i + 1}. </span>
                {s.title}
              </h2>
              {s.blocks.map((b, j) => (
                <Block key={j} block={b} />
              ))}
            </section>
          ))}
        </div>
        )}

        {notice && (
          <aside className={styles.notice}>
            <span className={styles.noticeIcon} aria-hidden="true">
              <TriangleAlert size={18} strokeWidth={2} />
            </span>
            <p>{notice}</p>
          </aside>
        )}
        {closing && <p className={styles.closing}>{closing}</p>}

      </div>
    </main>
  );
}
