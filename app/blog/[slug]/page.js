import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, Clock3, Lightbulb, MapPin, Quote, TriangleAlert, UserRound } from "lucide-react";
import { allPosts, getPostBySlug } from "@/lib/posts/index";
import { plainDashes, plainDeep, withoutArrow } from "@/lib/plainText";
import { categoryOf, toCard } from "@/lib/blogCards";
import BlogCard from "@/app/components/blog/BlogCard";
import ui from "../../components/landing/ui.module.css";
import styles from "../blog.module.css";

// Blog article in the landing page's design, full width like every page (50px edges), with no side
// columns (the user wants just the post, edge to edge):
// - a light hero card: category, title and meta pills on the left, a small framed cover photo on
//   the right (above the title on phones);
// - the post's content blocks, author, FAQs and "Book your self-drive car" links;
// - then "More from the blog". Content order is unchanged.

export async function generateStaticParams() {
  return allPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }) {
  const p = await params;
  const post = getPostBySlug(p.slug);
  if (!post) return { title: "Not Found" };
  return {
    // Layout's title template appends "| MM Miles" — drop it here so it isn't doubled
    title: plainDashes(post.metaTitle.replace(/\s*\|\s*MM Miles$/, "")),
    description: post.metaDescription,
    alternates: { canonical: `https://www.mmmiles.com/blog/${post.slug}` },
    openGraph: {
      title: plainDashes(post.metaTitle),
      description: post.metaDescription,
      url: `https://www.mmmiles.com/blog/${post.slug}`,
      type: "article",
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      images: post.coverImage ? [{ url: `https://www.mmmiles.com${post.coverImage}`, alt: post.coverImageAlt }] : [],
    },
  };
}

const cleanTitle = (t) => String(t || "").replace(/\s*\|\s*MM Miles\s*$/i, "");
const slugify = (t) =>
  String(t)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

// ─── Links inside paragraph text ───────────────────────────────────────────────
// Finds web addresses ("https://…" or "site.com/path") and turns them into links. MM Miles's own
// pages open in the same tab; other sites open in a new one. A full stop or bracket that ends the
// sentence stays outside the link. (Matched with matchAll: a /g regex reused with .test() skips
// every other address.)
const URL_RE = /(https?:\/\/[^\s,]+|(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s,]*)/gi;
const TRAILING = /[.,;:!?)\]'"]+$/;

// What a link shows: another post's title for links to our blog, otherwise the address without
// "https://www."
function linkLabel(url, internal) {
  if (internal) {
    const slug = url.pathname.match(/^\/blog\/([^/]+)\/?$/)?.[1];
    const target = slug && getPostBySlug(slug);
    if (target) return plainDashes(cleanTitle(target.title));
  }
  return `${url.hostname.replace(/^www\./, "")}${url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "")}`;
}

