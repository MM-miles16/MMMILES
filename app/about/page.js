import Image from "next/image";
import Link from "next/link";
import {
  CalendarDays,
  CarFront,
  Check,
  CircleCheck,
  Clock,
  Compass,
  Headset,
  IndianRupee,
  InfinityIcon,
  KeyRound,
  MapPin,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Telescope,
  Timer,
  Truck,
  Wallet,
} from "lucide-react";
import { Oswald } from "next/font/google";
import { getActiveCities } from "@/lib/cities";
import ui from "../components/landing/ui.module.css";
import styles from "./about.module.css";
import CountUp from "./CountUp";
import ContactBlock from "../components/contact/ContactBlock";

export const metadata = {
  title: "About MM Miles | Self-Drive Car Rental from Chennai",
  description:
    "MM Miles is a self-drive car rental and car hosting platform from Chennai. Zero deposit, doorstep delivery, insurance included and 24×7 support. Our story, values and how to reach us.",
  alternates: {
    canonical: "https://www.mmmiles.com/about",
  },
  openGraph: {
    title: "About MM Miles | Self-Drive Car Rental from Chennai",
    description:
      "Seven years on Chennai's roads: the story, values and people behind MM Miles self-drive car rental.",
    url: "https://www.mmmiles.com/about",
  },
};

// Rounds drawing coordinates to 2 decimals (used by the illustrations below)
const round = (n) => Math.round(n * 100) / 100;

// Figures already published on this page before the redesign. "By the numbers": four separate cards,
// each in its own tint with an animated line icon (same motions as the hero badges); 7 and 2,000
// count up on first view.
const STATS = [
  { id: "years", Icon: CalendarDays, anim: "animCal", count: 7, label: "years on Chennai's roads" },
  { id: "journeys", Icon: CarFront, anim: "animCar", count: 2000, suffix: "+", label: "journeys and counting" },
  { id: "deposit", Icon: IndianRupee, anim: "animCoin", value: "₹0", label: "security deposit" },
  { id: "support", Icon: Headset, anim: "animHeadset", value: "24×7", label: "real-person support" },
];

const CHAPTERS = [
  {
    kicker: "Day one",
    title: "It started in Chennai",
    text: "A handful of cars, one phone number and a simple promise: clean cars, honest prices and help whenever you need it.",
    tone: "sky",
    art: "phone",
  },
  {
    kicker: "Doorstep delivery",
    title: "The car comes to you",
    text: "No counters and no queues. We started delivering cars to homes and offices, and collecting them when the trip was done.",
    tone: "lavender",
    art: "delivery",
  },
  {
    kicker: "Car hosting",
    title: "Opened to hosts",
    text: "Car owners can list their cars with us and earn when they are not driving, with no registration or platform fees.",
    tone: "mist",
    art: "garage",
  },
  {
    kicker: "Now",
    title: "Booked in minutes",
    text: "Book online, see the full price before you pay, and rent for anything from 6 hours to 29 days.",
    tone: "midnight",
    art: "booking",
  },
];

// A small car used by the story illustrations (faces right)
function MiniCar({ fill = "#6b57c4" }) {
  return (
    <g>
      <path
        d="M0 22 V16 Q0 12 4 11 L10 10 L16 2 Q18 0 21 0 H34 Q37 0 39 3 L44 10 L48 11 Q52 12 52 16 V22 Q52 24 50 24 H2 Q0 24 0 22 Z"
        fill={fill}
      />
      <path d="M18.5 3 H26 V10 H13.5 Z M29 3 H35.5 Q37 3 38 4.5 L42 10 H29 Z" fill="#eee8fc" />
      <circle cx="11" cy="24" r="5.5" fill="#22222e" />
      <circle cx="11" cy="24" r="2.2" fill="#c5b5ee" />
      <circle cx="41" cy="24" r="5.5" fill="#22222e" />
      <circle cx="41" cy="24" r="2.2" fill="#c5b5ee" />
    </g>
  );
}

