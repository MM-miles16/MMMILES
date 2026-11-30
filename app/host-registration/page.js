// Become a host (/host-registration), in the landing page's design.
//  1. Hero: the car photo with one message and one button (simple, like the page had before)
//  2. Numbers: three counters in a row (same structure as before)
//  3. Why hosts choose MM Miles: five cards (these were one flat image before)
//  4. Four steps around a half-circle gauge on computers (same structure as before): big gradient
//     numbers in white circles, outlined pills with line icons, a gradient arc that draws itself and
//     stops that light up in turn; a zigzag of pills on smaller screens
// Icons are line icons (lucide) only, no 3D emoji.
//  5. A light call-to-action panel
//  6. Host reviews: a swipeable row with arrows
//  7. A closing call to action: a centred lavender-to-white panel with the line and two buttons
//  8. Hosting FAQs (accordion, also the page's FAQPage schema)
// "Request a call" anywhere on the page opens one form that reaches the team (HostClient.js).
import Image from "next/image";
import {
  BadgeCheck,
  BadgePercent,
  CarFront,
  Check,
  Headset,
  IdCard,
  KeyRound,
  MapPin,
  MapPinned,
  Quote,
  ShieldCheck,
  Smartphone,
  ToggleRight,
  UserRound,
  Wallet,
} from "lucide-react";
import Faq from "../components/landing/Faq";
import ui from "../components/landing/ui.module.css";
import styles from "./host.module.css";
import { CallButton, CallRequest, HostButton, HostRefCapture, HostReviews, InView, StatsCount } from "./HostClient";

export const metadata = {
  title: "Host your car and keep 80% or more of every booking",
  description:
    "List your car on MM Miles in Chennai or Bengaluru. We cap our commission at 20%, every renter is verified, payouts arrive within 7 days and our host team is there 24×7.",
  alternates: { canonical: "https://www.mmmiles.com/host-registration" },
  openGraph: {
    title: "Host your car with MM Miles",
    description: "Commission capped at 20%, verified renters, payouts within 7 days and 24×7 host support.",
    url: "https://www.mmmiles.com/host-registration",
  },
};

const STATS = [
  { to: 1500, label: "Happy users" },
  { to: 10, label: "Years of experience" },
  { to: 300, label: "Bookings per month" },
];

// The four steps around the gauge (same layout as before: 1 lower left, 2 upper left, 3 upper
// right, 4 lower right); each lights up with its stop on the arc
const STEPS = [
  { n: 1, Icon: Smartphone, title: "Sign up", text: "Register with your phone number." },
  { n: 2, Icon: ShieldCheck, title: "Get verified", text: "Complete your KYC and get verified." },
  { n: 3, Icon: ToggleRight, title: "Go live", text: "List your car in the host panel and go live." },
  { n: 4, Icon: Wallet, title: "Start earning", text: "Earn every time your car is rented." },
];

const CTA_POINTS = [
  { Icon: BadgePercent, title: "Commission capped at 20%", text: "80% or more of every booking is yours" },
  { Icon: Wallet, title: "Paid within 7 days", text: "Secure payouts after every trip" },
  { Icon: Headset, title: "24×7 host support", text: "Call or WhatsApp, day or night" },
];

