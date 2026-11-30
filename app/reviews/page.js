import Image from "next/image";
import Link from "next/link";
import { Quote, Search } from "lucide-react";
import { GOOGLE_REVIEW_URL } from "@/lib/googleReview";
import ui from "../components/landing/ui.module.css";
import styles from "./reviews.module.css";

// Customer reviews, in the landing page's design: a centred heading with "Write a review on Google",
// then every review as a soft-tinted quote card (lavender, sky, mist, and one midnight card in every
// four, like the homepage slider) in a masonry grid, and a closing call to share a trip on Google.

export const metadata = {
  title: "Customer Reviews",
  description:
    "What renters say about MM Miles self-drive car rentals: clean cars, doorstep delivery, no hidden charges and 24×7 support.",
  alternates: { canonical: "https://www.mmmiles.com/reviews" },
};

const REVIEWS = [
  {
    name: "Rohan Kumar",
    role: "Family trip",
    image: "/r11.jpg",
    text: "MM Miles made our family trip smooth and stress-free. The SUV was spotless, spacious, and super comfortable. Customer support was always available when needed. Truly the best family travel experience we've had.",
  },
  {
    name: "Sneha L.",
    role: "Emergency booking",
    image: "/r22.jpg",
    text: "My car broke down suddenly but MM Miles saved the day. A replacement arrived within an hour of booking. Their polite, professional staff made it effortless. Fast, reliable, and truly dependable service.",
  },
  {
    name: "Arjundas",
    role: "Frequent traveller",
    image: "/r33.jpg",
    text: "Even during peak holiday rush, cars were on time. Pickup and drop were smooth without any waiting. Every vehicle I rent feels fresh and well-maintained. MM Miles always ensures a premium experience and excellence.",
  },
  {
    name: "Kavita Dev",
    role: "Corporate client",
    image: "/r44.jpg",
    text: "I rent cars from MM Miles for work trips often and MM Miles never fails. Booking and delivery are seamless every single time. The cars are spotless, reliable, and stylish too. Perfect for clients who expect professionalism.",
  },
  {
    name: "Rahul S.",
    role: "Weekend getaway",
    image: "/r55.jpg",
    text: "Rented a car for a short weekend escape out of town. It was clean, perfectly maintained, and fuel-efficient. Pickup was quick, return even faster with no hassle. MM Miles made travel feel effortless and fun.",
  },
  {
    name: "Priyanka",
    role: "Corporate event",
    image: "/r66.jpg",
    text: "We hired cars from MM Miles for a company event in Bangalore. All vehicles arrived early and spotless inside out. Drivers were polite and well-dressed professionals. A flawless execution from start to finish.",
  },
  {
    name: "Vikram T.",
    role: "Monthly renter",
    image: "/r77.jpg",
    text: "I've been using MM Miles for long-term car rentals. Renewals and payments are smooth and well managed. Cars always arrive freshly detailed and maintained. They make recurring rentals completely stress-free.",
  },
  {
    name: "Meera Jain",
    role: "Leisure traveller",
    image: "/r88.jpg",
    text: "We toured South India using MM Miles premium SUV. The ride was smooth even on long scenic stretches. Their support team checked in midway to ensure comfort. It truly felt like traveling with complete peace of mind.",
  },
  {
    name: "Aditya P.",
    role: "College trip",
    image: "/r99.jpg",
    text: "Booked a compact car for our weekend college road trip. Affordable pricing with excellent vehicle condition. Pickup and return were seamless, quick, and easy. A premium experience even for a student budget.",
  },
  {
    name: "Neha Joshna",
    role: "Airport pickup",
    image: "/r1010.jpg",
    text: "Booked a 5 AM airport transfer and the car arrived early. Driver was courteous and drove safely the whole way. Clean interiors and fresh fragrance made it pleasant. MM Miles has become my go-to for every trip.",
  },
  {
    name: "Suresh M.",
    role: "Luxury ride",
    image: "/r1111.jpg",
    text: "Hired a luxury sedan for my anniversary celebration. The car arrived shining, elegant, and with a sweet note. Every tiny detail reflected class and professionalism. A perfect blend of style, comfort, and reliability.",
  },
  {
    name: "Ananya B.",
    role: "Long-term lease",
    image: "/r1212.jpg",
    text: "Opted cars from MM Miles long-term lease for work travel. Monthly renewals are effortless with zero downtime. Car swaps are instant, clean, and well organized. Truly dependable and premium in every sense.",
  },
];

const TONES = [styles.lavender, styles.sky, styles.mist, styles.midnight];

function GoogleMark({ size = 18 }) {
  return <Image src="/google-icon.png" alt="" width={size} height={size} className={styles.gMark} />;
}

export default function ReviewsPage() {
  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      <section className={styles.hero} aria-labelledby="reviews-title">
        <div className={ui.container}>
          <h1 id="reviews-title" className={styles.title}>
            Loved by people who <span>drive with us</span>
          </h1>
          <p className={styles.lead}>Real trips, in our renters&apos; own words.</p>
          <div className={styles.actions}>
            <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={styles.googleBtn}>
              <GoogleMark />
              Write a review on Google
              <span className={styles.srOnly}> (opens in a new tab)</span>
            </a>
            <Link href="/#search" className={styles.findBtn}>
              <Search size={17} strokeWidth={2.2} aria-hidden="true" />
              Find a car
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.listSection} aria-label="Customer reviews">
        <div className={ui.container}>
          <ul className={styles.grid}>
            {REVIEWS.map((r, i) => (
              <li key={r.name} className={`${styles.card} ${TONES[i % TONES.length]}`} style={{ "--i": i }}>
                <Quote size={26} className={styles.quoteIcon} aria-hidden="true" />
                <blockquote className={styles.text}>{r.text}</blockquote>
                <div className={styles.person}>
                  <Image src={r.image} alt="" width={88} height={88} className={styles.avatar} />
                  <div>
                    <p className={styles.name}>{r.name}</p>
                    <p className={styles.role}>{r.role}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Closing call: share your own trip */}
          <div className={styles.cta}>
            <div>
              <h2 className={styles.ctaTitle}>Drove with us? Tell others on Google</h2>
              <p className={styles.ctaText}>A few lines about your trip helps the next renter choose with confidence.</p>
            </div>
            <a href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={styles.ctaBtn}>
              <GoogleMark />
              Write a review
              <span className={styles.srOnly}> (opens in a new tab)</span>
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
