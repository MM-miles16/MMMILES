import { Mail, MapPin } from "lucide-react";
import { FaInstagram, FaLinkedinIn, FaWhatsapp } from "react-icons/fa";
import LocationArt from "../LocationArt";
import ChatCard from "./ChatCard";
import CopyEmail from "./CopyEmail";
import styles from "./ContactBlock.module.css";

// Ways to reach MM Miles, shared by /contact and the About page (user, 2026-11-27: "keep only chat
// with us and support email, office address and social links"). A bento of four cards:
// - Chat with us (the main one): a lavender card with "Start a chat" and a small chat preview;
// - Email support: the address, "Send an email" and a one-tap "Copy";
// - Our office: the city picture with its pin, the address, Google Maps and directions;
// - Follow MM Miles: Instagram, LinkedIn and the WhatsApp community.
// Cards rise in one after another; motion stops for visitors who prefer less.

export const CONTACT = {
  phone: "+918050953607",
  phoneDisplay: "+91 80509 53607",
  whatsapp: "https://wa.me/918050953607",
  email: "support@mmmiles.com",
  address:
    "Plot No: 51, VGN Nagar Phase-4, No: 62, Gurusamy Road, Nolambur, Ambattur Taluk, Tiruvallur District, Chennai 600095, Tamil Nadu",
  mapsListing: "https://maps.app.goo.gl/gpGgbDxqfo2RMTCG7",
  instagram: "https://www.instagram.com/mmmiles_official",
  linkedin: "https://www.linkedin.com/company/mm-miles/",
  // The WhatsApp community invite link (https://chat.whatsapp.com/…). Until it's filled in, the
  // "WhatsApp community" row opens the WhatsApp chat above.
  whatsappCommunity: "",
};
const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CONTACT.address)}`;

// Social links (the plain WhatsApp row became "WhatsApp community", user 2026-11-27)
const SOCIAL = [
  { href: CONTACT.instagram, name: "Instagram", handle: "@mmmiles_official", Icon: FaInstagram },
  { href: CONTACT.linkedin, name: "LinkedIn", handle: "MM Miles", Icon: FaLinkedinIn },
  { href: CONTACT.whatsappCommunity || CONTACT.whatsapp, name: "WhatsApp community", handle: "Offers and updates on WhatsApp", Icon: FaWhatsapp },
];

export default function ContactBlock({ officeHeading = "h3" }) {
  // card titles sit one level under the page's own heading
  const H = officeHeading;

  return (
    <div className={styles.bento}>
      <ChatCard styles={styles} Heading={H} />

      <article className={`${styles.card} ${styles.email}`} style={{ "--i": 1 }}>
        <span className={styles.tile} aria-hidden="true">
          <Mail size={22} strokeWidth={2} />
        </span>
        <H className={styles.cardTitle}>Email support</H>
        <a href={`mailto:${CONTACT.email}`} className={styles.emailValue}>
          {CONTACT.email}
        </a>
        <p className={styles.cardText}>We reply within 12 hours, usually much sooner.</p>
        <div className={styles.actions}>
          <a href={`mailto:${CONTACT.email}`} className={styles.btnDark}>
            Send an email
          </a>
          <CopyEmail email={CONTACT.email} className={styles.btnLight} />
        </div>
      </article>

      <article className={`${styles.card} ${styles.office}`} style={{ "--i": 2 }}>
        <div className={styles.stage} aria-hidden="true">
          <LocationArt className={styles.art} />
          <span className={styles.stageLabel}>
            <MapPin size={14} strokeWidth={2.4} />
            Nolambur, Chennai
          </span>
        </div>
        <div className={styles.officeBody}>
          <H className={styles.cardTitle}>Our office</H>
          <address className={styles.address}>{CONTACT.address}</address>
          <div className={styles.actions}>
            <a href={CONTACT.mapsListing} target="_blank" rel="noopener noreferrer" className={styles.btnDark}>
              View on Google Maps
            </a>
            <a href={DIRECTIONS_URL} target="_blank" rel="noopener noreferrer" className={styles.btnLight}>
              Get directions
            </a>
          </div>
        </div>
      </article>

      <section className={`${styles.card} ${styles.social}`} style={{ "--i": 3 }} aria-label="MM Miles on social media">
        <H className={styles.cardTitle}>Follow MM Miles</H>
        <p className={styles.cardText}>Offers, new cars and road-trip ideas.</p>
        <ul className={styles.socialList}>
          {SOCIAL.map(({ href, name, handle, Icon }) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={styles.socialRow} aria-label={`MM Miles on ${name}`}>
                <span className={styles.socialIcon} aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className={styles.socialText}>
                  <strong>{name}</strong>
                  <span>{handle}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
