import SearchBar from "../SearchBar";
import ui from "./ui.module.css";
import styles from "./LandingHero.module.css";

// Homepage hero: one centred column: the kicker, the H1 Google reads and the lead, then the booking
// search front and centre. No car picture (the user removed it on 2026-11-25), and no floating
// price or deposit cards or tick row (removed on 2026-11-24).
// Must be rendered inside <CityProvider> (SearchBar uses the city context).
// City, area, car-type and car-model pages pass their own kicker, title (+ the lavender accent
// line) and lead; the defaults are the homepage's.
const LEAD =
  "Zero deposit, insurance included, and rentals from 6 hours to a month. Choose a car, pick your times and we'll bring it to you.";

export default function LandingHero({
  kicker = "Doorstep delivery across Chennai",
  title = "Self-drive car rental in Chennai,",
  accent = "delivered to your door.",
  lead = LEAD,
}) {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={ui.container}>
        <div className={styles.panel}>
          <div className={styles.copy}>
            <p className={styles.kicker}>{kicker}</p>
            <h1 id="hero-title" className={styles.title}>
              {title} <span>{accent}</span>
            </h1>
            <p className={styles.lead}>{lead}</p>
          </div>

          <div id="search" className={styles.search}>
            <SearchBar />
          </div>
        </div>
      </div>
    </section>
  );
}
