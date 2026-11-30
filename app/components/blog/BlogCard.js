import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock3 } from "lucide-react";
import styles from "./BlogCard.module.css";

// One blog card (landing carousel and /blog grid): the cover photo inset with rounded corners,
// category, a two-line title, "Read blog" and the read time. The whole card is the link.
export default function BlogCard({ post, heading = "h3", sizes = "(max-width: 760px) 84vw, (max-width: 1200px) 33vw, 25vw", className = "" }) {
  const H = heading;
  return (
    <Link href={`/blog/${post.slug}`} className={`${styles.card} ${className}`}>
      <span className={styles.media}>
        <Image src={post.coverImage} alt={post.coverImageAlt} fill sizes={sizes} className={styles.img} />
      </span>
      <span className={styles.body}>
        <span className={styles.category}>{post.category}</span>
        <H className={styles.title}>{post.title}</H>
        <span className={styles.foot}>
          <span className={styles.read}>
            Read blog
            <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
          </span>
          {post.readTime && (
            <span className={styles.time}>
              <Clock3 size={13} strokeWidth={2} aria-hidden="true" />
              {post.readTime}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
