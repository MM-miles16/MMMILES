"use client";
import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, Search, X } from "lucide-react";
import BlogCard from "../components/blog/BlogCard";
import ui from "../components/landing/ui.module.css";
import styles from "./blogList.module.css";

const PAGE = 12;
const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Featured post (newest), category chips with counts, search, and the grid with "Show more"
export default function BlogExplorer({ posts, categories }) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const filtering = category !== "All" || query.trim() !== "";
  const featured = posts[0];

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => (category === "All" || p.category === category) && (!q || `${p.title} ${p.excerpt} ${p.category}`.toLowerCase().includes(q)));
  }, [posts, category, query]);

  // Without filters the featured post isn't repeated in the grid
  const grid = filtering ? results : results.slice(1);
  const visible = grid.slice(0, shown);

  const choose = (c) => {
    setCategory(c);
    setShown(PAGE);
  };

  return (
    <>
      {!filtering && featured && (
        <section className={styles.featuredWrap} aria-label="Featured post">
          <div className={ui.container}>
            <Link href={`/blog/${featured.slug}`} className={styles.featured}>
              <span className={styles.featuredMedia}>
                <Image src={featured.coverImage} alt={featured.coverImageAlt} fill priority sizes="(max-width: 900px) 100vw, 56vw" className={styles.featuredImg} />
              </span>
              <span className={styles.featuredBody}>
                <span className={styles.featuredTag}>Latest</span>
                <span className={styles.featuredCategory}>{featured.category}</span>
                <h2 className={styles.featuredTitle}>{featured.title}</h2>
                <p className={styles.featuredExcerpt}>{featured.excerpt}</p>
                <span className={styles.featuredMeta}>
                  <span>
                    <CalendarDays size={14} strokeWidth={2} aria-hidden="true" />
                    {fmt(featured.publishedAt)}
                  </span>
                  {featured.readTime && (
                    <span>
                      <Clock3 size={14} strokeWidth={2} aria-hidden="true" />
                      {featured.readTime}
                    </span>
                  )}
                </span>
                <span className={`${ui.btn} ${ui.btnDark} ${styles.featuredCta}`}>
                  Read the post
                  <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
                </span>
              </span>
            </Link>
          </div>
        </section>
      )}

      <section className={styles.listSection} aria-labelledby="all-posts">
        <div className={ui.container}>
          <div className={styles.toolbar}>
            <h2 id="all-posts" className={styles.listTitle}>
              {filtering ? `${results.length} ${results.length === 1 ? "post" : "posts"}` : "All posts"}
            </h2>
            <label className={styles.search}>
              <Search size={17} strokeWidth={2} aria-hidden="true" />
              <span className={styles.srOnly}>Search the blog</span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShown(PAGE);
                }}
                placeholder="Search guides, cities, tips"
              />
              {query && (
                <button type="button" className={styles.clear} onClick={() => setQuery("")} aria-label="Clear search">
                  <X size={15} strokeWidth={2.2} />
                </button>
              )}
            </label>
          </div>

          <div className={styles.chips} role="group" aria-label="Filter by topic">
            {[{ label: "All", count: posts.length }, ...categories].map((c) => (
              <button key={c.label} type="button" className={`${styles.chip} ${category === c.label ? styles.chipOn : ""}`} aria-pressed={category === c.label} onClick={() => choose(c.label)}>
                {c.label}
                <span className={styles.chipCount}>{c.count}</span>
              </button>
            ))}
          </div>

          {visible.length ? (
            <ul className={styles.grid}>
              {visible.map((p) => (
                <li key={p.slug}>
                  <BlogCard post={p} heading="h3" sizes="(max-width: 760px) 92vw, (max-width: 1100px) 46vw, 30vw" />
                </li>
              ))}
            </ul>
          ) : (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>No posts match that yet</p>
              <p className={styles.emptyText}>Try another word, or browse all posts.</p>
              <button
                type="button"
                className={`${ui.btn} ${ui.btnDark}`}
                onClick={() => {
                  setQuery("");
                  choose("All");
                }}
              >
                Show all posts
              </button>
            </div>
          )}

          {grid.length > shown && (
            <div className={styles.more}>
              <button type="button" className={styles.moreBtn} onClick={() => setShown((n) => n + PAGE)}>
                Show more posts
                <span className={styles.moreCount}>{grid.length - shown} more</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