// Floating glass cards layered over each illustration (HTML, so the text stays crisp)
const STORY_FLOATS = {
  phone: (
    <>
      <div className={`${styles.float} ${styles.floatA} ${styles.bubbleIn}`}>Hi, I need a car for Saturday</div>
      <div className={`${styles.float} ${styles.floatB} ${styles.bubbleOut}`}>
        Sure! We&apos;ll bring it to your door.
      </div>
    </>
  ),
  delivery: (
    <>
      <div className={`${styles.float} ${styles.floatA}`}>
        <span className={styles.floatIcon}>
          <Truck size={16} />
        </span>
        <span className={styles.floatText}>
          <strong>On its way</strong>
          <span>To your doorstep</span>
        </span>
      </div>
      <div className={`${styles.float} ${styles.floatB}`}>
        <span className={`${styles.floatIcon} ${styles.floatIconGreen}`}>
          <CircleCheck size={16} />
        </span>
        <span className={styles.floatText}>
          <strong>Picked up</strong>
          <span>After your trip</span>
        </span>
      </div>
    </>
  ),
  garage: (
    <>
      <div className={`${styles.float} ${styles.floatA} ${styles.floatChart}`}>
        <span className={styles.floatText}>
          <strong>Earning while idle</strong>
        </span>
        <span className={styles.bars}>
          {[0, 1, 2, 3, 4].map((b) => (
            <i key={b} style={{ "--b": b }} />
          ))}
        </span>
      </div>
      <div className={`${styles.float} ${styles.floatB}`}>
        <span className={styles.floatIcon}>
          <IndianRupee size={16} />
        </span>
        <span className={styles.floatText}>
          <strong>₹0 listing fee</strong>
          <span>No registration</span>
        </span>
      </div>
    </>
  ),
  booking: (
    <>
      <div className={`${styles.float} ${styles.floatA} ${styles.floatBill}`}>
        <strong className={styles.billTitle}>Price breakdown</strong>
        {["Rental", "Trip protection", "Convenience fee", "GST"].map((row, r) => (
          <span key={row} className={styles.billRow} style={{ "--r": r }}>
            {row}
            <i />
          </span>
        ))}
        <span className={styles.billTotal}>
          Total <em>shown before you pay</em>
        </span>
      </div>
      <div className={`${styles.float} ${styles.floatB}`}>
        <span className={styles.floatIcon}>
          <Clock size={16} />
        </span>
        <span className={styles.floatText}>
          <strong>6 hrs to 29 days</strong>
          <span>You pick the times</span>
        </span>
      </div>
    </>
  ),
};

