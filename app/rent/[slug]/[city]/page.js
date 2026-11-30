import Link from "next/link";
import { notFound } from "next/navigation";
import { cars, getCarBySlug } from "@/lib/cars";
import { canonicalCity, getActiveCities, getCityBySlug, cityRobots } from "@/lib/cities";

import LandingPage from "@/app/components/landing/LandingPage";
import { getFleetSummary, getHomeFaqs, tripsPhrase } from "@/lib/landing";

// The landing page's design with this car's words; prices refresh hourly
export const revalidate = 3600;

export async function generateStaticParams() {
  const params = [];
  const activeCities = getActiveCities();
  cars.forEach((car) => {
    activeCities.forEach((city) => params.push({ slug: car.slug, city: city.slug }));
  });
  return params;
}

export async function generateMetadata({ params }) {
  const p = await params;
  const car = getCarBySlug(p.slug);
  const city = getCityBySlug(p.city);
  if (!car || !city) return { title: "Not Found" };
  return {
    title: `${car.name} Rental in ${city.name} | Self Drive | No Deposit`,
    description: `Rent ${car.name} in ${city.name} from ₹${car.pricePerDay}/day. Zero deposit, unlimited km, home delivery across ${city.name}. Book in 2 minutes!`,
    keywords: [`${car.name} rental ${city.name}`, `${car.name} self drive ${city.name}`, `rent ${car.name} ${city.name}`].join(", "),
    alternates: { canonical: `https://www.mmmiles.com/rent/${car.slug}/${city.slug}` },
    ...cityRobots(city),
    openGraph: {
      title: `${car.name} Rental in ${city.name} | MM Miles`,
      description: `Rent ${car.name} in ${city.name}. Zero deposit, unlimited km. Book now!`,
      url: `https://www.mmmiles.com/rent/${car.slug}/${city.slug}`,
    },
  };
}

export default async function CarCityPage({ params }) {
  const p = await params;
  const car = getCarBySlug(p.slug);
  const city = getCityBySlug(p.city);
  if (!car || !city) notFound();

  const otherCities = getActiveCities().filter((c) => c.slug !== city.slug);
  const relatedCars = cars.filter((c) => c.type === car.type && c.slug !== car.slug).slice(0, 5);

  // Live fleet ("from" prices) and the FAQs shown on the page (also the FAQ schema)
  const fleetCity = canonicalCity(city.name);
  const summary = await getFleetSummary(fleetCity);
  const faqs = getHomeFaqs(summary, { city: city.name, citySlug: city.slug, model: { slug: car.slug, name: car.name } });

  const schemas = [
    {
      "@context": "https://schema.org", "@type": "Product",
      name: `${car.name} Self Drive Rental - ${city.name}`,
      description: `Rent ${car.name} in ${city.name} for self drive. ${car.description}`,
      brand: { "@type": "Brand", name: "MM Miles" },
      offers: {
        "@type": "AggregateOffer",
        lowPrice: car.pricePerHour, highPrice: car.pricePerDay,
        priceCurrency: "INR", availability: "https://schema.org/InStock",
        areaServed: { "@type": "City", name: city.name, addressRegion: city.state, addressCountry: "IN" },
        seller: { "@type": "Organization", name: "MM Miles" },
      },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.mmmiles.com" },
        { "@type": "ListItem", position: 2, name: `Car Rental ${city.name}`, item: `https://www.mmmiles.com/cities/${city.slug}` },
        { "@type": "ListItem", position: 3, name: `${car.name} ${city.name}`, item: `https://www.mmmiles.com/rent/${car.slug}/${city.slug}` },
      ],
    },
  ];

  return (
    <>
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      {/* ── SEO CONTENT — hidden from users via .seo-hidden ──────────────────── */}
      <section className="seo-hidden">
        <h2>{car.name} Rental in {city.name} | Self Drive | No Deposit</h2>
        <p>Rent {car.name} in {city.name} starting from ₹{car.pricePerHour}/hour or ₹{car.pricePerDay}/day. Zero deposit, unlimited km, home delivery across all {city.name} areas. Fully insured.</p>

        <h2>Why Rent {car.name} from MM Miles in {city.name}?</h2>
        <ul>
          <li>Zero security deposit — no money blocked</li>
          <li>Unlimited km — drive anywhere in {city.state}</li>
          <li>Home delivery across all {city.name} areas</li>
          <li>Fully insured {car.name} — no hidden charges</li>
          <li>24/7 roadside assistance in {city.name}</li>
        </ul>

        <h2>About {car.name}</h2>
        <ul>
          <li>Transmission: {car.transmission}</li>
          <li>Seats: {car.seats}</li>
          <li>Fuel: {car.fuel}</li>
          <li>Features: {car.features.join(", ")}</li>
        </ul>

        <h2>Popular Road Trips from {city.name} in {car.name}</h2>
        <ul>
          {city.popularDestinations.map(({ name, distance, time }) => (
            <li key={name}>{city.name} to {name} — {distance} ({time})</li>
          ))}
        </ul>

        <h2>{car.name} Delivery Areas in {city.name}</h2>
        <ul>
          {city.areas.map((area) => (
            <li key={area.slug}><Link href={`/cities/${city.slug}/${area.slug}`}>{area.name}</Link></li>
          ))}
        </ul>

        {otherCities.length > 0 && (
          <>
            <h2>Rent {car.name} in Other Cities</h2>
            <ul>
              {otherCities.map((c) => (
                <li key={c.slug}><Link href={`/rent/${car.slug}/${c.slug}`}>{car.name} Rental in {c.name}</Link></li>
              ))}
            </ul>
          </>
        )}

        {relatedCars.length > 0 && (
          <>
            <h2>Other {car.type} Cars in {city.name}</h2>
            <ul>
              {relatedCars.map((c) => (
                <li key={c.slug}><Link href={`/rent/${c.slug}/${city.slug}`}>{c.name} Rental in {city.name} — ₹{c.pricePerDay}/day</Link></li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* What people see: the landing page, in this car's words */}
      <LandingPage
        faqs={faqs}
        hero={{
          kicker: `Doorstep delivery across ${city.name}`,
          title: `Self-drive ${car.name} in ${city.name},`,
          lead: `${car.description} Zero deposit, insurance included, and rentals from 6 hours to a month.`,
        }}
        fleetCity={fleetCity}
        fleetFilter={{ kind: "model", slug: car.slug, name: car.name }}
        citySlug={city.slug}
        cityName={city.name}
        trips={tripsPhrase(city.slug)}
      />
    </>
  );
}
