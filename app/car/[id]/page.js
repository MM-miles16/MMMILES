"use client";
// Car page, in the landing page's design.
// - Top: a back link. Then a two-column layout on computers: the photo gallery and the car's
//   details on the left, a booking card that stays in view on the right (name, rating, key specs,
//   trip dates you can change, the all-in price with its full breakdown, Book). Phones: one column
//   (gallery, name, trip and price, details) with a booking bar fixed to the bottom.
// - Details: what every trip includes, about the car, specifications and features, the host,
//   the cancellation timeline for these dates, the car's FAQs; then more cars with the same number
//   of seats in the same city, with a compare option (up to 2, side by side with this car).
// - Photos: a mosaic on computers and tablets (the main photo with up to 4 more as tiles beside it);
//   a swipe strip on phones; tapping opens a full-screen viewer.
// - Coupon: checked here with the same API as checkout, shown in the breakdown, kept through login.
// - Book now turns the booking card itself into "Confirm and pay" (ConfirmStep: details,
//   documents, terms, Razorpay); Back returns to the trip. No popup, no checkout page step.
// The data side is unchanged: the vehicles query, the date checks and defaults, the Bengaluru
// preview (no booking: Book opens the "not available" dialog), the login link.
// Prices use the same calculation as checkout (lib/pricing).
import { isBookableCity } from "@/lib/cities";
import { offersDelivery } from "@/lib/delivery";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  BadgePercent,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Expand,
  Fuel,
  Gauge,
  Headset,
  MapPin,
  Plus,
  Route,
  Settings2,
  ShieldCheck,
  Star,
  TicketPercent,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { calculatePricing, estimatePrice, WEEKEND_SURGE } from "../../../lib/pricing";
import { formatDuration, formatINR, parseTripDateTime, perPerson, tripPrice } from "../../../lib/tripPrice";
import { formatTripTime, parseTripTime, searchPageUrl, startingSearch } from "../../../lib/searchDefaults";
import { WELCOME_OFF } from "../../../lib/offers";
import { asShowcase, isShowcaseView } from "../../../lib/showcase";
import { supabase } from "../../../lib/supabaseClient";
import UnavailableDialog from "../../components/UnavailableDialog";
import CalendarModal from "../../components/CalendarModal";
import ConfirmStep from "./ConfirmStep";
import Loading from "../../components/Loading";
import { getSession, useSession } from "../../components/sitewide/useSession";
import ui from "../../components/landing/ui.module.css";
import styles from "./car.module.css";

// Supabase storage base URL for car images
const STORAGE_BASE_URL = "/api/sb/storage/v1/object/public/car-images/";