// Hosting FAQs: the questions car owners search most (earnings, fees, payouts, which cars, documents,
// getting started, renter checks, damage, insurance, personal use). Every answer follows what MM Miles
// already states: commission capped at 20%, ₹0 listing fee (About), payouts within 7 days, 2018+ cars
// with RC/insurance/PUC and onboarding in 2–3 working days (hosting guides), and damage/insurance as in
// the Insurance policy (host maintains commercial cover; renter pays ₹4,500 per minor incident).
// The same list feeds the page's FAQPage schema.
const HOST_FAQS = [
  {
    q: "How much can I earn by hosting my car?",
    a: "It depends on your car, your city and how many days it's free. You keep 80% or more of every booking, because our commission is capped at 20%.",
  },
  { q: "Is there a fee to list my car?", a: "No. Listing is free. We only take a commission of up to 20% when your car is booked." },
  {
    q: "When do I get paid?",
    a: "Within 7 days of every completed trip, straight to your bank account, with a statement showing the booking, the commission and your payout.",
  },
  {
    q: "Which cars can I list?",
    a: "Hatchbacks, sedans, SUVs and MUVs from the 2018 model year onwards, with a valid RC, insurance and PUC. Cars still on EMI are welcome.",
  },
  {
    q: "What documents do I need?",
    a: "Your car's RC, insurance certificate and PUC, and your ID. You verify yourself once with DigiLocker when you register.",
  },
  {
    q: "How do I get started, and how long does it take?",
    a: "Register online. Our team visits for a free inspection and photos, and your car usually goes live within 2 to 3 working days.",
  },
  {
    q: "Who rents my car, and are they verified?",
    a: "Every renter is verified before they can book: they confirm their driving licence and ID on DigiLocker, or you check the originals at handover.",
  },
  {
    q: "Who pays if my car is damaged?",
    a: "Every renter must pick a damage protection plan. For minor external damage the renter pays you ₹4,500 per incident; theft and third-party claims go through your car's insurance.",
  },
  {
    q: "What insurance does my car need?",
    a: "Commercial comprehensive motor insurance with third-party cover, plus a self-drive rental endorsement where applicable. As the owner, you keep it valid.",
  },
  {
    q: "Can I still use my car myself?",
    a: "Yes. Block the dates you need in your host panel and your car stays off the platform until you're ready.",
  },
];

const HOST_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOST_FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

// "Pause it" card: a week in the host panel with a long weekend blocked for personal use
const WEEK = [
  { d: "Mon", n: 12 },
  { d: "Tue", n: 13 },
  { d: "Wed", n: 14 },
  { d: "Thu", n: 15 },
  { d: "Fri", n: 16, off: true },
  { d: "Sat", n: 17, off: true },
  { d: "Sun", n: 18, off: true },
];

// "One host panel" card: one car in each city, run from the same list
const FLEET = [
  { name: "Maruti Swift", city: "Chennai", src: "/landing/cars/swift.webp", onTrip: true },
  { name: "Kia Sonet", city: "Bengaluru", src: "/landing/cars/sonet.webp" },
];
// The gauge is 480 × 250, centred at (240, 240): dial ticks just inside its dashed outline
const TICKS = Array.from({ length: 25 }, (_, i) => {
  const a = ((180 - i * 7.5) * Math.PI) / 180;
  const major = i % 4 === 0;
  const at = (r) => [(240 + r * Math.cos(a)).toFixed(1), (240 - r * Math.sin(a)).toFixed(1)];
  const [x1, y1] = at(212);
  const [x2, y2] = at(major ? 196 : 203);
  return { k: i, major, x1, y1, x2, y2 };
});

const REVIEWS = [
  {
    name: "Krunal Iyer",
    role: "Fleet host",
    image: "/krunal.webp",
    text: "A month on MM Miles and it's been smooth. Every booking is clear, payments arrive on time and I always know where my car is. Hosting turned out much easier than I expected.",
  },
  {
    name: "Nisha Gupta",
    role: "Bengaluru",
    image: "/nisha.webp",
    text: "I was worried about damage before joining, but MM Miles explained the insurance protection clearly. Knowing my car is covered lets me accept bookings without the stress.",
  },
  {
    name: "Harsha Kanna",
    role: "Chennai",
    image: "/kanna.webp",
    text: "The support team is outstanding. I had a booking question late one evening and got a quick, clear answer. Support like that makes hosting comfortable and dependable.",
  },
  {
    name: "Dayanandh",
    role: "3 cars hosted",
    image: "/Dayandh.webp",
    text: "A refined platform for car owners. Insurance is well explained, support is always there and earnings are clearly shown. Hosting feels structured, secure and built for the long term.",
  },
  {
    name: "Anvitha Gowda",
    role: "Bengaluru",
    image: "/anvitha.webp",
    text: "My first booking went better than I expected. Simple process, smooth communication and a trouble-free trip. It gave me the confidence to keep hosting and recommend MM Miles.",
  },
  {
    name: "Zaid Khan",
    role: "Chennai",
    image: "/zaid.webp",
    text: "MM Miles has become a reliable extra income. Transparent operations, professional support, insurance and on-time payments make it trustworthy. It feels like a long-term partnership.",
  },
];

