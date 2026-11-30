// Server-side data for the redesigned homepage: live fleet numbers, internal links and FAQs.
// Prices come from Supabase (refreshed hourly) so the page never advertises a stale "from" price.
import { cars as carModels, carTypes } from "@/lib/cars";
import { getCityBySlug } from "@/lib/cities";
import { allInPrice, WEEKEND_SURGE } from "@/lib/tripPrice";
import { carModelSlug, TYPE_SINGULAR } from "@/lib/carMatch";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const formatINR = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

// Which live cars count towards each /cities/{city}/{type} page
const TYPE_MATCHERS = {
  suv: (v) => /suv/i.test(v.vehicle_type || ""),
  sedan: (v) => /sedan/i.test(v.vehicle_type || ""),
  hatchback: (v) => /hatch/i.test(v.vehicle_type || ""),
  luxury: (v) => /luxury/i.test(v.vehicle_type || ""),
  automatic: (v) => /auto/i.test(v.transmission_type || ""),
  cheap: () => true,
  electric: (v) => /electric/i.test(v.fuel_type || ""),
  "7-seater": (v) => v.seating_capacity >= 7,
};

// "Maruti Suzuki Fronx" → "maruti-fronx"; only returns slugs that have a /rent page
const knownSlugs = new Set(carModels.map((c) => c.slug));
function modelSlug(make, model) {
  const slug = carModelSlug(`${make} ${model}`);
  return knownSlugs.has(slug) ? slug : null;
}

/**
 * Live bookable fleet for a city (Supabase `vehicles`, available_status = true).
 * Returns null if Supabase is unreachable — callers must render without prices.
 */
export async function getFleetSummary(city = "Chennai") {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const url = new URL(`${SUPABASE_URL}/rest/v1/vehicles`);
    url.searchParams.set("city", `eq.${city}`);
    url.searchParams.set("available_status", "eq.true");
    url.searchParams.set("select", "make,model,vehicle_type,fuel_type,transmission_type,seating_capacity,base_daily_rate");
    const res = await fetch(url, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const rows = (await res.json()).filter((v) => v.base_daily_rate > 0);
    if (rows.length === 0) return null;

    // All-in price of a 1-day trip (GST, insurance, fees) for the cheapest car in the list —
    // every part of the price grows with the base rate, so the cheapest base gives the cheapest total
    const minRate = (list) => (list.length ? allInPrice(Math.min(...list.map((v) => v.base_daily_rate))) : null);
    const models = [];
    for (const v of rows) {
      const slug = modelSlug(v.make, v.model);
      if (slug && !models.some((m) => m.slug === slug)) {
        models.push({ slug, name: carModels.find((c) => c.slug === slug).name });
      }
    }

    // Lowest base rate per model ("hyundai venue" → 2460), for illustrations that show real prices
    const rates = {};
    for (const v of rows) {
      const key = `${v.make} ${v.model}`.toLowerCase();
      rates[key] = Math.min(rates[key] ?? Infinity, v.base_daily_rate);
    }

    return {
      city,
      count: rows.length,
      rates,
      from: minRate(rows),
      // every car-type page's "from" price (null when the type has no cars here)
      fromByType: Object.fromEntries(Object.entries(TYPE_MATCHERS).map(([slug, match]) => [slug, minRate(rows.filter(match))])),
      // and every model's ("maruti-swift" → price)
      fromByModel: Object.fromEntries(models.map((m) => [m.slug, minRate(rows.filter((v) => modelSlug(v.make, v.model) === m.slug))])),
      // Car-type pages that actually have cars behind them
      types: carTypes.filter((t) => rows.some(TYPE_MATCHERS[t.slug] || (() => false))),
      models,
    };
  } catch (err) {
    console.error("getFleetSummary failed:", err);
    return null;
  }
}

/** Area links for a city, from lib/cities */
export function getAreas(citySlug = "chennai") {
  return getCityBySlug(citySlug)?.areas.map((a) => ({ slug: a.slug, name: a.name })) || [];
}

/**
 * "Roads worth taking": each city's own six drives (distance and time from lib/cities), with a
 * photo and, where we have one, a guide link. Bengaluru's row keeps to Karnataka. A city without
 * a row here gets no section.
 */
const ROAD_TRIPS = {
  chennai: {
    lead: "From the coast road to the hill stations, a self-drive car turns a free weekend into a trip to remember.",
    places: {
      "ECR Beach": { image: "/landing/trips/ecr.webp", label: "ECR drive" },
      "Mahabalipuram": { image: "/landing/trips/mahabalipuram.webp" },
      "Pondicherry": { image: "/landing/trips/pondicherry.webp", href: "/blog/chennai-to-pondicherry" },
      "Yercaud": { image: "/landing/trips/yercaud.webp" },
      "Kodaikanal": { image: "/landing/trips/kodaikanal.webp" },
      "Ooty": { image: "/landing/trips/ooty.webp", href: "/blog/ooty-self-drive-guide-bangalore-chennai-2026" },
    },
  },
  bangalore: {
    lead: "From sunrise at Nandi Hills to the coffee estates of Coorg, Karnataka is best explored in a self-drive car.",
    places: {
      "Nandi Hills": { image: "/landing/trips/nandi-hills.webp" },
      "Mysore": { image: "/landing/trips/mysore.webp" },
      "Chikmagalur": { image: "/landing/trips/chikmagalur.webp" },
      "Coorg": { image: "/landing/trips/coorg.webp", href: "/blog/bangalore-to-coorg-self-drive-guide-2026" },
      "Hampi": { image: "/landing/trips/hampi.webp" },
      "Gokarna": { image: "/landing/trips/gokarna.webp" },
    },
  },
};
export function getRoadTrips(citySlug = "chennai") {
  const row = ROAD_TRIPS[citySlug];
  if (!row) return { lead: "", trips: [] };
  const destinations = getCityBySlug(citySlug)?.popularDestinations || [];
  const trips = destinations
    .filter((d) => row.places[d.name])
    .map((d) => ({ ...d, ...row.places[d.name] }))
    .sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
  return { lead: row.lead, trips };
}