const STORY_ART = {
  // one phone number: an incoming call from MM Miles (the real logo), ripples around the logo, the
  // answer button pulsing and the phone ringing
  phone: (
    <>
      <defs>
        <linearGradient id="saPhoneBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b3b50" />
          <stop offset="0.55" stopColor="#22222e" />
          <stop offset="1" stopColor="#16161d" />
        </linearGradient>
        <linearGradient id="saPhoneScreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f0ff" />
          <stop offset="0.6" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9f6fe" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="#6b57c4" strokeWidth="3.5" strokeLinecap="round">
        <path d="M143 50 Q151 61 143 72" className={styles.saWave} />
        <path d="M153 42 Q167 61 153 80" className={`${styles.saWave} ${styles.saWave2}`} />
        <path d="M57 50 Q49 61 57 72" className={styles.saWave} />
        <path d="M47 42 Q33 61 47 80" className={`${styles.saWave} ${styles.saWave2}`} />
      </g>
      <g className={styles.saRing}>
        <rect x="70" y="10" width="60" height="128" rx="14" fill="url(#saPhoneBody)" />
        <rect x="73.5" y="13.5" width="53" height="121" rx="11" fill="url(#saPhoneScreen)" />
        <rect x="91" y="17.5" width="18" height="5" rx="2.5" fill="#16161d" />
        <text x="100" y="33" textAnchor="middle" fontSize="4.6" fontWeight="600" letterSpacing="0.3" fill="#6b57c4">
          Incoming call
        </text>
        {/* the MM Miles logo, with call ripples */}
        <circle cx="100" cy="55" r="12" fill="none" stroke="#c5b5ee" strokeWidth="1.4" className={styles.saRipple} />
        <circle cx="100" cy="55" r="12" fill="none" stroke="#c5b5ee" strokeWidth="1.4" className={`${styles.saRipple} ${styles.saRipple2}`} />
        <circle cx="100" cy="55" r="12.5" fill="#fff" stroke="#e4dcfa" strokeWidth="1.4" />
        <image href="/brand/favicon-mark.png" x="92.5" y="47.5" width="15" height="15" />
        <text x="100" y="80" textAnchor="middle" fontSize="7.2" fontWeight="700" fill="#22222e">
          MM Miles
        </text>
        <text x="100" y="88" textAnchor="middle" fontSize="4.6" fill="#71717a">
          Chennai
        </text>
        {/* decline and answer */}
        <circle cx="87" cy="116" r="7.5" fill="#ef4444" />
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" transform="translate(87 116) rotate(135) scale(0.36) translate(-12 -12)" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <g className={styles.saAnswer}>
          <circle cx="113" cy="116" r="7.5" fill="#22c55e" />
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" transform="translate(108.7 111.7) scale(0.36)" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </>
  ),

  // doorstep delivery: the car drives up to a house
  delivery: (
    <>
      <rect x="0" y="118" width="200" height="4" rx="2" fill="rgba(34,34,46,0.15)" />
      <g>
        <polygon points="120,62 154,36 188,62" fill="#22222e" />
        <rect x="126" y="60" width="56" height="58" rx="3" fill="#ffffff" />
        <rect x="134" y="74" width="16" height="14" rx="2" fill="#c3e5fa" />
        <rect x="158" y="84" width="16" height="34" rx="2" fill="#6b57c4" />
      </g>
      <g className={styles.saDrive}>
        <g transform="translate(58 92)">
          <MiniCar fill="#22222e" />
        </g>
        <g stroke="#6b57c4" strokeWidth="3" strokeLinecap="round" className={styles.saSpeed}>
          <line x1="34" y1="98" x2="48" y2="98" />
          <line x1="40" y1="108" x2="52" y2="108" />
        </g>
      </g>
    </>
  ),

  // hosts: the garage door rolls up and the car starts earning
  garage: (
    <>
      <defs>
        <clipPath id="saGarageClip">
          <rect x="52" y="54" width="96" height="66" />
        </clipPath>
      </defs>
      <polygon points="38,56 100,20 162,56" fill="#22222e" strokeLinejoin="round" />
      <rect x="44" y="52" width="112" height="72" rx="4" fill="#ffffff" stroke="#22222e" strokeWidth="3" />
      <rect x="52" y="54" width="96" height="66" fill="#e7e2f7" />
      <g transform="translate(74 92)">
        <MiniCar />
      </g>
      <g clipPath="url(#saGarageClip)">
        <g className={styles.saDoor}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x="52" y={54 + i * 11} width="96" height="10" fill="#c5b5ee" />
          ))}
        </g>
      </g>
      <g className={styles.saCoin}>
        <circle cx="100" cy="36" r="12" fill="#ffd166" stroke="#e08e0b" strokeWidth="2" />
        <text x="100" y="41" textAnchor="middle" fontSize="14" fontWeight="700" fill="#a85f09">
          ₹
        </text>
      </g>
    </>
  ),

  // today: dates fill in, the price shows, the button turns into "Booked"
  booking: (
    <>
      <rect x="62" y="10" width="76" height="132" rx="14" fill="#ffffff" />
      <rect x="70" y="22" width="60" height="10" rx="3" fill="#c5b5ee" />
      <g className={styles.saField}>
        <rect x="70" y="40" width="28" height="18" rx="5" fill="#eee8fc" />
      </g>
      <g className={`${styles.saField} ${styles.saField2}`}>
        <rect x="102" y="40" width="28" height="18" rx="5" fill="#eee8fc" />
      </g>
      <rect x="70" y="66" width="60" height="4" rx="2" fill="#dcdce4" />
      <rect x="70" y="76" width="44" height="4" rx="2" fill="#dcdce4" />
      <g className={styles.saPrice}>
        <rect x="70" y="88" width="34" height="8" rx="3" fill="#22222e" />
      </g>
      <rect x="70" y="112" width="60" height="18" rx="9" fill="#22222e" />
      <g className={styles.saBooked}>
        <rect x="70" y="112" width="60" height="18" rx="9" fill="#22c55e" />
        <path d="M93 121 L98 126 L108 116" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </>
  ),
};

// The four smaller promises: an animated lucide icon each (motion in about.module.css)
const VALUES = [
  {
    Icon: Wallet,
    anim: "animWallet",
    tone: "toneSky",
    title: "Nothing held back",
    text: "We never block a security deposit, not at booking and not at handover.",
  },
  {
    Icon: Sparkles,
    anim: "animSparkle",
    tone: "toneLavender",
    title: "Cars you'd lend family",
    text: "Clean, well-kept cars, ready to drive the moment you open the door.",
  },
  {
    Icon: Headset,
    anim: "animHeadset",
    tone: "toneMist",
    title: "Humans, not hold music",
    text: "Call or WhatsApp us any time, day or night, before or during your trip.",
  },
  {
    Icon: Timer,
    anim: "animTimer",
    tone: "toneMist",
    title: "Your trip, your clock",
    text: "Six hours for an airport run or a month for a move. You pick the times.",
  },
];

const PRICE_CHECKS = ["Full breakdown before payment", "GST and fees shown upfront", "No deposit to chase later"];

const TRIPS = [
  { name: "ECR drive", img: "ecr" },
  { name: "Mahabalipuram", img: "mahabalipuram" },
  { name: "Pondicherry", img: "pondicherry" },
  { name: "Yercaud", img: "yercaud" },
  { name: "Kodaikanal", img: "kodaikanal" },
  { name: "Ooty", img: "ooty" },
];

const FACES = ["dinesh", "bhavya", "fazil", "ganesh", "vengat"];

