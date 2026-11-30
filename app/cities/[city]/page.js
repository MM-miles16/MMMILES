import Link from "next/link";
import { notFound } from "next/navigation";
import { cars } from "@/lib/cars";
import { canonicalCity, getActiveCities, getCityBySlug, cityRobots } from "@/lib/cities";

import LandingPage from "@/app/components/landing/LandingPage";
import { getFleetSummary, getHomeFaqs, tripsPhrase } from "@/lib/landing";

// The landing page's design with this city's words; live "from" prices refresh hourly
export const revalidate = 3600;

export async function generateStaticParams() {
  return getActiveCities().map((city) => ({ city: city.slug }));
}

export async function generateMetadata({ params }) {
  const p = await params;
  const city = getCityBySlug(p.city);
  if (!city) return { title: "Not Found" };
  return {
    title: `Self Drive Car Rental in ${city.name} | No Deposit, Unlimited KM`,
    description: `Rent self drive cars in ${city.name} from ₹${city.priceFrom}/day. Zero deposit, unlimited km, home delivery across all ${city.name} areas. 10,000+ happy customers.`,
    keywords: [`self drive car rental ${city.name}`, `car rental in ${city.name}`, `rent a car ${city.name}`, `no deposit car rental ${city.name}`].join(", "),
    alternates: { canonical: `https://www.mmmiles.com/cities/${city.slug}` },
    ...cityRobots(city),
    openGraph: {
      title: `Self Drive Car Rental in ${city.name} | MM Miles`,
      description: `Rent self drive cars in ${city.name}. Zero deposit, unlimited km. Book now!`,
      url: `https://www.mmmiles.com/cities/${city.slug}`,
    },
  };
}

export default async function CityPage({ params }) {
  const p = await params;
  const city = getCityBySlug(p.city);
  if (!city) notFound();

  const popularCars = cars.filter((c) => c.popular);
  const otherCities = getActiveCities().filter((c) => c.slug !== city.slug);

  // Live fleet ("from" prices) and the FAQs shown on the page (also the FAQ schema)
  const fleetCity = canonicalCity(city.name);
  const summary = await getFleetSummary(fleetCity);
  const faqs = getHomeFaqs(summary, { city: city.name, citySlug: city.slug });

  // ── JSON-LD Schemas ──────────────────────────────────────────────────────────
  const schemas = [
    {
      "@context": "https://schema.org", "@type": "LocalBusiness",
      name: "MM Miles",
      description: `Self drive car rental in ${city.name} with zero deposit and unlimited km.`,
      url: `https://www.mmmiles.com/cities/${city.slug}`,
      telephone: city.phone,
      address: {
        "@type": "PostalAddress",
        addressLocality: city.name,
        addressRegion: city.state,
        addressCountry: "IN",
      },
      geo: { "@type": "GeoCoordinates", latitude: city.coordinates.lat, longitude: city.coordinates.lng },
      openingHours: "Mo-Su 00:00-23:59",
      priceRange: "₹₹",
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.mmmiles.com" },
        { "@type": "ListItem", position: 2, name: `Car Rental ${city.name}`, item: `https://www.mmmiles.com/cities/${city.slug}` },
      ],
    },
  ];

  return (
    <>
      {/* ── JSON-LD — read by Google, invisible to users ─────────────────────── */}
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      {/* ── SEO TEXT CONTENT — hidden from users via .seo-hidden CSS class ─────
          Google reads every word here and ranks this page.
          Users never see any of this — .seo-hidden makes it invisible.
          Position: absolute, width: 1px, height: 1px, overflow: hidden
      ──────────────────────────────────────────────────────────────────────── */}
      <section className="seo-hidden">
        <h2>Self Drive Car Rental in {city.name} | No Deposit, Unlimited KM | MM Miles</h2>
        <p>MM Miles offers self drive car rental in {city.name} starting from ₹{city.priceFrom}/day. Zero security deposit, unlimited km and home delivery across all {city.name} areas.</p>

        <h2>Browse Cars by Type in {city.name}</h2>
        <ul>
          {[["suv","SUV Rental"],["automatic","Automatic Cars"],["cheap","Budget Cars"],["sedan","Sedan Rental"],["hatchback","Hatchbacks"],["electric","Electric Cars"],["7-seater","7 Seater Cars"]].map(([slug, label]) => (
            <li key={slug}><Link href={`/cities/${city.slug}/${slug}`}>{label} in {city.name}</Link></li>
          ))}
        </ul>

        <h2>Most Popular Self Drive Cars in {city.name}</h2>
        <ul>
          {popularCars.map((car) => (
            <li key={car.slug}><Link href={`/rent/${car.slug}/${city.slug}`}>{car.name} Rental in {city.name} — ₹{car.pricePerDay}/day</Link></li>
          ))}
        </ul>

        <h2>All Self Drive Cars in {city.name}</h2>
        <ul>
          {cars.map((car) => (
            <li key={car.slug}><Link href={`/rent/${car.slug}/${city.slug}`}>{car.name} — ₹{car.pricePerDay}/day</Link></li>
          ))}
        </ul>

        <h2>Self Drive Car Rental by Area in {city.name}</h2>
        <ul>
          {city.areas.map((area) => (
            <li key={area.slug}><Link href={`/cities/${city.slug}/${area.slug}`}>Car Rental {area.name}, {city.name}</Link></li>
          ))}
        </ul>

        <h2>Popular Road Trips from {city.name}</h2>
        <ul>
          {city.popularDestinations.map(({ name, distance, time }) => (
            <li key={name}>{city.name} to {name} — {distance} ({time})</li>
          ))}
        </ul>

        {otherCities.length > 0 && (
          <>
            <h2>MM Miles in Other Cities</h2>
            <ul>
              {otherCities.map((c) => (
                <li key={c.slug}><Link href={`/cities/${c.slug}`}>Self Drive Car Rental in {c.name}</Link></li>
              ))}
            </ul>
          </>
        )}

        <h2>Why Choose MM Miles for Self Drive Car Rental in {city.name}?</h2>
        <ul>
          <li>Zero security deposit — no money blocked</li>
          <li>Unlimited km — drive anywhere in {city.state}</li>
          <li>Home delivery across all {city.name} areas</li>
          <li>Fully insured fleet</li>
          <li>24/7 roadside and customer support</li>
          <li>4.5★ rated by 10,000+ customers</li>
        </ul>
      </section>

      {/* What people see: the landing page, in this city's words */}
      <LandingPage
        faqs={faqs}
        hero={{ kicker: `Doorstep delivery across ${city.name}`, title: `Self-drive car rental in ${city.name},` }}
        fleetCity={fleetCity}
        citySlug={city.slug}
        cityName={city.name}
        trips={tripsPhrase(city.slug)}
      />
    </>
  );
}