/**
 * Homepage FAQs — the eight topics people search most before renting (Search Console, 16 months:
 * price, out-of-state trips, km limit, home delivery, insurance, documents/age, monthly rental,
 * deposit). Answers follow the published FAQ, refund and pricing rules. One list feeds both the
 * visible accordion and the FAQPage schema; the full list lives on /faq.
 * The city, area, car-type and car-model pages pass where they are (opts) and get the same eight
 * questions in their words: { city: "Bangalore", citySlug, area: {name, landmarks},
 * type: {slug}, model: {slug, name} }. No opts = the homepage, word for word.
 */
export function getHomeFaqs(summary, opts = {}) {
  const surge = Math.round(WEEKEND_SURGE * 100);
  const city = opts.city || "Chennai";
  const cityData = getCityBySlug(opts.citySlug || "chennai");
  const { area, type, model } = opts;

  // What the price question is about, and its live "from" price
  const subject = model ? `the ${model.name}` : type ? TYPE_SINGULAR[type.slug] || "a self-drive car" : "a self-drive car";
  const from = model ? summary?.fromByModel?.[model.slug] : type ? summary?.fromByType?.[type.slug] : summary?.from;

  // Out-of-town trips people take from here
  const trips =
    city === "Chennai"
      ? "Pondicherry, Bangalore and Ooty"
      : (cityData?.popularDestinations || [])
          .slice(0, 3)
          .map((d) => d.name)
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1") || "Long drives";

  // Delivery, in this city or to this area
  const deliveryAreas =
    city === "Chennai"
      ? "Anna Nagar, Velachery, OMR, T Nagar and Adyar"
      : (cityData?.areas || [])
          .slice(0, 5)
          .map((a) => a.name)
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1");
  const near = area?.landmarks?.length ? ` (near ${area.landmarks.slice(0, 2).join(" and ")})` : "";

  // Answers are kept to about two lines
  return [
    {
      q: `How much does ${subject} cost per day in ${city}?`,
      a: from
        ? `A day starts at ${formatINR(from)} all-in, with GST, insurance and fees included. Longer trips cost less per day; weekend rental rates are ${surge}% higher.`
        : `You see the full all-in price before you pay. Longer trips cost less per day; weekend rental rates are ${surge}% higher.`,
    },
    {
      q: `Can I take the car outside ${city} or to another state?`,
      a: `Yes, with our approval before the trip. ${trips} are popular; interstate taxes, tolls and permits are paid by you.`,
    },
    {
      q: "Is there a kilometre limit?",
      a: "Most cars come with unlimited kilometres. If a car has a limit, it's shown clearly before you book.",
    },
    area
      ? {
          q: `Do you deliver the car to ${area.name}?`,
          a: `Yes. We deliver to your door in ${area.name}${near}, and collect the car when you're done.`,
        }
      : {
          q: "Do you deliver the car to my home?",
          a: deliveryAreas
            ? `Yes. We deliver across ${city}, including ${deliveryAreas}, and collect the car when you're done.`
            : `Yes. We deliver across ${city} and collect the car when you're done.`,
        },
    {
      q: "Is insurance included if the car gets damaged?",
      a: "Yes, standard motor insurance is included in your price. Damage from negligence, speeding or breaking traffic rules is paid by the renter.",
    },
    {
      q: "What documents do I need, and what's the minimum age?",
      a: "You need to be 18 or older, with a valid driving licence and a government ID such as Aadhaar, passport or PAN.",
    },
    {
      q: "Can I rent a self-drive car for a month?",
      a: "Yes, from 6 hours up to a month. Longer trips cost less per day, with up to 20% off for 14 days or more.",
    },
    {
      q: "Do I need to pay a security deposit?",
      a: "No. We never take a security deposit, not at booking and not during the trip. You only pay for the rental.",
    },
  ];
}

/** Two drives people take from a city, for the "Unlimited km" card ("Mysore or Coorg");
 *  undefined for Chennai, whose card keeps its own words */
export function tripsPhrase(citySlug = "chennai") {
  if (citySlug === "chennai") return undefined;
  const names = (getCityBySlug(citySlug)?.popularDestinations || []).slice(0, 2).map((d) => d.name);
  return names.length === 2 ? `${names[0]} or ${names[1]}` : undefined;
}