const getFullImageUrl = (imageUrl) => {
  if (!imageUrl) return "/cars/default.jpg";
  return imageUrl.startsWith("http") ? imageUrl : `${STORAGE_BASE_URL}${imageUrl}`;
};

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Date → "21 Nov, 9 AM"
function whenText(d) {
  if (!d) return "Pick a time";
  const h = d.getHours();
  const hour = h === 0 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${hour}`;
}

// What a trip includes and doesn't (checkout's "Inclusion / Exclusions" list; typos fixed and the
// stray "along with Bike" dropped)
const TRIP_RULES = [
  { ok: false, text: "Fuel not included. Guest should return the car with the same fuel level as at start." },
  { ok: false, text: "Check with host for Fastag recharge." },
  { ok: false, text: "Trip Protection excludes: Off-road use, driving under influence, over-speeding, restricted zones." },
  { ok: true, text: "Carry original Driving License and Aadhaar card as proof, as per the Host requirements." },
];

// Insurance exceptions (same wording as before)
const POLICY_EXCEPTIONS = [
  "Driving under the influence of alcohol or drugs",
  "Overspeeding beyond legal limits",
  "Off-roading, racing, or stunt driving",
  "Using the vehicle for commercial goods transport",
  "Not valid in government-declared danger zones",
  "Driving through flooded or waterlogged areas",
  "Travel in certain restricted regions",
];

// Brings the booking card's top into view only when it's off screen (or hidden under the header)
function revealCard(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < 64 || r.top > window.innerHeight - 160) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function CarPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Only bookable cities (Chennai, Coimbatore, Bengaluru — see lib/cities) continue; others go to /comingsoon
  useEffect(() => {
    const city = searchParams.get("city");
    if (city && !isBookableCity(city)) {
      router.push(`/comingsoon?city=${encodeURIComponent(city)}`);
    }
  }, [searchParams, router]);

  const { id } = useParams();
  const pickup = searchParams.get("pickup") || searchParams.get("pickupTime");
  const returnTime = searchParams.get("return") || searchParams.get("returnTime");

  // No dates in the link (shared link, Google, typed URL) or a pickup that has already passed:
  // use the visitor's saved dates, else tomorrow 9 AM → day after 9 AM, so prices and Book work
  const needsDates = !pickup || !returnTime || !(parseTripTime(pickup) > new Date());
  useEffect(() => {
    if (!needsDates) return;
    const { start, end } = startingSearch();
    const params = new URLSearchParams(searchParams.toString());
    ["pickupTime", "returnTime"].forEach((k) => params.delete(k));
    params.set("pickup", formatTripTime(start));
    params.set("return", formatTripTime(end));
    router.replace(`/car/${id}?${params}`, { scroll: false });
  }, [needsDates, id, searchParams, router]);

  // Past pickup or a trip under 6 hours: explain and go home (same checks as before)
  useEffect(() => {
    if (!pickup || !returnTime || needsDates) return;
    const startDate = parseTripDateTime(pickup);
    const endDate = parseTripDateTime(returnTime);
    if (!startDate || !endDate) return;
    const pastBuffer = 5 * 60 * 1000; // small buffer for clock differences
    if (startDate < new Date(Date.now() - pastBuffer)) {
      toast.error("Pickup time cannot be in the past.");
      setTimeout(() => router.push("/"), 2000);
      return;
    }
    if (endDate - startDate < 6 * 60 * 60 * 1000) {
      toast.error("Minimum booking duration is 6 hours.");
      setTimeout(() => router.push("/"), 2000);
    }
  }, [pickup, returnTime, needsDates, router]);

  const [rawCar, setCar] = useState(null);
  const [host, setHost] = useState(null);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUnavailable, setShowUnavailable] = useState(false); // Bengaluru preview car: Book was tapped
  const [showCoverage, setShowCoverage] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewer, setViewer] = useState(null); // index of the photo open full screen
  const [backHref, setBackHref] = useState("/search");
  const loggedIn = useSession();

  // Coupon: checked here with the same API as checkout, then used by "Confirm and pay"
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null); // { code, discount }
  const [couponError, setCouponError] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  // How the customer gets the car: picked up from the host (default) or delivered by the host
  const [handover, setHandover] = useState("pickup");
  // "Confirm and pay" in the booking card (?pay=1 brings it back after login or DigiLocker)
  const [payOpen, setPayOpen] = useState(false);
  const cardRef = useRef(null);
  const loginUrlRef = useRef("/login");
  const onNeedLogin = useCallback(() => router.push(loginUrlRef.current), [router]);
  const payParam = searchParams.get("pay") === "1";
  useEffect(() => {
    if (!loading && payParam) setPayOpen(true);
  }, [loading, payParam]);
  // "Confirm and pay" changes only the card: the page scrolls just when the card isn't on screen
  // (phones, Book pressed in the bottom bar). On computers the card keeps its place and ends just
  // above the window's bottom (--confirm-max follows it as you scroll); the step scrolls inside.
  useEffect(() => {
    if (!payOpen || loading) return undefined;
    const el = cardRef.current;
    if (!el) return undefined;
    requestAnimationFrame(() => revealCard(el));
    const wide = window.matchMedia("(min-width: 1001px)");
    let raf = 0;
    const fit = () => {
      raf = 0;
      if (!wide.matches) return el.style.removeProperty("--confirm-max");
      // on-screen pixels, turned into the page's own (laptops show this page at 80–90%)
      const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
      const top = Math.max(el.getBoundingClientRect().top, 0);
      el.style.setProperty("--confirm-max", `${Math.max(380, Math.round((window.innerHeight - top - 20) / zoom))}px`);
    };
    const later = () => {
      if (!raf) raf = requestAnimationFrame(fit);
    };
    fit();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
      el.style.removeProperty("--confirm-max");
    };
  }, [payOpen, loading]);
  useEffect(() => {
    if (searchParams.get("handover") === "delivery") setHandover("delivery");
  }, [searchParams]);
  const couponApi = useRef({});

  useEffect(() => {
    async function fetchCar() {
      try {
        const { data: vehicle, error } = await supabase.from("vehicles").select("*, hosts(*), vehicle_images(*)").eq("id", id).single();
        if (error) throw error;

        // safely parse features/faqs
        const parsedVehicle = {
          ...vehicle,
          features: typeof vehicle.features === "string" ? JSON.parse(vehicle.features) : vehicle.features || [],
          faqs: typeof vehicle.faqs === "string" ? JSON.parse(vehicle.faqs) : vehicle.faqs || [],
        };

        setCar(parsedVehicle);
        setHost(vehicle.hosts || null);
        // The gallery uses the real photos; the primary image is the search-results cover, used
        // here only when there are no other photos
        const all = vehicle.vehicle_images || [];
        const product = all.filter((img) => !img.is_primary);
        setImages((product.length ? product : all).map((img) => getFullImageUrl(img.image_url)));
      } catch (e) {
        console.error("Error fetching car:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchCar();
  }, [id]);

  // A new car (from "More cars"): start at the top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [id]);

  // "Back to cars" goes to the visitor's current search
  useEffect(() => {
    setBackHref(searchPageUrl());
  }, []);

  // A coupon in the link (back from login) is applied once the car has loaded; new dates re-check it
  const couponParam = searchParams.get("coupon");
  useEffect(() => {
    if (!loading && couponParam) couponApi.current.apply?.(couponParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);
  useEffect(() => {
    couponApi.current.recheck?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup, returnTime]);

  if (loading) return <Loading fullScreen={true} />;

  // Bengaluru preview car (lib/showcase): a Chennai car opened from Bengaluru's fleet or search.
  // Shown as a Bengaluru car; Chennai-only details are hidden and it can't be booked yet.
  const showcase = isShowcaseView(rawCar, searchParams.get("city"));
  const car = showcase ? asShowcase(rawCar) : rawCar;

  if (!car) {
    return (
      <main className={`${ui.homeType} ${styles.page}`} data-mm>
        <div className={`${ui.container} ${styles.missing}`}>
          <span className={styles.missingIcon} aria-hidden="true">
            <CarFront size={28} strokeWidth={2} />
          </span>
          <h1 className={styles.missingTitle}>We couldn&apos;t find this car</h1>
          <p className={styles.missingText}>It may have been taken off the road, or the link is wrong.</p>
          <Link href={backHref} className={styles.primaryBtn}>
            Browse cars
          </Link>
        </div>
      </main>
    );
  }

  // ── Price: the same calculation as checkout (rental + insurance + convenience fee + GST) ──
  const baseDailyRate = car.base_daily_rate || 0;
  const start = parseTripDateTime(pickup);
  const end = parseTripDateTime(returnTime);
  const hours = start && end ? Math.ceil((end - start) / 3600000) : 0;
  let bill = null;
  if (baseDailyRate > 0) {
    if (hours >= 6) {
      const p = calculatePricing({ baseDailyRate, pickupTime: start, returnTime: end });
      bill = { total: p.total, rental: p.costs.rentalCost, insurance: p.costs.insuranceCost, fee: p.costs.convFee, gst: p.costs.gst, hours: p.hours, weekendHours: p.weekendHours, isTrip: true };
    } else {
      const e = estimatePrice(baseDailyRate, 24);
      bill = { total: e.total, rental: e.rentalCost, insurance: e.insuranceCost, fee: e.convFee, gst: e.gst, hours: 24, weekendHours: 0, isTrip: false };
    }
  }
  const discount = coupon && bill ? Math.min(coupon.discount, bill.total) : 0;
  const payable = bill ? bill.total - discount : 0;
  const split = bill && car.seating_capacity ? perPerson(payable, car.seating_capacity) : null;

  // Check a code with the coupon API (same amounts as checkout sends)
  const applyCoupon = async (codeArg) => {
    const code = (typeof codeArg === "string" ? codeArg : couponInput).trim().toUpperCase();
    if (!code) {
      setCouponError("Enter a coupon code.");
      return;
    }
    if (!bill) return;
    setCouponBusy(true);
    setCouponError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code, subtotal: bill.rental + bill.insurance + bill.fee, orderTotal: bill.total }),
      });
      const data = await res.json();
      if (data.valid) {
        setCoupon({ code: data.coupon.code, discount: Math.round(data.discount) });
        setCouponInput("");
        setCouponOpen(false);
      } else {
        setCoupon(null);
        setCouponOpen(true);
        setCouponInput(code);
        setCouponError(data.message || "That code didn't work.");
      }
    } catch {
      setCouponError("We couldn't check that code. Please try again.");
    } finally {
      setCouponBusy(false);
    }
  };
  couponApi.current = { apply: applyCoupon, recheck: () => coupon && applyCoupon(coupon.code) };
  const carName = `${car.make} ${car.model}`;

  const changeDates = (s, e) => {
    const params = new URLSearchParams(searchParams.toString());
    ["pickupTime", "returnTime"].forEach((k) => params.delete(k));
    params.set("pickup", formatTripTime(s));
    params.set("return", formatTripTime(e));
    router.replace(`/car/${id}?${params}`, { scroll: false });
  };

  // Home delivery: this car's own switch (vehicles.home_delivery), or the host's choice for a car
  // that hasn't been set (lib/delivery.js); the fee is paid to the host, so it isn't part of the
  // online price
  const canDeliver = !showcase && offersDelivery(car.home_delivery, host?.home_delivery);
  const confirming = payOpen && !showcase;
  const mode = canDeliver ? handover : "pickup";

  // This page, ready to reopen "Confirm and pay" (after login or DigiLocker), with the coupon and
  // the pickup / delivery choice kept
  const keepQ = (coupon ? `&coupon=${encodeURIComponent(coupon.code)}` : "") + (mode === "delivery" ? "&handover=delivery" : "");
  const payReturnUrl = `/car/${id}?pickup=${encodeURIComponent(pickup || "")}&return=${encodeURIComponent(returnTime || "")}&city=${encodeURIComponent(car.city || "")}${keepQ}&pay=1`;
  loginUrlRef.current = `/login?redirect=${encodeURIComponent(payReturnUrl)}`;

  // Book: preview cars open the "not available" dialog; otherwise log in first if needed (waiting
  // for the session check), then "Confirm and pay" opens right here. No checkout page.
  const book = async () => {
    if (showcase) {
      setShowUnavailable(true);
      return;
    }
    if (!(await getSession())) {
      router.push(loginUrlRef.current);
      return;
    }
    setPayOpen(true);
  };

  // Closing it also drops ?pay=1 (and DigiLocker's status) so a refresh doesn't reopen it
  const closePay = () => {
    setPayOpen(false);
    requestAnimationFrame(() => revealCard(cardRef.current));
    if (payParam) {
      const params = new URLSearchParams(searchParams.toString());
      ["pay", "status", "error"].forEach((k) => params.delete(k));
      router.replace(`/car/${id}?${params}`, { scroll: false });
    }
  };

  const goBack = () => {
    const fromHere = document.referrer && new URL(document.referrer).host === window.location.host;
    if (fromHere && window.history.length > 1) router.back();
    else router.push(backHref);
  };

  // Key specs (the strip under the name) and the full specification list
  const isElectric = /electric/i.test(car.fuel_type || "");
  const keySpecs = [
    car.seating_capacity && { Icon: Users, label: "Seats", value: car.seating_capacity },
    car.transmission_type && { Icon: Settings2, label: "Gearbox", value: cap(car.transmission_type) },
    car.fuel_type && { Icon: isElectric ? Zap : Fuel, label: "Fuel", value: cap(car.fuel_type) },
    car.mileage_kmpl && { Icon: Gauge, label: "Mileage", value: `${car.mileage_kmpl} km/l` },
  ].filter(Boolean);

  const specs = [
    car.model_year && { label: "Model year", value: car.model_year },
    car.vehicle_type && { label: "Body type", value: car.vehicle_type },
    car.seating_capacity && { label: "Seats", value: car.seating_capacity },
    car.transmission_type && { label: "Gearbox", value: cap(car.transmission_type) },
    car.fuel_type && { label: "Fuel", value: cap(car.fuel_type) },
    car.mileage_kmpl && { label: "Mileage", value: `${car.mileage_kmpl} km/l` },
    car.has_ac && { label: "Air conditioning", value: "Yes" },
    car.has_gps && { label: "GPS", value: "Yes" },
    ...(car.features || []).filter((f) => f && f.feature).map((f) => ({ label: f.feature, value: f.value })),
  ].filter(Boolean);

  const km = car.range_km_limit && car.range_km_limit.range_km_limit ? car.range_km_limit : null;

  const included = [
    { Icon: ShieldCheck, title: "Insurance included", text: bill ? `${formatINR(bill.insurance)} of your price covers standard damages.` : "Standard damages are covered.", action: { label: "What's not covered", onClick: () => setShowCoverage(true) } },
    { Icon: Wallet, title: "No security deposit", text: "Nothing blocked on your card, at booking or at handover." },
    canDeliver
      ? { Icon: MapPin, title: "Pickup or home delivery", text: "Collect it from the host, or have the host bring it to you." }
      : { Icon: MapPin, title: "Pick up at the host's location", text: "Collect and return it there. Exact address sent once you book." },
    { Icon: Headset, title: "24×7 support", text: "Call or WhatsApp a real person, day or night." },
  ].filter(Boolean);

  // Cancellation for these dates (same rules as checkout)
  const now = Date.now();
  const refundSteps = start
    ? [
        { pct: "90% refund", until: new Date(start.getTime() - 24 * 3600000), tone: styles.stepGood },
        { pct: "50% refund", until: new Date(start.getTime() - 4 * 3600000), tone: styles.stepMid },
      ]
    : [];

  const faqs = (car.faqs || []).filter((q) => q && q.question);

  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      <div className={ui.container}>
        <button type="button" className={styles.back} onClick={goBack}>
          <ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />
          Back to cars
        </button>

        <div className={styles.layout}>
          {/* ── Photos ── */}
          <Gallery images={images} name={carName} onOpen={setViewer} />

          {/* ── Name, specs, trip and price, Book (stays in view on computers) ── */}
          <aside className={styles.aside}>
            <div className={styles.asideInner}>
              {/* Name, one quiet line of facts, then the key specs as a strip */}
              <div className={styles.titleBlock}>
                <h1 className={styles.title}>{carName}</h1>
                <ul className={styles.meta}>
                  <li className={styles.metaRating}>
                    <Star size={15} strokeWidth={0} fill="currentColor" aria-hidden="true" />
                    {car.rating ? (
                      <>
                        <strong>{car.rating}</strong>
                        <span className={styles.srOnly}> out of 5</span>
                      </>
                    ) : (
                      <strong>New</strong>
                    )}
                  </li>
                  {car.vehicle_type && (
                    <li>
                      <CarFront size={15} strokeWidth={2} aria-hidden="true" />
                      {car.vehicle_type}
                    </li>
                  )}
                  {car.model_year && (
                    <li>
                      <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
                      {car.model_year} model
                    </li>
                  )}
                  <li>
                    <MapPin size={15} strokeWidth={2} aria-hidden="true" />
                    {car.city}
                  </li>
                </ul>
                {keySpecs.length > 0 && (
                  <dl className={styles.keySpecs} style={{ "--cols": keySpecs.length }}>
                    {keySpecs.map(({ Icon, label, value }) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              <section
                ref={cardRef}
                className={`${styles.bookCard} ${confirming ? styles.bookCardConfirm : ""}`}
                aria-labelledby={confirming ? "confirm-title" : "trip-title"}
              >
                {confirming ? (
                  <ConfirmStep
                    onBack={closePay}
                    onNeedLogin={onNeedLogin}
                    car={car}
                    carName={carName}
                    pickup={pickup}
                    returnTime={returnTime}
                    whenFrom={whenText(start)}
                    whenTo={whenText(end)}
                    handover={mode}
                    couponCode={coupon?.code || null}
                    returnUrl={payReturnUrl}
                    digilocker={payParam && searchParams.get("status") ? { status: searchParams.get("status"), error: searchParams.get("error") } : null}
                  />
                ) : (
                  <>
                    <h2 id="trip-title" className={styles.cardTitle}>
                      Your trip
                    </h2>

                    {/* Pick-up ┄ trip length ┄ return; opens the calendar */}
                    <button type="button" className={styles.ticket} onClick={() => setCalendarOpen(true)} aria-label={`Change dates: pick-up ${whenText(start)}, return ${whenText(end)}`}>
                      <span className={styles.ticketPart}>
                        <span className={styles.ticketLabel}>Pick-up</span>
                        <span className={styles.ticketValue}>{whenText(start)}</span>
                      </span>
                      <span className={styles.ticketGap} aria-hidden="true">
                        <span className={styles.duration}>
                          <CalendarDays size={13} strokeWidth={2.2} />
                          {bill?.isTrip ? formatDuration(bill.hours) : "Dates"}
                        </span>
                      </span>
                      <span className={`${styles.ticketPart} ${styles.ticketEnd}`}>
                        <span className={styles.ticketLabel}>Return</span>
                        <span className={styles.ticketValue}>{whenText(end)}</span>
                      </span>
                    </button>

                    {/* How you get the car */}
                    <div className={styles.handover} role={canDeliver ? "radiogroup" : undefined} aria-label="How you get the car">
                      <p className={styles.handoverTitle}>How you get the car</p>
                      {[
                        { key: "pickup", Icon: MapPin, title: "Pick up at the host's location", text: "Exact address shared once you book." },
                        ...(canDeliver ? [{ key: "delivery", Icon: Truck, title: "Home delivery", text: "The host brings it to you. You return it to the host's address.", tag: "From ₹500" }] : []),
                      ].map((o) => {
                        const on = mode === o.key;
                        const Tag = canDeliver ? "button" : "div";
                        return (
                          <Tag
                            key={o.key}
                            {...(canDeliver ? { type: "button", role: "radio", "aria-checked": on, onClick: () => setHandover(o.key) } : {})}
                            className={`${styles.handoverOpt} ${on && canDeliver ? styles.handoverOn : ""} ${canDeliver ? "" : styles.handoverOnly}`}
                          >
                            <span className={styles.handoverIcon} aria-hidden="true">
                              <o.Icon size={18} strokeWidth={2} />
                            </span>
                            <span className={styles.handoverBody}>
                              <span className={styles.handoverName}>{o.title}</span>
                              <span className={styles.handoverText}>{o.text}</span>
                            </span>
                            {o.tag && <span className={styles.handoverTag}>{o.tag}</span>}
                          </Tag>
                        );
                      })}
                      {mode === "delivery" && (
                        <p className={styles.handoverNote}>
                          Paid to the host, not online: ₹500 for the first 5 km, then ₹25 for every extra km. Share your location with the host after booking.
                        </p>
                      )}
                    </div>

                    {bill ? (
                      <>
                        <div className={styles.priceRow}>
                          <p className={styles.price}>
                            {formatINR(payable)}
                            <span>{bill.isTrip ? " all-in" : " /day all-in"}</span>
                            {discount > 0 && <s className={styles.was}>{formatINR(bill.total)}</s>}
                          </p>
                          {split && (
                            <p className={styles.split}>
                              {formatINR(split.each)} each for {split.people}
                            </p>
                          )}
                        </div>

                        <details className={styles.breakdown}>
                          <summary>
                            Price breakdown
                            <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
                          </summary>
                          <dl className={styles.lines}>
                            <div>
                              <dt>
                                Rental ({formatDuration(bill.hours)})
                                {bill.weekendHours > 0 && (
                                  <small>
                                    Includes weekend rate (+{Math.round(WEEKEND_SURGE * 100)}%) for {bill.weekendHours} hrs
                                  </small>
                                )}
                              </dt>
                              <dd>{formatINR(bill.rental)}</dd>
                            </div>
                            <div>
                              <dt>Insurance</dt>
                              <dd>{formatINR(bill.insurance)}</dd>
                            </div>
                            <div>
                              <dt>Convenience fee</dt>
                              <dd>{formatINR(bill.fee)}</dd>
                            </div>
                            <div>
                              <dt>GST (18% on rental)</dt>
                              <dd>{formatINR(bill.gst)}</dd>
                            </div>
                            {discount > 0 && (
                              <div className={styles.discountLine}>
                                <dt>Coupon {coupon.code}</dt>
                                <dd>−{formatINR(discount)}</dd>
                              </div>
                            )}
                            <div className={styles.totalLine}>
                              <dt>Total</dt>
                              <dd>{formatINR(payable)}</dd>
                            </div>
                          </dl>
                        </details>

                        {/* Cars with a km limit: what the price covers (same words as checkout) */}
                        {km && (
                          <p className={styles.kmNote}>
                            <Route size={18} strokeWidth={2} aria-hidden="true" />
                            <span>
                              Price includes only <strong>{km.range_km_limit} km</strong> of ride. Extra usage charged at <strong>₹{km.price_per_extra_km || 0}/km</strong> after that.
                            </span>
                          </p>
                        )}

                        {/* Coupon: checked here, carried to checkout */}
                        {!showcase && (
                          <div className={styles.coupon}>
                            {coupon ? (
                              <>
                                <div className={styles.couponApplied}>
                                  <TicketPercent size={18} strokeWidth={2} aria-hidden="true" />
                                  <span className={styles.couponAppliedText}>
                                    <strong>{coupon.code}</strong> applied. You save {formatINR(discount)}.
                                  </span>
                                  <button type="button" className={styles.couponRemove} onClick={() => setCoupon(null)} aria-label={`Remove coupon ${coupon.code}`}>
                                    <X size={16} strokeWidth={2.4} />
                                  </button>
                                </div>
                                <p className={styles.couponNote}>On a first trip, checkout keeps the bigger saving: this code or ₹{WELCOME_OFF} off.</p>
                              </>
                            ) : couponOpen ? (
                              <>
                                <form
                                  className={styles.couponForm}
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    applyCoupon();
                                  }}
                                >
                                  <input
                                    className={`${styles.couponInput} ${couponError ? styles.couponInputError : ""}`}
                                    value={couponInput}
                                    onChange={(e) => {
                                      setCouponInput(e.target.value.toUpperCase());
                                      if (couponError) setCouponError("");
                                    }}
                                    placeholder="Coupon code"
                                    aria-label="Coupon code"
                                    aria-invalid={!!couponError}
                                    autoCapitalize="characters"
                                    autoComplete="off"
                                    spellCheck={false}
                                    autoFocus
                                  />
                                  <button type="submit" className={styles.couponApply} disabled={couponBusy || !couponInput.trim()}>
                                    {couponBusy ? "Checking…" : "Apply"}
                                  </button>
                                </form>
                                {couponError && (
                                  <p className={styles.couponError} role="alert">
                                    <CircleAlert size={15} strokeWidth={2.2} aria-hidden="true" />
                                    {couponError}
                                  </p>
                                )}
                                <button
                                  type="button"
                                  className={styles.couponSee}
                                  onClick={() => document.getElementById("offers")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                                >
                                  See all offers
                                </button>
                              </>
                            ) : (
                              <button type="button" className={styles.couponToggle} onClick={() => setCouponOpen(true)}>
                                <TicketPercent size={18} strokeWidth={2} aria-hidden="true" />
                                Apply a coupon
                                <ChevronRight className={styles.couponChevron} size={16} strokeWidth={2.2} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className={styles.noPrice}>Price on request. Chat with us and we&apos;ll quote your dates.</p>
                    )}

                    <button type="button" className={`${styles.primaryBtn} ${styles.bookBtn}`} onClick={book}>
                      Book now
                    </button>
                    <p className={styles.reassure}>
                      {loggedIn || showcase ? "You won't pay anything yet." : "You won't pay anything yet. A quick OTP login comes first."}
                    </p>
                  </>
                )}
              </section>
            </div>
          </aside>

          {/* ── Details ── */}
          <div className={styles.details}>
            <section className={styles.section} aria-labelledby="incl-title">
              <h2 id="incl-title" className={styles.sectionTitle}>
                Every trip includes
              </h2>
              <ul className={styles.included}>
                {included.map(({ Icon, title, text, action }) => (
                  <li key={title}>
                    <span className={styles.incIcon} aria-hidden="true">
                      <Icon size={20} strokeWidth={2} />
                    </span>
                    <span className={styles.incBody}>
                      <span className={styles.incTitle}>{title}</span>
                      <span className={styles.incText}>{text}</span>
                      {action && (
                        <button type="button" className={styles.textLink} onClick={action.onClick}>
                          {action.label}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {!showcase && bill && <Offers loggedIn={loggedIn} total={bill.total} applied={coupon?.code} busy={couponBusy} onApply={applyCoupon} />}

            <section className={styles.section} aria-labelledby="rules-title">
              <h2 id="rules-title" className={styles.sectionTitle}>
                Inclusions and exclusions
              </h2>
              <ul className={styles.rules}>
                {TRIP_RULES.map(({ ok, text }) => (
                  <li key={text} className={ok ? styles.ruleOk : styles.ruleNo}>
                    <span className={styles.ruleIcon} aria-hidden="true">
                      {ok ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                    </span>
                    <span>
                      <span className={styles.srOnly}>{ok ? "Please note: " : "Not included: "}</span>
                      {text}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {car.description && (
              <section className={styles.section} aria-labelledby="about-title">
                <h2 id="about-title" className={styles.sectionTitle}>
                  About this car
                </h2>
                <p className={styles.about}>{car.description}</p>
              </section>
            )}

            {specs.length > 0 && (
              <section className={styles.section} aria-labelledby="spec-title">
                <h2 id="spec-title" className={styles.sectionTitle}>
                  Specifications and features
                </h2>
                <dl className={styles.specs}>
                  {specs.map((s, i) => (
                    <div key={`${s.label}-${i}`}>
                      <dt>{s.label}</dt>
                      <dd>{s.value === undefined || s.value === null || s.value === "" ? "Yes" : String(s.value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {!showcase && host?.full_name && (
              <section className={styles.section} aria-labelledby="host-title">
                <h2 id="host-title" className={styles.sectionTitle}>
                  Your host
                </h2>
                <div className={styles.host}>
                  <span className={styles.hostAvatar} aria-hidden="true">
                    {host.full_name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <span className={styles.hostName}>{host.full_name}</span>
                    <span className={styles.hostNote}>Car owner on MM Miles. Our team is with you for delivery and support.</span>
                  </span>
                </div>
              </section>
            )}

            {refundSteps.length > 0 && (
              <section className={styles.section} aria-labelledby="cancel-title">
                <h2 id="cancel-title" className={styles.sectionTitle}>
                  Cancellation for these dates
                </h2>
                <ol className={styles.timeline}>
                  {refundSteps.map((s) => {
                    const passed = s.until.getTime() <= now;
                    return (
                      <li key={s.pct} className={`${s.tone} ${passed ? styles.stepPassed : ""}`}>
                        <span className={styles.stepPct}>{s.pct}</span>
                        <span className={styles.stepWhen}>{passed ? "This window has passed" : `Cancel before ${whenText(s.until)}`}</span>
                      </li>
                    );
                  })}
                  <li className={styles.stepNone}>
                    <span className={styles.stepPct}>No refund</span>
                    <span className={styles.stepWhen}>After {whenText(refundSteps[1].until)}</span>
                  </li>
                </ol>
                <p className={styles.small}>
                  The convenience fee isn&apos;t refunded.{" "}
                  <Link href="/refund" className={styles.textLink}>
                    Full cancellation policy
                  </Link>
                </p>
              </section>
            )}

            {faqs.length > 0 && (
              <section className={styles.section} aria-labelledby="faq-title">
                <h2 id="faq-title" className={styles.sectionTitle}>
                  Questions about this car
                </h2>
                <div className={styles.faqs}>
                  {faqs.map((q, i) => (
                    <details key={q.id ?? i} className={styles.faq}>
                      <summary>
                        {q.question}
                        <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
                      </summary>
                      <p>{q.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        {/* More cars with the same seats in the same city, with compare (not for Bengaluru preview
            cars: it lists the real city's cars) */}
        {!showcase && <MoreCars current={car} pickup={pickup} returnTime={returnTime} />}
      </div>

      {/* Phones: the price and Book, always in reach (hidden while confirming: Pay is in the card) */}
      {!confirming && (
        <div className={styles.bar}>
          <div className={styles.barPrice}>
            <span className={styles.barTotal}>{bill ? formatINR(payable) : "Price on request"}</span>
            {bill && <span className={styles.barNote}>{bill.isTrip ? `all-in for ${formatDuration(bill.hours)}` : "per day, all-in"}</span>}
          </div>
          <button type="button" className={`${styles.primaryBtn} ${styles.barBtn}`} onClick={book}>
            Book now
          </button>
        </div>
      )}

      {calendarOpen && <CalendarModal isOpen={calendarOpen} onClose={() => setCalendarOpen(false)} initialPickupDate={start} initialReturnDate={end} onApply={(s, e) => changeDates(s, e)} />}

      {viewer !== null && <Viewer images={images} start={viewer} name={carName} onClose={() => setViewer(null)} />}

      {showCoverage && <CoverageDialog onClose={() => setShowCoverage(false)} />}


      {showcase && (
        <UnavailableDialog
          open={showUnavailable}
          onClose={() => setShowUnavailable(false)}
          carName={carName}
          city={car.city}
          image={(() => {
            const all = car.vehicle_images || [];
            const cover = all.find((i) => i.is_primary) || all[0];
            return cover ? getFullImageUrl(cover.image_url) : null;
          })()}
          pickup={pickup}
          returnTime={returnTime}
        />
      )}
    </main>
  );
}

// ── Photo gallery: the main photo (swipe, or arrows on computers) with up to 4 tiles beside it on
//    computers and tablets; tapping any photo opens the viewer ──
function Gallery({ images, name, onOpen }) {
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);
  const photos = images.length ? images : ["/cars/default.jpg"];

  const onScroll = () => {
    const el = trackRef.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };
  const goTo = (i) => {
    const el = trackRef.current;
    if (!el) return;
    const n = (i + photos.length) % photos.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  // computers and tablets: up to 4 more photos as tiles beside the main one
  const tiles = photos.slice(1, 5);
  const extra = photos.length - 5;

  return (
    <div className={`${styles.gallery} ${tiles.length ? "" : styles.gallerySingle}`}>
      <div className={styles.stage}>
        <div ref={trackRef} className={styles.track} onScroll={onScroll}>
          {photos.map((src, i) => (
            <button key={src + i} type="button" className={styles.slide} onClick={() => onOpen(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
              <Image src={src} alt={`${name}, photo ${i + 1}`} fill sizes="(max-width: 760px) 100vw, (max-width: 1000px) 62vw, 40vw" priority={i === 0} className={styles.slideImg} />
            </button>
          ))}
        </div>
        {photos.length > 1 && (
          <>
            <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} onClick={() => goTo(index - 1)} aria-label="Previous photo">
              <ChevronLeft size={20} strokeWidth={2.4} />
            </button>
            <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} onClick={() => goTo(index + 1)} aria-label="Next photo">
              <ChevronRight size={20} strokeWidth={2.4} />
            </button>
          </>
        )}
        <span className={styles.counter} aria-hidden="true">
          {index + 1} / {photos.length}
        </span>
        <button type="button" className={styles.expand} onClick={() => onOpen(index)}>
          <Expand size={15} strokeWidth={2.2} aria-hidden="true" />
          View photos
        </button>
      </div>
      {tiles.length > 0 && (
        <div className={`${styles.tiles} ${styles[`tiles${tiles.length}`]}`}>
          {tiles.map((src, k) => (
            <button key={src + k} type="button" className={styles.tile} onClick={() => onOpen(k + 1)} aria-label={`Open photo ${k + 2} of ${photos.length}`}>
              <Image src={src} alt="" fill sizes="(max-width: 1000px) 40vw, 22vw" className={styles.slideImg} />
              {k === tiles.length - 1 && extra > 0 && <span className={styles.tileMore}>+{extra} more</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Full-screen photo viewer: swipe or arrow keys, Escape closes ──
function Viewer({ images, start, name, onClose }) {
  const trackRef = useRef(null);
  const [index, setIndex] = useState(start);
  const photos = images.length ? images : ["/cars/default.jpg"];

  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollLeft = start * el.clientWidth;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sheet-open");
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.body.classList.remove("sheet-open");
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = (d) => {
    const el = trackRef.current;
    if (!el) return;
    const n = Math.min(Math.max(Math.round(el.scrollLeft / el.clientWidth) + d, 0), photos.length - 1);
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  return (
    <div className={styles.viewer} role="dialog" aria-modal="true" aria-label={`${name} photos`}>
      <div className={styles.viewerTop}>
        <span className={styles.viewerCount}>
          {index + 1} / {photos.length}
        </span>
        <button type="button" className={styles.viewerClose} onClick={onClose} aria-label="Close photos">
          <X size={22} strokeWidth={2.2} />
        </button>
      </div>
      <div ref={trackRef} className={styles.viewerTrack} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {photos.map((src, i) => (
          <div key={src + i} className={styles.viewerSlide}>
            <Image src={src} alt={`${name}, photo ${i + 1}`} fill sizes="100vw" className={styles.viewerImg} />
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className={`${styles.viewerArrow} ${styles.arrowPrev}`} onClick={() => step(-1)} aria-label="Previous photo" disabled={index === 0}>
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <button type="button" className={`${styles.viewerArrow} ${styles.arrowNext}`} onClick={() => step(1)} aria-label="Next photo" disabled={index === photos.length - 1}>
            <ChevronRight size={24} strokeWidth={2.4} />
          </button>
        </>
      )}
    </div>
  );
}


// ── Offers: the automatic ones (first trip ₹350 off, then a free hour) and coupon codes. Greyed
//    out with the reason when this visitor can't use one; codes apply in the booking card. ──
// Logged in: /api/dashboard/coupons says which automatic offer applies next and which codes this
// account can still use (incl. personal rewards). Logged out: the public codes; the first-trip
// offer shows as available (most visitors who aren't logged in are new).
function Offers({ loggedIn, total, applied, busy, onApply }) {
  const [data, setData] = useState(null); // { perk, codes }

  useEffect(() => {
    let alive = true;
    async function load() {
      let perk = null;
      let codes = null;
      if (loggedIn) {
        try {
          const res = await fetch("/api/dashboard/coupons", { credentials: "include", cache: "no-store" });
          if (res.ok) {
            const d = await res.json();
            perk = d.perk || null;
            if (!d.setup) codes = [...(d.mine || []).map((c) => ({ ...c, personal: true })), ...(d.offers || [])];
          }
        } catch {
          // fall back to the public codes
        }
      }
      if (!codes) {
        const { data: rows } = await supabase
          .from("coupons")
          .select("code, description, discount_type, discount_value, max_discount, min_amount, valid_until")
          .eq("is_active", true)
          .eq("is_admin_coupon", false)
          .is("assigned_user_id", null)
          .gt("valid_until", new Date().toISOString())
          .limit(6);
        codes = (rows || []).map((c) => ({
          code: c.code,
          description: c.description || "",
          type: c.discount_type === "percentage" ? "percentage" : "flat",
          value: Number(c.discount_value) || 0,
          maxDiscount: c.max_discount !== null && c.max_discount !== undefined ? Number(c.max_discount) : null,
          minAmount: Number(c.min_amount) || 0,
          validUntil: c.valid_until || null,
        }));
      }
      if (alive) setData({ perk, codes });
    }
    load();
    return () => {
      alive = false;
    };
  }, [loggedIn]);

  if (!data) return null;

  const returning = data.perk?.kind === "free_hour";
  const valid = (d) => {
    if (!d) return "";
    const t = new Date(d);
    return ` Valid till ${t.getDate()} ${MONTHS[t.getMonth()]}.`;
  };
  const items = [
    {
      key: "welcome",
      Icon: BadgePercent,
      title: `₹${WELCOME_OFF} off your first trip`,
      text: "Taken off automatically at checkout. No code needed.",
      ok: !returning,
      status: returning ? "Used on your first trip" : "Automatic",
    },
    {
      key: "hour",
      Icon: Clock,
      title: "1 free hour on every trip",
      text: "From your second trip, one hour of every trip is on us.",
      ok: returning,
      status: returning ? "Automatic" : "From your 2nd trip",
    },
    ...data.codes.map((c) => {
      const off = c.type === "percentage" ? `${c.value}% off${c.maxDiscount ? `, up to ${formatINR(c.maxDiscount)}` : ""}` : `${formatINR(c.value)} off`;
      const enough = !c.minAmount || total >= c.minAmount;
      return {
        key: c.code,
        Icon: TicketPercent,
        title: off,
        code: c.code,
        personal: c.personal,
        text: `${c.description ? `${c.description}.`.replace(/\.\.$/, ".") : ""}${c.minAmount ? ` On trips of ${formatINR(c.minAmount)} or more.` : ""}${valid(c.validUntil)}`.trim(),
        ok: enough,
        status: enough ? null : `Trips of ${formatINR(c.minAmount)}+`,
      };
    }),
  ];

  return (
    <section id="offers" className={styles.section} aria-labelledby="offers-title">
      <h2 id="offers-title" className={styles.sectionTitle}>
        Offers
      </h2>
      <p className={styles.sectionLead}>The first-trip ₹{WELCOME_OFF} and a coupon don&apos;t combine: checkout keeps the bigger saving.</p>
      <ul className={styles.offers}>
        {items.map((o) => {
          const isApplied = o.code && applied === o.code;
          return (
            <li key={o.key} className={`${styles.offerCard} ${o.ok ? "" : styles.offerOff} ${isApplied ? styles.offerApplied : ""}`}>
              <span className={styles.offerIcon} aria-hidden="true">
                <o.Icon size={20} strokeWidth={2} />
              </span>
              <span className={styles.offerBody}>
                <span className={styles.offerTitle}>
                  {o.title}
                  {o.code && <span className={styles.offerCode}>{o.code}</span>}
                  {o.personal && <span className={styles.offerMine}>Your reward</span>}
                </span>
                {o.text && <span className={styles.offerText}>{o.text}</span>}
                {!o.ok && <span className={styles.srOnly}>Not available: {o.status}</span>}
              </span>
              <span className={styles.offerSide}>
                {o.code && o.ok && !isApplied ? (
                  <button type="button" className={styles.offerApply} onClick={() => onApply(o.code)} disabled={busy}>
                    Apply
                  </button>
                ) : (
                  <span className={styles.offerStatus} aria-hidden={!o.ok ? "true" : undefined}>
                    {isApplied ? (
                      <>
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                        Applied
                      </>
                    ) : (
                      o.status
                    )}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ── What insurance doesn't cover (the same list as before) ──
function CoverageDialog({ onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
    };
  }, [onClose]);

  return (
    <div className={styles.dialogRoot}>
      <div className={styles.dialogBackdrop} onClick={onClose} />
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="coverage-title">
        <div className={styles.dialogHead}>
          <span className={styles.dialogIcon} aria-hidden="true">
            <ShieldCheck size={22} strokeWidth={2} />
          </span>
          <h2 id="coverage-title" className={styles.dialogTitle}>
            Worry-Free Miles Guaranteed
          </h2>
          <button ref={closeRef} type="button" className={styles.dialogClose} onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>
        <h3 className={styles.dialogSub}>Policy Exceptions</h3>
        <ul className={styles.exceptions}>
          {POLICY_EXCEPTIONS.map((t) => (
            <li key={t}>
              <X size={14} strokeWidth={2.6} aria-hidden="true" />
              {t}
            </li>
          ))}
        </ul>
        <button type="button" className={styles.primaryBtn} onClick={onClose}>
          OK, got it
        </button>
      </div>
    </div>
  );
}

// ── More cars: the same number of seats first (what the visitor is shopping for); when there are
//    fewer than 3, the closest sizes fill in (5 at most, one row). With compare. ──
const MAX_COMPARE = 2;

const coverOf = (v) => {
  const all = v.vehicle_images || [];
  const cover = all.find((i) => i.is_primary) || all[0];
  return cover ? getFullImageUrl(cover.image_url) : "/cars/default.jpg";
};

const carHref = (v, pickup, returnTime, city) => `/car/${v.id}?pickup=${pickup}&return=${returnTime}&city=${encodeURIComponent(city || "")}`;

function MoreCars({ current, pickup, returnTime }) {
  const [vehicles, setVehicles] = useState(null);
  const [sameCount, setSameCount] = useState(0); // how many of them have the same seats
  const [picked, setPicked] = useState([]); // ids chosen to compare
  const [comparing, setComparing] = useState(false);
  const seats = current.seating_capacity;
  const city = current.city;

  useEffect(() => {
    setPicked([]);
    async function fetchSimilarCars() {
      try {
        const base = () => supabase.from("vehicles").select("*, vehicle_images(*)").eq("city", city).eq("available_status", true).neq("id", current.id);
        // Same seats first
        let same = [];
        if (seats) {
          const { data, error } = await base().eq("seating_capacity", seats).limit(5);
          if (error) throw error;
          same = data || [];
        }
        // Too few (a 7-seater with no other 7-seaters, say): fill with the closest sizes, bigger first
        let list = same;
        if (same.length < 3) {
          const { data, error } = await base().limit(24);
          if (error) throw error;
          const gap = (v) => (seats ? Math.abs((v.seating_capacity || 0) - seats) : 0);
          const extra = (data || [])
            .filter((v) => !same.some((x) => x.id === v.id))
            .sort((a, b) => gap(a) - gap(b) || (b.seating_capacity || 0) - (a.seating_capacity || 0));
          list = [...same, ...extra].slice(0, 5);
        }
        setSameCount(same.length);
        setVehicles(list);
      } catch (e) {
        console.error("Error fetching similar cars:", e);
        setVehicles([]);
      }
    }
    fetchSimilarCars();
  }, [current.id, city, seats]);

  if (!vehicles || vehicles.length === 0) return null;

  const toggle = (vid) => setPicked((p) => (p.includes(vid) ? p.filter((x) => x !== vid) : p.length < MAX_COMPARE ? [...p, vid] : p));
  const pickedCars = picked.map((vid) => vehicles.find((v) => v.id === vid)).filter(Boolean);

  return (
    <section className={styles.more} aria-labelledby="more-title">
      <h2 id="more-title" className={styles.sectionTitle}>
        {!seats || sameCount === 0 ? `More cars in ${city}` : sameCount === vehicles.length ? `More ${seats}-seaters in ${city}` : `${seats}-seaters and similar cars in ${city}`}
      </h2>
      <p className={styles.moreLead}>
        {!seats
          ? "Other cars you can book for the same dates."
          : sameCount === 0
            ? `No other ${seats}-seaters right now, so here are the closest in size.`
            : sameCount === vehicles.length
              ? `Same size as the ${current.model}.`
              : `${seats}-seaters first, then the closest in size.`}{" "}
        Tap Compare to see up to {MAX_COMPARE} side by side with it.
      </p>

      <ul className={styles.moreList}>
        {vehicles.map((v) => {
          const total = tripPrice(v.base_daily_rate, pickup, returnTime)?.total;
          const on = picked.includes(v.id);
          const full = !on && picked.length >= MAX_COMPARE;
          return (
            <li key={v.id} className={`${styles.moreCard} ${on ? styles.moreCardOn : ""}`}>
              <div className={styles.moreStage}>
                <Image src={coverOf(v)} alt="" fill sizes="(max-width: 760px) 70vw, 30vw" className={styles.moreImg} />
              </div>
              <div className={styles.moreBody}>
                <h3 className={styles.moreName}>
                  <Link href={carHref(v, pickup, returnTime, city)} className={styles.moreLink}>
                    {v.make} {v.model}
                  </Link>
                </h3>
                <p className={styles.moreSpecs}>
                  {[v.seating_capacity && `${v.seating_capacity} seats`, cap(v.transmission_type), cap(v.fuel_type)].filter(Boolean).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </p>
                <div className={styles.moreFoot}>
                  {total ? (
                    <p className={styles.morePrice}>
                      {formatINR(total)}
                      <span> all-in</span>
                    </p>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className={`${styles.compareBtn} ${on ? styles.compareOn : ""}`}
                    aria-pressed={on}
                    disabled={full}
                    title={full ? `You can compare up to ${MAX_COMPARE} cars` : undefined}
                    onClick={() => toggle(v.id)}
                  >
                    {on ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <Plus size={14} strokeWidth={2.6} aria-hidden="true" />}
                    {on ? "Added" : "Compare"}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* The cars picked so far, and the way into the comparison */}
      {pickedCars.length > 0 && (
        <div className={styles.compareBar} role="region" aria-label="Compare cars">
          <span className={styles.compareThumbs} aria-hidden="true">
            {[current, ...pickedCars].map((v) => (
              <span key={v.id} className={styles.compareThumb}>
                <Image src={coverOf(v)} alt="" fill sizes="56px" className={styles.compareThumbImg} />
              </span>
            ))}
          </span>
          <span className={styles.compareText}>
            {current.model} vs {pickedCars.map((v) => v.model).join(" and ")}
          </span>
          <button type="button" className={styles.compareClear} onClick={() => setPicked([])}>
            Clear
          </button>
          <button type="button" className={styles.compareGo} onClick={() => setComparing(true)}>
            Compare
          </button>
        </div>
      )}

      {comparing && pickedCars.length > 0 && (
        <CompareDialog cars={[current, ...pickedCars]} currentId={current.id} pickup={pickup} returnTime={returnTime} city={city} onClose={() => setComparing(false)} />
      )}
    </section>
  );
}

// ── Side by side: this car and the picked ones, priced for the same dates ──
function CompareDialog({ cars, currentId, pickup, returnTime, city, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("sheet-open");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      document.body.classList.remove("sheet-open");
    };
  }, [onClose]);

  const priceOf = (v) => tripPrice(v.base_daily_rate, pickup, returnTime)?.total || null;
  const prices = cars.map(priceOf).filter(Boolean);
  const lowest = prices.length > 1 ? Math.min(...prices) : null;
  const none = <span className={styles.cNone}>Not listed</span>;
  const yesNo = (b) => (b === true ? "Yes" : b === false ? "No" : none);

  const rows = [
    {
      label: "Price for your dates",
      get: (v) => {
        const t = priceOf(v);
        if (!t) return none;
        return (
          <span className={styles.cPrice}>
            {formatINR(t)}
            {t === lowest && <span className={styles.cBest}>Lowest price</span>}
          </span>
        );
      },
    },
    {
      label: "When friends share",
      get: (v) => {
        const t = priceOf(v);
        if (!t || !v.seating_capacity) return none;
        const s = perPerson(t, v.seating_capacity);
        return `${formatINR(s.each)} each for ${s.people}`;
      },
    },
    { label: "Seats", get: (v) => v.seating_capacity || none },
    { label: "Gearbox", get: (v) => cap(v.transmission_type) || none },
    { label: "Fuel", get: (v) => cap(v.fuel_type) || none },
    { label: "Mileage", get: (v) => (v.mileage_kmpl ? `${v.mileage_kmpl} km/l` : none) },
    { label: "Model year", get: (v) => v.model_year || none },
    { label: "Body type", get: (v) => v.vehicle_type || none },
    {
      label: "Rating",
      get: (v) =>
        v.rating ? (
          <span className={styles.cRating}>
            <Star size={13} strokeWidth={0} fill="currentColor" aria-hidden="true" />
            {v.rating}
          </span>
        ) : (
          "New"
        ),
    },
    {
      label: "Km included",
      get: (v) => (v.range_km_limit?.range_km_limit ? `${v.range_km_limit.range_km_limit} km, then ₹${v.range_km_limit.price_per_extra_km || 0}/km` : none),
    },
    { label: "Air conditioning", get: (v) => yesNo(v.has_ac) },
    { label: "GPS", get: (v) => yesNo(v.has_gps) },
  ];

  return (
    <div className={`${styles.dialogRoot} ${styles.compareRoot}`}>
      <div className={styles.dialogBackdrop} onClick={onClose} />
      <div className={`${styles.dialog} ${styles.compareDialog}`} role="dialog" aria-modal="true" aria-labelledby="compare-title">
        <div className={styles.compareHead}>
          <div>
            <h2 id="compare-title" className={styles.dialogTitle}>
              Compare cars
            </h2>
            <p className={styles.compareSub}>All-in prices for your dates: rental, insurance, fee and GST.</p>
          </div>
          <button ref={closeRef} type="button" className={styles.dialogClose} onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>
        <div className={styles.compareScroll}>
          <table className={styles.compareTable} style={{ "--n": cars.length }}>
            <thead>
              <tr>
                <th scope="col" className={styles.cLabel}>
                  <span className={styles.srOnly}>Detail</span>
                </th>
                {cars.map((v) => (
                  <th key={v.id} scope="col">
                    <span className={styles.cCar}>
                      <span className={styles.cImg}>
                        <Image src={coverOf(v)} alt="" fill sizes="200px" className={styles.moreImg} />
                      </span>
                      <span className={styles.cName}>
                        {v.make} {v.model}
                      </span>
                      {v.id === currentId ? (
                        <span className={styles.cThis}>This car</span>
                      ) : (
                        <Link href={carHref(v, pickup, returnTime, city)} className={styles.textLink}>
                          View car
                        </Link>
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label}>
                  <th scope="row" className={styles.cLabel}>
                    {r.label}
                  </th>
                  {cars.map((v) => (
                    <td key={v.id}>{r.get(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
