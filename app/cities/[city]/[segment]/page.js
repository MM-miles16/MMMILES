import Link from "next/link";
import { notFound } from "next/navigation";
import { cars, carTypes, getCarsByType } from "@/lib/cars";
import { canonicalCity, getActiveCities, getCityBySlug, getAreaBySlug, cityRobots } from "@/lib/cities";

import LandingPage from "@/app/components/landing/LandingPage";
import { getFleetSummary, getHomeFaqs, tripsPhrase } from "@/lib/landing";
import { TYPE_PLURAL, TYPE_SINGULAR } from "@/lib/carMatch";

// The landing page's design with this area's or car type's words; prices refresh hourly
export const revalidate = 3600;

export async function generateStaticParams() {
  const params = [];
  getActiveCities().forEach((city) => {
    city.areas.forEach((area) => params.push({ city: city.slug, segment: area.slug }));
    carTypes.forEach((type) => params.push({ city: city.slug, segment: type.slug }));
  });
  return params;
}

export async function generateMetadata({ params }) {
  const p = await params;
  const city = getCityBySlug(p.city);
  if (!city) return { title: "Not Found" };

  const typeData = carTypes.find((t) => t.slug === p.segment);
  if (typeData) {
    return {
      title: `${typeData.name} Rental in ${city.name} | Self Drive | No Deposit`,
      description: `Rent ${typeData.name.toLowerCase()} cars in ${city.name}. Zero deposit, unlimited km, home delivery. From ₹${city.priceFrom}/day.`,
      alternates: { canonical: `https://www.mmmiles.com/cities/${city.slug}/${p.segment}` },
      ...cityRobots(city),
    };
  }

  const area = getAreaBySlug(p.city, p.segment);
  if (area) {
    return {
      title: `Car Rental in ${area.name}, ${city.name} | Self Drive | No Deposit`,
      description: `Self drive car rental in ${area.name}, ${city.name}. Home delivery to ${area.name}. Zero deposit, unlimited km. Book in 2 minutes!`,
      keywords: [`car rental ${area.name} ${city.name}`, `self drive car ${area.name}`, `car rental near ${area.name}`].join(", "),
      alternates: { canonical: `https://www.mmmiles.com/cities/${city.slug}/${area.slug}` },
      ...cityRobots(city),
      openGraph: {
        title: `Car Rental in ${area.name}, ${city.name} | MM Miles`,
        description: `Self drive car rental in ${area.name}, ${city.name}. Zero deposit, home delivery.`,
        url: `https://www.mmmiles.com/cities/${city.slug}/${area.slug}`,
      },
    };
  }

  return { title: "Not Found" };
}