// ── Hero lines and badges ──
// Curved lines fan out from behind the title to both edges (drawn in a 1600×700 box that stretches
// with the hero). Glossy badges with animated line icons (car, key, rupee coin, pin, headset, shield)
// sit on some of the lines; their positions are worked out from the same curves, so each badge sits
// exactly on its line.
const HERO_W = 1600;
const HERO_H = 700;
const EDGE_Y = [40, 125, 210, 300, 390, 480, 570, 655];

function heroCurve(side, edgeY) {
  const cx = HERO_W / 2 + side * 90;
  const cy = HERO_H * 0.46;
  const end = side < 0 ? 0 : HERO_W;
  return [
    [cx, cy],
    [cx + side * 360, cy],
    [end - side * 420, edgeY],
    [end, edgeY],
  ];
}

const pointOn = (c, t) => {
  const m = 1 - t;
  return [0, 1].map((k) => m * m * m * c[0][k] + 3 * m * m * t * c[1][k] + 3 * m * t * t * c[2][k] + t * t * t * c[3][k]);
};

const curvePath = (c) => `M${c[0].join(" ")} C${c[1].join(" ")} ${c[2].join(" ")} ${c[3].join(" ")}`;

const HERO_LINES = [-1, 1].flatMap((side) => EDGE_Y.map((y) => ({ side, d: curvePath(heroCurve(side, y)) })));

// side, which line, how far along it (0 = centre, 1 = edge), icon + its motion, colour, size (px)
const HERO_ORBS = [
  { side: -1, line: 1, t: 0.84, Icon: CarFront, anim: "animCar", tone: "orbDark", size: 78, delay: 0 },
  { side: -1, line: 4, t: 0.66, Icon: KeyRound, anim: "animKey", tone: "orbLight", size: 64, delay: 1.2, inner: true },
  { side: -1, line: 6, t: 0.86, Icon: IndianRupee, anim: "animCoin", tone: "orbLavender", size: 70, delay: 0.6 },
  { side: 1, line: 1, t: 0.74, Icon: MapPin, anim: "animPin", tone: "orbLight", size: 66, delay: 0.9, inner: true },
  { side: 1, line: 3, t: 0.88, Icon: Headset, anim: "animHeadset", tone: "orbDark", size: 76, delay: 0.3 },
  { side: 1, line: 6, t: 0.88, Icon: ShieldCheck, anim: "animShield", tone: "orbLavender", size: 66, delay: 1.5 },
].map((o) => {
  const [x, y] = pointOn(heroCurve(o.side, EDGE_Y[o.line]), o.t);
  return { ...o, x: (x / HERO_W) * 100, y: (y / HERO_H) * 100 };
});