export default function HostPage() {
  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      {/* ───────── 1. Hero: the car photo, one message, one button ───────── */}
      <section className={styles.hero} aria-labelledby="host-title">
        <div className={ui.container}>
          <div className={styles.heroPanel}>
            <Image
              src="/host-panel-car-desk.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 760px) 1px, 100vw"
              className={`${styles.heroImg} ${styles.heroImgWide}`}
            />
            <Image
              src="/host-panel-car-mobile.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 760px) 100vw, 1px"
              className={`${styles.heroImg} ${styles.heroImgTall}`}
            />
            <div className={styles.heroCopy}>
              <p className={styles.heroKicker}>Most platforms take up to 40% of every booking</p>
              <h1 id="host-title" className={styles.heroTitle}>
                Same car, same city, same demand.
              </h1>
              <p className={styles.heroSub}>
                We cap our commission at <strong>20%</strong>.
              </p>
              <HostButton className={`${ui.btn} ${ui.btnDark} ${styles.heroBtn}`} />
            </div>
          </div>
        </div>
      </section>

      {/* ───────── 2. Numbers (three counters in a row) ───────── */}
      <section className={styles.stats} aria-label="MM Miles in numbers">
        <div className={ui.container}>
          <ul className={styles.statsRow}>
            {STATS.map((s) => (
              <li key={s.label}>
                <p className={styles.statNum}>
                  <StatsCount to={s.to} />
                  <span>+</span>
                </p>
                <p className={styles.statLabel}>{s.label}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── 3. Why hosts choose MM Miles ───────── */}
      <section className={ui.section} aria-labelledby="why-host-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="why-host-title" className={ui.title}>
              Why hosts choose MM Miles
            </h2>
            <p className={ui.lead}>More of every booking for you, and a team behind every trip.</p>
          </div>

          {/* Same bento as before; inside, each card shows a small slice of the host app that proves
              its point (white mini panels, purple line icons, green for "done"). Phones keep the two
              small cards as compact tiles. */}
          <div className={styles.bento}>
            {/* payouts: dark and wide; a payout with its 7-day track and the 20% commission */}
            <article className={`${styles.card} ${styles.cardPay}`}>
              <div className={styles.cardCopy}>
                <h3 className={styles.cardTitle}>Paid within 7 days</h3>
                <p className={styles.cardText}>
                  Secure payouts within 7 days of every trip, and a host team on call 24×7 for any payment question.
                </p>
                <p className={styles.payNote}>
                  <BadgePercent size={16} strokeWidth={2} aria-hidden="true" />
                  Commission capped at 20%
                </p>
              </div>
              <div className={styles.payStage} aria-hidden="true">
                <span className={styles.payGhost} />
                <span className={`${styles.ui} ${styles.payout}`}>
                  <span className={styles.uiHead}>
                    <span className={styles.uiIcon}>
                      <Wallet size={17} strokeWidth={2} />
                    </span>
                    <span className={styles.uiTitle}>
                      Payout
                      <small>To your bank account</small>
                    </span>
                    <span className={styles.okChip}>
                      <Check size={12} strokeWidth={3} />
                      Paid
                    </span>
                  </span>
                  <span className={styles.payoutSum}>₹10,334</span>
                  <span className={styles.payoutTrack}>
                    <i />
                  </span>
                  <span className={styles.payoutDays}>
                    <span>Trip ends</span>
                    <span>Paid by day 7</span>
                  </span>
                  <span className={styles.payoutLines}>
                    <span>
                      <span>Trip, 2 days</span>
                      <span>₹12,918</span>
                    </span>
                    <span>
                      <span>Commission (20%)</span>
                      <span>−₹2,584</span>
                    </span>
                  </span>
                </span>
              </div>
            </article>

            {/* verified renters: a renter's checks */}
            <article className={`${styles.card} ${styles.cardSky}`}>
              <span className={`${styles.cardTile} ${styles.phoneOnly}`} aria-hidden="true">
                <IdCard size={28} strokeWidth={1.7} />
              </span>
              <span className={`${styles.ui} ${styles.verify}`} aria-hidden="true">
                <span className={styles.uiHead}>
                  <span className={styles.uiAvatar}>
                    <UserRound size={18} strokeWidth={2} />
                  </span>
                  <span className={styles.uiTitle}>
                    New renter
                    <small>Checked before booking</small>
                  </span>
                </span>
                <span className={styles.verifyRow}>
                  <IdCard size={15} strokeWidth={2} />
                  Driving licence
                  <b>
                    <Check size={11} strokeWidth={3} />
                    Checked
                  </b>
                </span>
                <span className={styles.verifyRow}>
                  <BadgeCheck size={15} strokeWidth={2} />
                  ID
                  <b>
                    <Check size={11} strokeWidth={3} />
                    Verified
                  </b>
                </span>
              </span>
              <h3 className={styles.cardTitle}>Verified renters only</h3>
              <p className={styles.cardText}>Every renter is verified before they can book, so your car goes to people we know.</p>
            </article>

            {/* support: a chat with the host team */}
            <article className={`${styles.card} ${styles.cardLavender}`}>
              <span className={`${styles.cardTile} ${styles.phoneOnly}`} aria-hidden="true">
                <Headset size={28} strokeWidth={1.7} />
              </span>
              <span className={`${styles.ui} ${styles.support}`} aria-hidden="true">
                <span className={styles.uiHead}>
                  <span className={styles.uiIcon}>
                    <Headset size={17} strokeWidth={2} />
                  </span>
                  <span className={styles.uiTitle}>
                    Host team
                    <small>Day or night</small>
                  </span>
                </span>
                <span className={`${styles.bubble} ${styles.bubbleHost}`}>Can you help with a booking?</span>
                <span className={`${styles.bubble} ${styles.bubbleTeam}`}>Of course, we&apos;re on it.</span>
              </span>
              <h3 className={styles.cardTitle}>Here whenever you need us</h3>
              <p className={styles.cardText}>Call or WhatsApp our host team any time, day or night.</p>
            </article>

            {/* pause for personal use: light and wide; the car's panel with a long weekend blocked */}
            <article className={`${styles.card} ${styles.cardPause}`}>
              <div className={styles.cardCopy}>
                <h3 className={styles.cardTitle}>Need your car? Pause it.</h3>
                <p className={styles.cardText}>
                  Block dates for personal use in your host panel, and your car stays off the platform until you&apos;re
                  ready.
                </p>
              </div>
              <span className={`${styles.ui} ${styles.pausePanel}`} aria-hidden="true">
                <span className={styles.uiHead}>
                  <Image src="/landing/cars/venue.webp" alt="" width={120} height={70} className={styles.carThumb} />
                  <span className={styles.uiTitle}>
                    Hyundai Venue
                    <small>Paused Fri to Sun</small>
                  </span>
                  <span className={styles.pauseSwitch} />
                </span>
                <span className={styles.week}>
                  {WEEK.map((d) => (
                    <span key={d.n} className={d.off ? styles.dayOff : undefined}>
                      <small>{d.d}</small>
                      {d.n}
                    </span>
                  ))}
                </span>
              </span>
            </article>

            {/* every city: one list with a car in each city */}
            <article className={`${styles.card} ${styles.cardPlain} ${styles.cardCities}`}>
              <div className={styles.cardCopy}>
                <h3 className={styles.cardTitle}>One host panel, every city</h3>
                <p className={styles.cardText}>Host in Chennai or Bengaluru and run every car, booking and payout from one place.</p>
              </div>
              <span className={`${styles.ui} ${styles.fleet}`} aria-hidden="true">
                <span className={styles.uiHead}>
                  <span className={styles.uiIcon}>
                    <MapPinned size={17} strokeWidth={2} />
                  </span>
                  <span className={styles.uiTitle}>
                    My cars
                    <small>Chennai and Bengaluru</small>
                  </span>
                </span>
                {FLEET.map((c) => (
                  <span key={c.name} className={styles.fleetRow}>
                    <Image src={c.src} alt="" width={120} height={70} className={styles.carThumb} />
                    <span className={styles.uiTitle}>
                      {c.name}
                      <small>
                        <MapPin size={11} strokeWidth={2.4} />
                        {c.city}
                      </small>
                    </span>
                    <b className={c.onTrip ? styles.fleetBusy : styles.fleetFree}>{c.onTrip ? "On a trip" : "Available"}</b>
                  </span>
                ))}
              </span>
            </article>
          </div>
        </div>
      </section>

      {/* ───────── 4. Four steps around the gauge ───────── */}
      <section id="how-it-works" className={`${ui.section} ${styles.stepsSection}`} aria-labelledby="steps-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="steps-title" className={ui.title}>
              Start hosting in four steps
            </h2>
            <p className={ui.lead}>
              Confused about hosting your car? Our team is ready to help.
            </p>
          </div>

          <InView className={styles.journey}>
            <div className={styles.journeyStage}>
              <ol className={styles.jSteps}>
                {STEPS.map((s) => (
                  <li key={s.n} className={`${styles.jStep} ${styles[`jPos${s.n}`]}`} style={{ "--n": s.n }}>
                    <span className={styles.jBadge} aria-hidden="true">
                      <span className={styles.jNum}>{String(s.n).padStart(2, "0")}</span>
                    </span>
                    <span className={styles.jPill}>
                      <span className={styles.jCopy}>
                        <span className={styles.jTitle}>{s.title}</span>
                        <span className={styles.jText}>{s.text}</span>
                      </span>
                      <span className={styles.jIcon} aria-hidden="true">
                        <s.Icon size={24} strokeWidth={1.6} />
                      </span>
                    </span>
                  </li>
                ))}
              </ol>

              {/* the gauge: dashed outline with ticks, a gradient arc that draws itself, four stops
                  (in the steps' colours) that light up in turn, and a glowing half-disc holding the
                  car and its key as line icons */}
              <div className={styles.jGauge} aria-hidden="true">
                <svg viewBox="0 0 480 250">
                  <defs>
                    <linearGradient id="gauge-arc" x1="80" y1="0" x2="400" y2="0" gradientUnits="userSpaceOnUse">
                      <stop offset="0" stopColor="#5fb3ee" />
                      <stop offset="0.36" stopColor="#7d8ef2" />
                      <stop offset="0.7" stopColor="#9a7ff0" />
                      <stop offset="1" stopColor="#6b57c4" />
                    </linearGradient>
                    <radialGradient id="gauge-disc" cx="240" cy="240" r="116" gradientUnits="userSpaceOnUse">
                      <stop offset="0" stopColor="#c9c4f6" />
                      <stop offset="1" stopColor="#e6e8fb" />
                    </radialGradient>
                  </defs>
                  <path className={styles.jOuter} d="M20 240 A220 220 0 0 1 460 240" />
                  <line className={styles.jOuter} x1="20" y1="240" x2="460" y2="240" />
                  <g>
                    {TICKS.map((t) => (
                      <line key={t.k} className={t.major ? styles.jTickMajor : styles.jTick} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
                    ))}
                  </g>
                  <path className={styles.jTrack} d="M80 240 A160 160 0 0 1 400 240" />
                  <path className={styles.jArc} d="M80 240 A160 160 0 0 1 400 240" pathLength="1" />
                  <circle className={styles.jDot} style={{ "--d": 0 }} cx="80" cy="240" r="10" />
                  <circle className={styles.jDot} style={{ "--d": 1 }} cx="126.9" cy="126.9" r="10" />
                  <circle className={styles.jDot} style={{ "--d": 2 }} cx="353.1" cy="126.9" r="10" />
                  <circle className={styles.jDot} style={{ "--d": 3 }} cx="400" cy="240" r="10" />
                  <path className={styles.jGlow} d="M116 240 A124 124 0 0 1 364 240 Z" />
                  <path className={styles.jDiscOuter} d="M128 240 A112 112 0 0 1 352 240 Z" />
                  <path className={styles.jDisc} d="M148 240 A92 92 0 0 1 332 240 Z" />
                </svg>
                <span className={styles.jHub}>
                  <span className={styles.jHubCar}>
                    <CarFront strokeWidth={1.5} />
                  </span>
                  <span className={styles.jHubKey}>
                    <KeyRound strokeWidth={1.8} />
                  </span>
                </span>
              </div>
            </div>
          </InView>
        </div>
      </section>

      {/* ───────── 5. Call to action ───────── */}
      <section className={ui.section} aria-labelledby="cta-title">
        <div className={ui.container}>
          <div className={styles.cta}>
            <div className={styles.ctaCopy}>
              <h2 id="cta-title" className={styles.ctaTitle}>
                Don&apos;t let your car sit idle. <span>Earn with it.</span>
              </h2>
              <p className={styles.ctaText}>
                Host on a trusted platform, earn from verified renters, get paid within 7 days and reach our team any time,
                day or night.
              </p>
              <div className={styles.heroActions}>
                <HostButton className={`${ui.btn} ${ui.btnDark}`} />
                <CallButton className={`${ui.btn} ${ui.btnLight} ${styles.ctaCall}`} />
              </div>
            </div>
            <ul className={styles.ctaPoints}>
              {CTA_POINTS.map((p) => (
                <li key={p.title}>
                  <span className={styles.ctaIcon} aria-hidden="true">
                    <p.Icon size={22} strokeWidth={1.7} />
                  </span>
                  <span>
                    <strong>{p.title}</strong>
                    <span>{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ───────── 6. Host reviews ───────── */}
      <section className={ui.section} aria-labelledby="reviews-title">
        <div className={ui.container}>
          <HostReviews
            label="Host reviews"
            head={
              <div className={styles.reviewHeadText}>
                <h2 id="reviews-title" className={ui.title}>
                  Happy hosts, proven results
                </h2>
                <p className={ui.lead}>Take a minute. See what hosts say about MM Miles.</p>
              </div>
            }
          >
            {REVIEWS.map((r) => (
              <li key={r.name} className={styles.review}>
                <Quote className={styles.reviewQuote} size={26} strokeWidth={1.8} aria-hidden="true" />
                <p className={styles.reviewText}>{r.text}</p>
                <span className={styles.reviewWho}>
                  <Image src={r.image} alt="" width={44} height={44} className={styles.reviewAvatar} />
                  <span>
                    <strong>{r.name}</strong>
                    <span>{r.role}</span>
                  </span>
                </span>
              </li>
            ))}
          </HostReviews>
        </div>
      </section>

      {/* ───────── 7. Closing call to action: a centred panel ─────────
          Soft lavender fading to white: the line (its second half in purple), one sentence, and
          "Host your car" with "See how it works" side by side. No picture. Phones: the bottom bar
          stays the one Host button, so only "See how it works" shows here. */}
      <section className={ui.section} aria-labelledby="closer-title">
        <div className={ui.container}>
          <div className={styles.closer}>
            <h2 id="closer-title" className={styles.closerTitle}>
              Let your car earn <span>while it&apos;s parked</span>
            </h2>
            <p className={styles.closerText}>List it free in Chennai or Bengaluru and keep 80% or more of every booking.</p>
            <div className={styles.closerActions}>
              <HostButton className={`${ui.btn} ${ui.btnDark} ${styles.closerBtn}`} />
              <a href="#how-it-works" className={`${ui.btn} ${ui.btnLight} ${styles.closerHow}`}>
                See how it works
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── 8. Hosting FAQs (the same list is the page's FAQPage schema) ───────── */}
      <Faq faqs={HOST_FAQS} title="Hosting questions, answered" lead="What car owners ask most before listing their car with us." />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(HOST_FAQ_SCHEMA) }} />

      {/* phones: one button, always at the bottom of the screen (the hero's button is hidden there) */}
      <div className={styles.mobileBar}>
        <HostButton className={`${ui.btn} ${ui.btnDark} ${styles.mobileBarBtn}`} />
      </div>

      <CallRequest />
      <HostRefCapture />
    </main>
  );
}
