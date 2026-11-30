"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import BlogCard from "../blog/BlogCard";
import ShareStory from "./ShareStory";
import ui from "./ui.module.css";
import styles from "./LatestBlogs.module.css";

// "Latest from the blog": a centred title and lead like every other section, a swipeable row of
// blog cards (four on wide screens, three on laptops, two on tablets, one-and-a-bit on phones), a
// slim page indicator, "View all posts" and "Write a blog" (visitors post their story on our
// Google Maps page, see ShareStory). Sits after the host panel, above the footer.
export default function LatestBlogs({ posts }) {
  const trackRef = useRef(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  // One "page" is the visible width plus one gap (cards are sized to fill it exactly)
  const pageWidth = useCallback(() => {
    const t = trackRef.current;
    return t ? t.clientWidth + parseFloat(getComputedStyle(t).columnGap || "0") : 1;
  }, []);

  useEffect(() => {
    const t = trackRef.current;
    if (!t) return;
    const update = () => {
      const w = pageWidth();
      const end = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4;
      const total = Math.max(1, Math.ceil((t.scrollWidth + (w - t.clientWidth)) / w - 0.05));
      setPages(total);
      setPage(end ? total - 1 : Math.round(t.scrollLeft / w));
    };
    update();
    t.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      t.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pageWidth]);

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goTo = (p) => trackRef.current?.scrollTo({ left: p * pageWidth(), behavior: reduced() ? "auto" : "smooth" });

  if (!posts?.length) return null;

  return (
    <section className={`${ui.section} ${styles.section}`} aria-labelledby="blog-title">
      <div className={ui.container}>
        <div className={ui.head}>
          <h2 id="blog-title" className={ui.title}>
            Latest from the blog
          </h2>
          <p className={ui.lead}>Road trip guides, self-drive tips and stories from Chennai and Bengaluru.</p>
        </div>

        <ul ref={trackRef} className={styles.track} aria-label="Latest blog posts">
          {posts.map((p) => (
            <li key={p.slug} className={styles.slide}>
              <BlogCard post={p} />
            </li>
          ))}
        </ul>

        {pages > 1 && (
          <div className={styles.pager} role="group" aria-label="Choose a page of posts">
            {Array.from({ length: pages }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`${styles.bar} ${i === page ? styles.barOn : ""}`}
                onClick={() => goTo(i)}
                aria-label={`Page ${i + 1} of ${pages}`}
                aria-current={i === page ? "true" : undefined}
              />
            ))}
          </div>
        )}

        <div className={styles.more}>
          <Link href="/blog" className={styles.moreLink}>
            View all posts
            <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </Link>
          <ShareStory className={styles.writeLink} />
        </div>
      </div>
    </section>
  );
}