function linkifyText(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(URL_RE)) {
    let raw = m[0];
    const tail = raw.match(TRAILING)?.[0] || "";
    raw = raw.slice(0, raw.length - tail.length);
    if (m.index > last) out.push(text.slice(last, m.index));
    const href = raw.startsWith("http") ? raw : `https://${raw}`;
    let url = null;
    try {
      url = new URL(href);
    } catch {
      // not a real address: leave it as text
    }
    if (!url) out.push(raw);
    else if (/(^|\.)mmmiles\.com$/i.test(url.hostname)) {
      out.push(
        <Link key={m.index} href={`${url.pathname}${url.search}${url.hash}` || "/"} className={styles.inlineLink}>
          {linkLabel(url, true)}
        </Link>
      );
    } else {
      out.push(
        <a key={m.index} href={href} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
          {linkLabel(url, false)}
        </a>
      );
    }
    if (tail) out.push(tail);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

// Internal buttons use Next links; anything else opens normally
function SmartLink({ href, className, children }) {
  if (href?.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// ─── Content blocks ────────────────────────────────────────────────────────────
function Block({ block, id }) {
  switch (block.type) {
    case "intro":
      return <p className={styles.blockIntro}>{linkifyText(block.text)}</p>;

    case "h2":
      return (
        <h2 id={id} className={styles.blockH2}>
          {block.text}
        </h2>
      );

    case "h3":
      return <h3 className={styles.blockH3}>{block.text}</h3>;

    case "paragraph":
      return <p className={styles.blockParagraph}>{linkifyText(block.text)}</p>;

    case "list":
      return (
        <ul className={styles.blockList}>
          {block.items.map((item, i) => (
            <li key={i}>{linkifyText(item)}</li>
          ))}
        </ul>
      );

    case "table":
      return (
        <div className={styles.tableWrapper} role="region" aria-label="Table" tabIndex={0}>
          <table className={styles.blockTable}>
            <thead>
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "tip":
      return (
        <aside className={styles.blockTip}>
          <span className={styles.calloutIcon} aria-hidden="true">
            <Lightbulb size={18} strokeWidth={2} />
          </span>
          <p className={styles.calloutText}>
            <strong className={styles.calloutLabel}>Tip</strong>
            {linkifyText(block.text)}
          </p>
        </aside>
      );

    case "warning":
      return (
        <aside className={styles.blockWarning}>
          <span className={styles.calloutIcon} aria-hidden="true">
            <TriangleAlert size={18} strokeWidth={2} />
          </span>
          <p className={styles.calloutText}>
            <strong className={styles.calloutLabel}>Good to know</strong>
            {linkifyText(block.text)}
          </p>
        </aside>
      );

    case "cars":
      return (
        <div className={styles.carCardGrid}>
          {block.items.map((car) => (
            <div key={car.slug} className={styles.carCard}>
              <Link href={`/rent/${car.slug}/${car.city}`} className={styles.carCardName}>
                {car.name}
              </Link>
              <p className={styles.carCardReason}>{car.reason}</p>
              <Link href={`/rent/${car.slug}/${car.city}`} className={styles.carCardButton}>
                View {car.name}
              </Link>
            </div>
          ))}
        </div>
      );

    // Images are served as they are (images.unoptimized in next.config) and load lazily
    case "image":
      return (
        <figure className={styles.blockFigure}>
          <Image src={block.src} alt={block.alt || ""} width={1200} height={630} className={styles.blockFigureImg} sizes="(max-width: 760px) 100vw, 780px" />
          {block.caption && <figcaption className={styles.blockFigureCaption}>{block.caption}</figcaption>}
        </figure>
      );

    case "cta":
      return (
        <div className={styles.blockCta}>
          <p className={styles.blockCtaText}>{block.text}</p>
          <SmartLink href={block.buttonLink} className={styles.blockCtaButton}>
            {withoutArrow(block.buttonText)}
          </SmartLink>
        </div>
      );

    // A row of short facts or steps near the top of a post
    case "quickstats":
      return (
        <div className={styles.quickStatsGrid}>
          {block.items.map((item, i) => (
            <div key={i} className={styles.quickStatCard}>
              <span className={styles.quickStatLabel}>{item.label}</span>
              <span className={styles.quickStatValue}>{item.value}</span>
            </div>
          ))}
        </div>
      );

    // A quoted prompt or snippet (shown as written)
    case "code":
      return (
        <figure className={styles.blockQuote}>
          <Quote size={18} strokeWidth={2} className={styles.blockQuoteIcon} aria-hidden="true" />
          <blockquote className={styles.blockQuoteText}>{block.text.replace(/^"|"$/g, "")}</blockquote>
        </figure>
      );

    default:
      return null;
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default async function BlogPostPage({ params }) {
  const p = await params;
  const source = getPostBySlug(p.slug);
  if (!source) notFound();
  const post = plainDeep(source); // long dashes shown as plain hyphens

  const title = cleanTitle(post.title);

  // Section headings get ids so a link can point straight at a section (made unique)
  const used = new Set();
  const ids = post.content.map((b) => {
    if (b.type !== "h2") return null;
    let id = slugify(b.text) || "section";
    for (let n = 2; used.has(id); n++) id = `${slugify(b.text)}-${n}`;
    used.add(id);
    return id;
  });
  const category = categoryOf(post);
  const published = new Date(post.publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  // More posts: same topic first, newest first, then the newest of the rest
  const newest = (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt);
  const others = allPosts.filter((x) => x.slug !== post.slug).sort(newest);
  const morePosts = [...others.filter((x) => categoryOf(x) === category), ...others.filter((x) => categoryOf(x) !== category)].slice(0, 3).map(toCard);

  const bookLinks = [
    post.relatedCity && { href: `/cities/${post.relatedCity.slug}`, label: `Self-drive cars in ${post.relatedCity.name}`, city: true },
    post.relatedCityTwo && { href: `/cities/${post.relatedCityTwo.slug}`, label: `Self-drive cars in ${post.relatedCityTwo.name}`, city: true },
    ...(post.relatedCars || []).map((car) => ({ href: `/rent/${car.slug}/${post.relatedCity?.slug || "chennai"}`, label: `Rent ${car.name}` })),
  ].filter(Boolean);

  // ── Schemas ─────────────────────────────────────────────────────────────────
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.metaDescription,
    image: post.coverImage ? `https://www.mmmiles.com${post.coverImage}` : undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: {
      "@type": "Person",
      name: post.author,
      description: post.authorBio || "",
    },
    publisher: {
      "@type": "Organization",
      name: "MM Miles",
      logo: { "@type": "ImageObject", url: "https://www.mmmiles.com/goldlogo.png" },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://www.mmmiles.com/blog/${post.slug}`,
    },
    ...(post.wordCount && { wordCount: post.wordCount }),
    ...(post.articleSection && { articleSection: post.articleSection }),
  };

  const faqSchema =
    post.faqs?.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  // Search engines only (no breadcrumb is shown on the page)
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://www.mmmiles.com" },
      { "@type": "ListItem", position: 2, name: "Blog", item: "https://www.mmmiles.com/blog" },
      { "@type": "ListItem", position: 3, name: post.title, item: `https://www.mmmiles.com/blog/${post.slug}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      {faqSchema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />

      <main className={`${ui.homeType} ${styles.page}`} data-mm>
        <div className={ui.container}>
          <article>
            {/* Hero: title and details on the left, a small framed photo on the right */}
            <header className={`${styles.hero} ${post.coverImage ? "" : styles.heroNoImage}`}>
              <div className={styles.heroText}>
                <span className={styles.postCategory}>{category}</span>
                <h1 className={styles.postTitle}>{title}</h1>
                <div className={styles.postMeta}>
                  <span className={styles.metaItem}>
                    <UserRound size={15} strokeWidth={2} aria-hidden="true" />
                    {post.author}
                  </span>
                  <span className={styles.metaItem}>
                    <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
                    <time dateTime={post.publishedAt}>{published}</time>
                  </span>
                  {post.readTime && (
                    <span className={styles.metaItem}>
                      <Clock3 size={15} strokeWidth={2} aria-hidden="true" />
                      {post.readTime}
                    </span>
                  )}
                </div>
              </div>
              {post.coverImage && (
                <div className={styles.heroMedia}>
                  <Image src={post.coverImage} alt={post.coverImageAlt || title} fill priority sizes="(max-width: 760px) 100vw, 460px" className={styles.heroImage} />
                </div>
              )}
            </header>

            {/* The article, full width */}
            <div className={styles.content}>
              {post.content.map((block, i) => (
                <Block key={i} block={block} id={ids[i]} />
              ))}

              {/* Author */}
              {post.authorBio && (
                <div className={styles.authorBio}>
                  <span className={styles.authorBioAvatar} aria-hidden="true">
                    {post.author.charAt(0)}
                  </span>
                  <div className={styles.authorBioContent}>
                    <span className={styles.authorBioLabel}>Written by</span>
                    <span className={styles.authorBioName}>{post.author}</span>
                    <p className={styles.authorBioText}>{post.authorBio}</p>
                  </div>
                </div>
              )}

              {/* FAQs */}
              {post.faqs?.length > 0 && (
                <section className={styles.faqSection} aria-labelledby="post-faq-title">
                  <h2 id="post-faq-title" className={styles.faqSectionTitle}>
                    Frequently asked questions
                  </h2>
                  <div className={styles.faqList}>
                    {post.faqs.map(({ question, answer }, i) => (
                      <details key={i} className={styles.faqItem}>
                        <summary>{question}</summary>
                        <p>{answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              {/* Book your car (end of the article, as before) */}
              {bookLinks.length > 0 && (
                <section className={styles.bookSection} aria-labelledby="post-book-title">
                  <h2 id="post-book-title" className={styles.bookSectionTitle}>
                    Book your self-drive car
                  </h2>
                  <p className={styles.bookSectionLead}>Zero deposit, insurance included and delivered to your door.</p>
                  <div className={styles.bookLinks}>
                    {bookLinks.map((l) => (
                      <Link key={l.href} href={l.href} className={styles.bookLink}>
                        {l.city ? <MapPin size={15} strokeWidth={2} aria-hidden="true" /> : null}
                        {l.label}
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </article>

          {/* More posts */}
          {morePosts.length > 0 && (
            <section className={styles.morePostsSection} aria-labelledby="post-more-title">
              <div className={styles.morePostsHead}>
                <h2 id="post-more-title" className={styles.morePostsTitle}>
                  More from the blog
                </h2>
                <Link href="/blog" className={styles.morePostsAll}>
                  View all posts
                  <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
                </Link>
              </div>
              <div className={styles.morePostsGrid}>
                {morePosts.map((card) => (
                  <BlogCard key={card.slug} post={card} sizes="(max-width: 760px) 84vw, (max-width: 1200px) 45vw, 33vw" />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
