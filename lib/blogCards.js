// Light card data for blog listings (landing carousel and /blog), so pages don't ship whole posts
// to the browser. Each card gets a readable category worked out from the post's tags.
import { allPosts } from "./posts/index";
import { plainDashes } from "./plainText";

// First match wins, so the order matters (a hosting post tagged "how-to" is still "Hosting")
const CATEGORIES = [
  { label: "Hosting", tags: ["car-hosting", "earn-money", "passive-income", "fleet", "host"] },
  { label: "Road trips", tags: ["road-trip", "destination-guide", "monsoon", "festive-season", "christmas", "new-year", "south-india", "weekend-trip"] },
  { label: "Safety & insurance", tags: ["insurance", "safety", "accident", "women-safety"] },
  { label: "Pricing", tags: ["pricing", "price", "fuel"] },
  { label: "Guides", tags: ["how-to", "consumer-guide", "car-guide", "rules"] },
];
const DEFAULT_CATEGORY = "Self-drive tips";

export const BLOG_CATEGORIES = [...CATEGORIES.map((c) => c.label), DEFAULT_CATEGORY];

export function categoryOf(post) {
  const tags = (post.tags || []).map((t) => String(t).toLowerCase());
  return CATEGORIES.find((c) => c.tags.some((t) => tags.includes(t)))?.label || DEFAULT_CATEGORY;
}

const cleanTitle = (t) => String(t || "").replace(/\s*\|\s*MM Miles\s*$/i, "");

export function toCard(post) {
  return {
    slug: post.slug,
    title: plainDashes(cleanTitle(post.title)),
    excerpt: plainDashes(post.excerpt || ""),
    coverImage: post.coverImage,
    coverImageAlt: post.coverImageAlt || "",
    publishedAt: post.publishedAt,
    readTime: post.readTime || "",
    category: categoryOf(post),
  };
}

const newestFirst = (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt);

export function latestCards(count = 8) {
  return [...allPosts].sort(newestFirst).slice(0, count).map(toCard);
}

export function allCards() {
  return [...allPosts].sort(newestFirst).map(toCard);
}
