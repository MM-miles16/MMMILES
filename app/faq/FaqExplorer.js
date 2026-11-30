"use client";
// FAQ explorer: topic chips (with counts) over an accordion of questions. Two columns on wide
// screens, one on phones. Answers are a sentence or a short list; an optional link follows.
import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import styles from "./FaqExplorer.module.css";

export default function FaqExplorer({ faqs, categories }) {
  const [cat, setCat] = useState("All");

  const counts = useMemo(() => {
    const c = { All: faqs.length };
    faqs.forEach((f) => (c[f.cat] = (c[f.cat] || 0) + 1));
    return c;
  }, [faqs]);

  const shown = cat === "All" ? faqs : faqs.filter((f) => f.cat === cat);
  const half = Math.ceil(shown.length / 2);
  const columns = [shown.slice(0, half), shown.slice(half)];

  return (
    <section className={styles.wrap} aria-label="Frequently asked questions">
      <div className={styles.chips} role="group" aria-label="Topics">
        {["All", ...categories].map((c) => (
          <button key={c} type="button" className={`${styles.chip} ${cat === c ? styles.chipOn : ""}`} onClick={() => setCat(c)} aria-pressed={cat === c}>
            {c}
            <span className={styles.chipCount}>{counts[c] || 0}</span>
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        {columns.map((column, c) => (
          <div key={c} className={styles.column}>
            {column.map((f, i) => (
              <details key={f.q} className={styles.item} style={{ "--i": c * half + i }}>
                <summary className={styles.question}>
                  <span>{f.q}</span>
                  <span className={styles.icon} aria-hidden="true">
                    <Plus size={16} strokeWidth={2.4} />
                  </span>
                </summary>
                <div className={styles.answer}>
                  {Array.isArray(f.a) ? (
                    <ul>
                      {f.a.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>{f.a}</p>
                  )}
                  {f.link && (
                    <Link href={f.link.href} className={styles.answerLink}>
                      {f.link.label}
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