function HeroLines({ className }) {
  return (
    <svg className={className} viewBox={`0 0 ${HERO_W} ${HERO_H}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="heroLineL" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={HERO_W / 2} y2="0">
          <stop offset="0" stopColor="#6b57c4" stopOpacity="0.5" />
          <stop offset="0.55" stopColor="#8fb8e8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#c3e5fa" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="heroLineR" gradientUnits="userSpaceOnUse" x1={HERO_W} y1="0" x2={HERO_W / 2} y2="0">
          <stop offset="0" stopColor="#6b57c4" stopOpacity="0.5" />
          <stop offset="0.55" stopColor="#8fb8e8" stopOpacity="0.45" />
          <stop offset="1" stopColor="#c3e5fa" stopOpacity="0" />
        </linearGradient>
      </defs>
      {HERO_LINES.map((l, i) => (
        <path key={i} d={l.d} fill="none" stroke={`url(#heroLine${l.side < 0 ? "L" : "R"})`} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      ))}
      {/* Soft light pulses travelling out along a few lines */}
      {HERO_LINES.filter((_, i) => i % 3 === 1).map((l, i) => (
        <path key={`p${i}`} d={l.d} fill="none" pathLength="1" className="heroPulse" style={{ animationDelay: `${i * 0.9}s` }} stroke="#6b57c4" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

// Official UN SDG colours; text is how MM Miles contributes to each goal
const SDGS = [
  {
    no: 3,
    name: "Good health and well-being",
    color: "#4c9f38",
    title: "Healthy journeys",
    line: "Clean, insured cars",
  },
  {
    no: 8,
    name: "Decent work and economic growth",
    color: "#a21942",
    title: "Fair earnings",
    line: "Idle cars earn",
  },
  {
    no: 9,
    name: "Industry, innovation and infrastructure",
    color: "#fd6925",
    title: "Digital first",
    line: "Book fully online",
  },
  {
    no: 11,
    name: "Sustainable cities and communities",
    color: "#fd9d24",
    title: "Lighter cities",
    line: "Fewer parked cars",
  },
  {
    no: 13,
    name: "Climate action",
    color: "#3f7e44",
    title: "Climate action",
    line: "Fewer cars built",
  },
];

// Condensed face for the goal tiles, close to the official SDG icon lettering
const oswald = Oswald({ subsets: ["latin"], weight: ["500", "600"], display: "swap" });

// Isometric cube outline for the goal 9 pictogram
function cube(cx, cy, s) {
  const w = round(s * 0.87);
  const h = round(s / 2);
  return (
    <g key={`${cx}-${cy}`}>
      <polygon points={`${cx},${cy - s} ${cx + w},${cy - h} ${cx + w},${cy + h} ${cx},${cy + s} ${cx - w},${cy + h} ${cx - w},${cy - h}`} />
      <polyline points={`${cx - w},${cy - h} ${cx},${cy} ${cx + w},${cy - h}`} />
      <line x1={cx} y1={cy} x2={cx} y2={cy + s} />
    </g>
  );
}

// Grid of window cut-outs for the goal 11 pictogram
function windows(x, y, cols, rows, gapX = 6, gapY = 8) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push(<rect key={`${x}-${y}-${r}-${c}`} x={x + c * gapX} y={y + r * gapY} width="3.4" height="4.6" />);
    }
  }
  return out;
}

// Vector pictograms (viewBox 0 0 100 64) — crisp at any size
const SDG_PICTOGRAMS = {
  3: (
    <>
      <polyline points="4,36 28,36 35,22 44,54 55,8 64,34" className={styles.picLine} />
      <path
        d="M80 50 C66 41 64 30 71 26.5 C75.5 24.2 79 26.5 80 29.5 C81 26.5 84.5 24.2 89 26.5 C96 30 94 41 80 50 Z"
        className={styles.picFill}
      />
    </>
  ),
  8: (
    <>
      <rect x="24" y="42" width="14" height="22" className={styles.picFill} />
      <rect x="42" y="34" width="14" height="30" className={styles.picFill} />
      <rect x="60" y="24" width="14" height="40" className={styles.picFill} />
      <polyline points="14,36 34,17 50,29 72,8" className={styles.picStroke} />
      <polygon points="63,7 80,1 76,18" className={styles.picFill} />
    </>
  ),
  9: <g className={styles.picStroke}>{[cube(50, 17, 15), cube(37, 40, 15), cube(63, 40, 15)]}</g>,
  11: (
    <>
      <polygon points="6,46 18,35 30,46 30,64 6,64" className={styles.picFill} />
      <rect x="15" y="53" width="6" height="11" className={styles.picCut} />
      <rect x="35" y="2" width="20" height="62" className={styles.picFill} />
      <g className={styles.picCut}>{windows(38.5, 7, 3, 7)}</g>
      <polygon points="59,64 59,24 76,14 76,64" className={styles.picFill} />
      <g className={styles.picCut}>{windows(62, 26, 2, 5, 7, 7.6)}</g>
      <rect x="80" y="38" width="16" height="26" className={styles.picFill} />
      <g className={styles.picCut}>{windows(83, 42, 2, 3, 6.4, 7)}</g>
    </>
  ),
  13: (
    <>
      <path d="M4 32 C24 4 76 4 96 32 C76 60 24 60 4 32 Z" className={styles.picStroke} />
      <circle cx="50" cy="32" r="16" className={styles.picFill} />
      <path
        d="M41 26 C44 21 52 20 55 24 C52 26 54 30 50 32 C46 34 47 39 43 39 C39 37 38 30 41 26 Z M57 34 C60 33 63 36 61 40 C58 42 55 39 57 34 Z"
        className={styles.picCut}
      />
    </>
  ),
};

// Goal positions around the hub (% of the stage), starting at 12 o'clock
const ORBIT = [-90, -18, 54, 126, 198].map((deg) => ({
  x: round(50 + 38 * Math.cos((deg * Math.PI) / 180)),
  y: round(50 + 38 * Math.sin((deg * Math.PI) / 180)),
}));

function SdgTile({ no, name }) {
  return (
    <div className={`${styles.sdgTile} ${oswald.className}`} aria-hidden="true">
      <div className={styles.sdgHead}>
        <span className={styles.sdgNum}>{no}</span>
        <span className={styles.sdgTitle}>{name}</span>
      </div>
      <svg viewBox="0 0 100 64" className={styles.sdgPic}>
        {SDG_PICTOGRAMS[no]}
      </svg>
    </div>
  );
}

// One source of truth for the business details: the visible card and the schema both read from here,
// so Google sees the same name, address, phone and hours as visitors (and as the home page schema).
const BUSINESS = {
  name: "MM Miles",
  phone: "+918050953607",
  phoneDisplay: "+91 80509 53607",
  whatsapp: "https://wa.me/918050953607",
  email: "support@mmmiles.com",
  street: "Plot No: 51, VGN Nagar Phase-4, No: 62, Gurusamy Road, Nolambur",
  locality: "Chennai",
  region: "Tamil Nadu",
  postalCode: "600095",
  mapsListing: "https://maps.app.goo.gl/gpGgbDxqfo2RMTCG7",
  instagram: "https://www.instagram.com/mmmiles_official",
  linkedin: "https://www.linkedin.com/company/mm-miles/",
};

function aboutSchema(cities) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": "https://www.mmmiles.com/about#webpage",
        url: "https://www.mmmiles.com/about",
        name: "About MM Miles",
        description: metadata.description,
        about: { "@id": "https://www.mmmiles.com/#localbusiness" },
        mainEntity: { "@id": "https://www.mmmiles.com/#localbusiness" },
        breadcrumb: { "@id": "https://www.mmmiles.com/about#breadcrumb" },
      },
      {
        // same @id as the home page LocalBusiness, so Google treats them as one business
        "@type": "AutoRental",
        "@id": "https://www.mmmiles.com/#localbusiness",
        name: BUSINESS.name,
        url: "https://www.mmmiles.com",
        logo: "https://www.mmmiles.com/brand/logo-midnight.webp",
        image: "https://www.mmmiles.com/landing/hero-car.webp",
        telephone: BUSINESS.phone,
        email: BUSINESS.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: BUSINESS.street,
          addressLocality: BUSINESS.locality,
          addressRegion: BUSINESS.region,
          postalCode: BUSINESS.postalCode,
          addressCountry: "IN",
        },
        hasMap: BUSINESS.mapsListing,
        openingHoursSpecification: {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
          opens: "00:00",
          closes: "23:59",
        },
        areaServed: cities.map((name) => ({ "@type": "City", name })),
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: BUSINESS.phone,
          email: BUSINESS.email,
          areaServed: "IN",
          availableLanguage: ["English", "Tamil"],
          hoursAvailable: {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: "00:00",
            closes: "23:59",
          },
        },
        sameAs: [BUSINESS.instagram, BUSINESS.linkedin],
      },
      {
        "@type": "BreadcrumbList",
        "@id": "https://www.mmmiles.com/about#breadcrumb",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://www.mmmiles.com" },
          { "@type": "ListItem", position: 2, name: "About", item: "https://www.mmmiles.com/about" },
        ],
      },
    ],
  };
}

