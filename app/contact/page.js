import ui from "../components/landing/ui.module.css";
import ContactBlock from "../components/contact/ContactBlock";
import styles from "./contact.module.css";

// Contact, in the landing page's design: a centred heading over softly drifting colour, then the
// shared contact block (chat with us, email support, the office and social links).

export const metadata = {
  title: "Contact MM Miles | Self Drive Car Rental Chennai",
  description:
    "Contact MM Miles for self drive car rental in Chennai. Chat with us any time, email support@mmmiles.com or visit our office in Nolambur, Chennai.",
  alternates: {
    canonical: "https://www.mmmiles.com/contact",
  },
  openGraph: {
    title: "Contact MM Miles | Car Rental Chennai",
    description: "Get in touch with MM Miles: chat with us any time, email our team or visit our office in Chennai.",
    url: "https://www.mmmiles.com/contact",
  },
};

export default function ContactPage() {
  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      <section className={styles.hero} aria-labelledby="contact-title">
        <span className={`${styles.blob} ${styles.blobA}`} aria-hidden="true" />
        <span className={`${styles.blob} ${styles.blobB}`} aria-hidden="true" />
        <div className={`${ui.container} ${styles.heroInner}`}>
          <h1 id="contact-title" className={styles.title}>
            We&apos;re here to help, <span>any time</span>
          </h1>
          <p className={styles.lead}>
            Questions before you book or help during a trip: chat with us any time, email our team or visit our office in
            Chennai.
          </p>
        </div>
      </section>

      <section aria-label="Ways to reach us">
        <div className={ui.container}>
          <ContactBlock officeHeading="h2" />
        </div>
      </section>
    </main>
  );
}