export default async function SegmentPage({ params }) {
  const p = await params;
  const city = getCityBySlug(p.city);
  if (!city) notFound();

  const typeData = carTypes.find((t) => t.slug === p.segment);
  const area = getAreaBySlug(p.city, p.segment);
  if (!typeData && !area) notFound();

  const popularCars = cars.filter((c) => c.popular);
  const typeCars = typeData ? getCarsByType(p.segment) : [];
  const otherTypes = carTypes.filter((t) => t.slug !== p.segment);
  const nearbyAreas = city.areas.filter((a) => a.slug !== p.segment).slice(0, 10);

  // Live fleet ("from" prices) and the FAQs shown on the page (also the FAQ schema)
  const fleetCity = canonicalCity(city.name);
  const summary = await getFleetSummary(fleetCity);
  const faqs = getHomeFaqs(summary, {
    city: city.name,
    citySlug: city.slug,
    ...(area ? { area } : { type: { slug: typeData.slug } }),
  });

  // The hero, in this page's words
  const hero = area
    ? {
        kicker: `Doorstep delivery in ${area.name}`,
        title: `Self-drive car rental in ${area.name},`,
        lead: `Zero deposit, insurance included, and rentals from 6 hours to a month. Choose a car, pick your times and we'll bring it to your door in ${area.name}.`,
      }
    : {
        kicker: `Doorstep delivery across ${city.name}`,
        title: `Self-drive ${TYPE_PLURAL[typeData.slug] || "cars"} in ${city.name},`,
        lead: `Zero deposit, insurance included, and rentals from 6 hours to a month. Choose ${TYPE_SINGULAR[typeData.slug] || "a car"}, pick your times and we'll bring it to you.`,
      };

  const schemas = [
    {
      "@context": "https://schema.org", "@type": "LocalBusiness",
      name: "MM Miles",
      description: area
        ? `Self drive car rental in ${area.name}, ${city.name}.`
        : `${typeData?.name} rental in ${city.name}.`,
      url: `https://www.mmmiles.com/cities/${city.slug}/${p.segment}`,
      telephone: city.phone,
      address: { "@type": "PostalAddress", addressLocality: city.name, addressRegion: city.state, addressCountry: "IN" },
      geo: { "@type": "GeoCoordinates", latitude: city.coordinates.lat, longitude: city.coordinates.lng },
      openingHours: "Mo-Su 00:00-23:59", priceRange: "₹₹",
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://www.mmmiles.com" },
        { "@type": "ListItem", position: 2, name: `Car Rental ${city.name}`, item: `https://www.mmmiles.com/cities/${city.slug}` },
        { "@type": "ListItem", position: 3, name: area ? area.name : typeData?.name, item: `https://www.mmmiles.com/cities/${city.slug}/${p.segment}` },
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
        {area ? (
          <>
            <h2>Self Drive Car Rental in {area.name}, {city.name}</h2>
            <p>Rent self drive cars in {area.name}, {city.name} starting from ₹{city.priceFrom}/day. Home delivery to {area.name}. Zero deposit, unlimited km. Serving {area.landmarks?.join(", ")}.</p>

            <h2>Car Types Available in {area.name}</h2>
            <ul>
              {carTypes.map((t) => (
                <li key={t.slug}><Link href={`/cities/${city.slug}/${t.slug}`}>{t.name} Rental in {area.name}</Link></li>
              ))}
            </ul>

            <h2>Popular Cars in {area.name}, {city.name}</h2>
            <ul>
              {popularCars.map((car) => (
                <li key={car.slug}><Link href={`/rent/${car.slug}/${city.slug}`}>{car.name} Self Drive in {city.name} — ₹{car.pricePerDay}/day</Link></li>
              ))}
            </ul>

            <h2>Why Choose MM Miles in {area.name}?</h2>
            <ul>
              <li>Doorstep delivery to {area.name} — no hub visit needed</li>
              <li>Zero security deposit — no money blocked</li>
              <li>Unlimited km — drive to {city.popularDestinations[0]?.name} and back</li>
              <li>Fully insured fleet — drive worry-free</li>
              <li>24/7 roadside assistance across {city.name}</li>
            </ul>

            <h2>Popular Road Trips from {area.name}, {city.name}</h2>
            <ul>
              {city.popularDestinations.map(({ name, distance, time }) => (
                <li key={name}>{area.name} to {name} — {distance} ({time})</li>
              ))}
            </ul>

            <h2>Car Rental in Nearby Areas of {city.name}</h2>
            <ul>
              {nearbyAreas.map((a) => (
                <li key={a.slug}><Link href={`/cities/${city.slug}/${a.slug}`}>Car Rental {a.name}, {city.name}</Link></li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h2>{typeData.name} Rental in {city.name} | Self Drive</h2>
            <p>Rent {typeData.name.toLowerCase()} cars in {city.name} starting from ₹{city.priceFrom}/day. Zero deposit, unlimited km, home delivery across {city.name}.</p>

            <h2>All {typeData.name} Cars in {city.name}</h2>
            <ul>
              {typeCars.map((car) => (
                <li key={car.slug}><Link href={`/rent/${car.slug}/${city.slug}`}>{car.name} in {city.name} — ₹{car.pricePerDay}/day · {car.seats} Seats</Link></li>
              ))}
            </ul>

            <h2>Other Car Types in {city.name}</h2>
            <ul>
              {otherTypes.map(({ slug, name }) => (
                <li key={slug}><Link href={`/cities/${city.slug}/${slug}`}>{name} Rental in {city.name}</Link></li>
              ))}
            </ul>

            <h2>{typeData.name} Rental by Area in {city.name}</h2>
            <ul>
              {city.areas.map((a) => (
                <li key={a.slug}><Link href={`/cities/${city.slug}/${a.slug}`}>{typeData.name} Rental {a.name}</Link></li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* What people see: the landing page, in this area's or car type's words */}
      <LandingPage
        faqs={faqs}
        hero={hero}
        fleetCity={fleetCity}
        fleetFilter={typeData ? { kind: "type", slug: typeData.slug } : null}
        area={area ? area.name : null}
        citySlug={city.slug}
        cityName={city.name}
        trips={tripsPhrase(city.slug)}
      />
    </>
  );
}
