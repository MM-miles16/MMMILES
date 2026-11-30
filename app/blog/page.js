import { allCards, BLOG_CATEGORIES } from "@/lib/blogCards";
import ui from "../components/landing/ui.module.css";
import BlogExplorer from "./BlogExplorer";
import styles from "./blogList.module.css";

export const metadata = {
  title: "Self Drive Car Rental Blog | Road Trip Guides",
  description:
    "Road trip guides, self drive tips and destination guides from MM Miles. Chennai to Pondicherry, Ooty, Kodaikanal and more.",
  alternates: { canonical: "https://www.mmmiles.com/blog" },
  openGraph: {
    title: "Self Drive Car Rental Blog | MM Miles",
    description: "Road trip guides and self drive tips from MM Miles Chennai.",
    url: "https://www.mmmiles.com/blog",
  },
};

// Blog, in the landing page's design: heading, the newest post as a featured card, then category
// filters, search and a grid of cards (12 at a time).
export default function BlogPage() {
  const cards = allCards();
  const counts = Object.fromEntries(BLOG_CATEGORIES.map((c) => [c, cards.filter((p) => p.category === c).length]));
  const categories = BLOG_CATEGORIES.filter((c) => counts[c] > 0).map((c) => ({ label: c, count: counts[c] }));

  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      <section className={styles.hero} aria-labelledby="blog-heading">
        <div className={ui.container}>
          <h1 id="blog-heading" className={styles.title}>
            The MM Miles blog
          </h1>
          <p className={styles.lead}>Road trip guides, self-drive tips and honest answers about renting a car in Chennai and Bengaluru.</p>
        </div>
      </section>

      <BlogExplorer posts={cards} categories={categories} />
    </main>
  );
}