export default function AboutPage() {
  const cities = getActiveCities().map((c) => c.name);

  return (
    <main className={`${ui.homeType} ${styles.page}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema(cities)).replace(/</g, "\\u003c") }}
      />
      {/* ───────── Hero: centred, with curved lines fanning out to glossy MM Miles badges ───────── */}
      <section className={styles.hero} aria-labelledby="about-title">
        <div className={`${ui.container} ${styles.heroStage}`}>
          <HeroLines className={styles.heroLines} />

          {HERO_ORBS.map((o) => (
            <span
              key={o.anim}
              className={`${styles.orb} ${styles[o.tone]} ${o.inner ? styles.orbInner : ""}`}
              style={{ "--x": `${o.x.toFixed(2)}%`, "--y": `${o.y.toFixed(2)}%`, "--s": o.size, "--d": `${o.delay}s` }}
              aria-hidden="true"
            >
              <o.Icon className={`${styles.orbIcon} ${styles[o.anim]}`} strokeWidth={1.8} />
            </span>
          ))}

          <div className={styles.heroCopy}>
            {/* Phones: the badges sit in a row above the title */}
            <div className={styles.orbRow} aria-hidden="true">
              {HERO_ORBS.map((o) => (
                <span key={o.anim} className={`${styles.orb} ${styles[o.tone]}`} style={{ "--s": 46, "--d": `${o.delay}s` }}>
                  <o.Icon className={`${styles.orbIcon} ${styles[o.anim]}`} strokeWidth={1.9} />
                </span>
              ))}
            </div>

            <h1 id="about-title" className={styles.heroTitle}>
              Self-drive, the way it <span>always should have been.</span>
            </h1>
            <p className={styles.heroLead}>
              Self-drive car rentals and car hosting from Chennai, made as easy and honest as borrowing a
              friend&apos;s car.
            </p>
            <div className={styles.heroActions}>
              <Link href="/#search" className={`${ui.btn} ${ui.btnDark}`}>
                <Search size={18} aria-hidden="true" /> Find a car
              </Link>
              <Link href="/host-registration" className={`${ui.btn} ${styles.btnOutline}`}>
                Become a host
              </Link>
            </div>
            <div className={styles.heroProof}>
              <span className={styles.faces} aria-hidden="true">
                {FACES.map((f) => (
                  <Image key={f} src={`/landing/people/${f}.webp`} alt="" width={32} height={32} />
                ))}
              </span>
              <span>
                <strong>2,000+ journeys</strong> and counting
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Stats: four separate cards ───────── */}
      <section className={styles.statsSection} aria-label="MM Miles in numbers">
        <div className={ui.container}>
          <ul className={styles.stats}>
            {STATS.map(({ id, Icon, anim, count, suffix, value, label }, i) => (
              <li key={id} className={styles.stat} style={{ "--i": i }}>
                <span className={styles.statIcon} aria-hidden="true">
                  <Icon className={`${styles.statIconSvg} ${styles[anim]}`} strokeWidth={1.8} />
                </span>
                <div className={styles.statBody}>
                  <p className={styles.statValue} data-mm-keep>
                    {count != null ? <CountUp to={count} /> : value}
                    {suffix}
                  </p>
                  <p className={styles.statLabel} data-mm-keep>
                    {label}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── Story: a deck of chapter cards that stack as you scroll ───────── */}
      <section className={ui.section} aria-labelledby="story-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="story-title" className={ui.title}>
              The road so far
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              We built the rental we wanted ourselves: no deposits blocked for weeks, no hidden costs, no paperwork.
            </p>
          </div>

          <ol className={styles.deck}>
            {CHAPTERS.map((c, i) => (
              <li key={c.title} className={`${styles.chapterCard} ${styles[c.tone]}`} style={{ "--i": i }}>
                <div className={styles.chapterCopy}>
                  {/* one row: the outlined chapter number, the kicker, and where you are in the story */}
                  <div className={styles.chapterTop}>
                    <span className={styles.chapterNum} aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p className={styles.chapterKicker}>{c.kicker}</p>
                    <span className={styles.progress}>
                      <span className={styles.progressBar} aria-hidden="true">
                        {CHAPTERS.map((_, k) => (
                          <i key={k} className={`${k <= i ? styles.progressOn : ""} ${k === i ? styles.progressNow : ""}`} />
                        ))}
                      </span>
                      <span className={styles.progressLabel}>
                        {i + 1} of {CHAPTERS.length}
                      </span>
                    </span>
                  </div>
                  <h3 className={styles.chapterTitle}>{c.title}</h3>
                  <p className={styles.chapterText}>{c.text}</p>
                </div>
                <div className={styles.chapterArt} aria-hidden="true">
                  <span className={styles.artGlow} />
                  <svg viewBox="0 0 200 150">{STORY_ART[c.art]}</svg>
                  {STORY_FLOATS[c.art]}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────── Values ───────── */}
      <section className={`${ui.section} ${styles.valuesSection}`} aria-labelledby="values-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="values-title" className={ui.title}>
              Five promises behind every booking
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              What you can count on every time you book with MM Miles, from the first search to handing back the keys.
            </p>
          </div>

          <div className={styles.bento}>
            <article className={`${styles.value} ${styles.valueBig}`}>
              <div className={styles.valueBigHead}>
                <span className={styles.valueIcon} aria-hidden="true">
                  <ReceiptText className={`${styles.valueIconSvg} ${styles.animReceipt}`} strokeWidth={1.8} />
                </span>
                <p className={styles.valueKicker}>Promise one</p>
              </div>
              <h3 className={styles.valueBigTitle}>The price you see is the price you pay</h3>
              <p className={styles.valueBigText}>
                Before you pay, you see every line: rental, trip protection, convenience fee and GST. No add-ons
                waiting at the handover.
              </p>
              <ul className={styles.checks}>
                {PRICE_CHECKS.map((t) => (
                  <li key={t}>
                    <span className={styles.checkMark} aria-hidden="true">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </article>

            {/* Desktop: four cards in the bento. Phones: one grouped list card. */}
            <div className={styles.valueList}>
              {VALUES.map(({ Icon, anim, tone, title, text }) => (
                <article key={title} className={`${styles.value} ${styles[tone]}`}>
                  <span className={styles.valueIcon} aria-hidden="true">
                    <Icon className={`${styles.valueIconSvg} ${styles[anim]}`} strokeWidth={1.8} />
                  </span>
                  <div className={styles.valueBody}>
                    <h3 className={styles.valueTitle}>{title}</h3>
                    <p className={styles.valueText}>{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Where people go ───────── */}
      <section className={ui.section} aria-labelledby="trips-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="trips-title" className={ui.title}>
              Roads worth taking
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              From the coast road to the hill stations, a self-drive car turns a free weekend into a trip to remember.
            </p>
          </div>

          <ul className={styles.trips}>
            {TRIPS.map((t) => (
              <li key={t.name} className={styles.trip}>
                <Image
                  src={`/landing/trips/${t.img}.webp`}
                  alt={`${t.name}, a popular self-drive trip from Chennai`}
                  fill
                  sizes="(max-width: 760px) 60vw, (max-width: 1080px) 33vw, 200px"
                  className={styles.tripImg}
                />
                <span className={styles.tripName}>{t.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── Mission & vision: two light tiles joined by the infinity badge ───────── */}
      <section className={`${ui.section} ${styles.purposeSection}`} aria-labelledby="purpose-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="purpose-title" className={ui.title}>
              Built around freedom
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              Two ideas guide every booking we take, every car we hand over and every host who joins us.
            </p>
          </div>

          <div className={styles.purposeGrid}>
            <article className={`${styles.purposeTile} ${styles.purposeMission}`}>
              <p className={styles.purposeTag}>
                <span className={styles.purposeTagIcon} aria-hidden="true">
                  <Compass size={15} />
                </span>
                Our mission
              </p>
              <h3 className={styles.purposeQuote}>
                Give every traveller the <mark>freedom to explore</mark>, with comfort, confidence and care.
              </h3>
              <p className={styles.purposeText}>
                Every drive should become a memory that lasts long after the engine stops.
              </p>
              <span className={styles.purposeMark} aria-hidden="true">
                01
              </span>
            </article>

            <div className={styles.purposeBadge} aria-hidden="true">
              <InfinityIcon strokeWidth={2} />
            </div>

            <article className={`${styles.purposeTile} ${styles.purposeVision}`}>
              <p className={styles.purposeTag}>
                <span className={styles.purposeTagIcon} aria-hidden="true">
                  <Telescope size={15} />
                </span>
                Our vision
              </p>
              <h3 className={styles.purposeQuote}>
                A future where self-drive means <mark>total freedom</mark>, and we set the standard for it.
              </h3>
              <p className={styles.purposeText}>
                New benchmarks in reliability, efficiency and service, one trip at a time.
              </p>
              <span className={styles.purposeMark} aria-hidden="true">
                02
              </span>
            </article>
          </div>
        </div>
      </section>

      {/* ───────── Responsibility: five goals orbiting one shared car ───────── */}
      <section className={`${ui.section} ${styles.sdgSection}`} aria-labelledby="sdg-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="sdg-title" className={ui.title}>
              Five global goals
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              Sharing cars means fewer cars sitting idle and fewer people needing to buy one. Here is where we line up.
            </p>
          </div>

          {/* Hub = MM Miles; the five goals sit around it, lit one after another */}
          <div className={styles.orbit}>
            <svg className={styles.orbitLines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {SDGS.map((g, i) => (
                <line
                  key={g.no}
                  x1="50"
                  y1="50"
                  x2={ORBIT[i].x}
                  y2={ORBIT[i].y}
                  className={styles.orbitLine}
                  style={{ "--goal": g.color, "--i": i }}
                />
              ))}
            </svg>

            {/* Centre: the MM Miles logo, a lavender shine sweeping across it, pulses going out to the goals */}
            <div className={styles.hub} aria-hidden="true">
              <span className={styles.hubPulse} />
              <span className={`${styles.hubPulse} ${styles.hubPulse2}`} />
              <span className={styles.hubLogoWrap}>
                <span className={styles.hubLogo} />
              </span>
              <span className={styles.hubText}>MM Miles</span>
            </div>

            <ol className={styles.nodes}>
              {SDGS.map((g, i) => (
                <li
                  key={g.no}
                  className={styles.node}
                  style={{ "--goal": g.color, "--i": i, "--x": `${ORBIT[i].x}%`, "--y": `${ORBIT[i].y}%` }}
                >
                  <SdgTile no={g.no} name={g.name} />
                  <div className={styles.nodeText}>
                    <h3 className={styles.nodeTitle}>
                      {g.title}
                      <span className={styles.srOnly}>
                        {" "}
                        (UN Goal {g.no}: {g.name})
                      </span>
                    </h3>
                    <p className={styles.nodeLine}>{g.line}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ───────── Contact: the shared contact block (also on /contact) ───────── */}
      <section className={`${ui.section} ${styles.contactSection}`} aria-labelledby="contact-title">
        <div className={ui.container}>
          <div className={ui.head}>
            <h2 id="contact-title" className={ui.title}>
              Get in touch
            </h2>
            <p className={`${ui.lead} ${styles.headLead}`}>
              Questions before you book, or help in the middle of a trip: chat with us any time, or email our team.
            </p>
          </div>

          <ContactBlock />
        </div>
      </section>
    </main>
  );
}
