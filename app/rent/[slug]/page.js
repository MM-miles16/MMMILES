import Link from "next/link";
import { notFound } from "next/navigation";
import { cars, getCarBySlug } from "@/lib/cars";
import { getActiveCities } from "@/lib/cities";

import LandingPage from "@/app/components/landing/LandingPage";
import { getFleetSummary, getHomeFaqs, tripsPhrase } from "@/lib/landing";

// The landing page's design with this car's words (Chennai); prices refresh hourly
export const revalidate = 3600;

export async function generateStaticParams() {
  return cars.map((car) => ({ slug: car.slug }));
}

export async function generateMetadata({ params }) {
  const p = await params;
  const car = getCarBySlug(p.slug);
  if (!car) return { title: "Not Found" };
  return {
    title: `${car.name} Self Drive Rental in Chennai | No Deposit`,
    description: `Rent ${car.name} for self drive from ₹${car.pricePerDay}/day. Zero deposit, unlimited km, fully insured, home delivery. Book in 2 minutes!`,
    keywords: [`${car.name} rental Chennai`, `${car.name} self drive Chennai`, `rent ${car.name} Chennai`].join(", "),
    alternates: { canonical: `https://www.mmmiles.com/rent/${car.slug}` },
    openGraph: {
      title: `${car.name} Self Drive Rental | MM Miles`,
      description: `Rent ${car.name}. Zero deposit, unlimited km. Book now!`,
      url: `https://www.mmmiles.com/rent/${car.slug}`,
    },
  };
}

export default async function RentPage({ params }) {
  const p = await params;
  const car = getCarBySlug(p.slug);
  if (!car) notFound();

  const cities = getActiveCities();
  const relatedCars = cars.filter((c) => c.type === car.type && c.slug !== car.slug).slice(0, 6);

  // Live Chennai fleet ("from" prices) and the FAQs shown on the page (also the FAQ schema)
  const summary = await getFleetSummary("Chennai");
  const faqs = getHomeFaqs(summary, { model: { slug: car.slug, name: car.name } });

  const schemas = [
    {
      "@context": "https://schema.org", "@type": "Product",
      name: `${car.name} Self Drive Rental`,
      description: car.description,
      brand: { "@type": "Brand", name: "MM Miles" },
      offers: { "@type": "AggregateOffer", lowPrice: car.pricePerHour, highPrice: car.pricePerDay, priceCurrency: "INR", availability: "https://schema.org/InStock" },
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ];

  return (
    <>
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      {/* ── SEO CONTENT — hidden from users via .seo-hidden ──────────────────── */}
      <section className="seo-hidden">
        <h2>{car.name} Self Drive Rental in Chennai | No Deposit | MM Miles</h2>
        <p>Rent {car.name} starting from ₹{car.pricePerHour}/hour or ₹{car.pricePerDay}/day. Zero deposit, unlimited km, fully insured, home delivery. {car.description}</p>

        <h2>About {car.name}</h2>
        <ul>
          <li>Transmission: {car.transmission}</li>
          <li>Seats: {car.seats}</li>
          <li>Fuel: {car.fuel}</li>
          <li>Features: {car.features.join(", ")}</li>
          <li>Price: ₹{car.pricePerHour}/hour · ₹{car.pricePerDay}/day · ₹{car.pricePerMonth}/month</li>
        </ul>

        <h2>Rent {car.name} in Other Cities</h2>
        <ul>
          {cities.map((city) => (
            <li key={city.slug}><Link href={`/rent/${car.slug}/${city.slug}`}>{car.name} Rental in {city.name}</Link></li>
          ))}
        </ul>

        <h2>Similar {car.type} Cars</h2>
        <ul>
          {relatedCars.map((c) => (
            <li key={c.slug}><Link href={`/rent/${c.slug}`}>{c.name} Rental — ₹{c.pricePerDay}/day</Link></li>
          ))}
        </ul>

        <h2>Why Rent {car.name} from MM Miles?</h2>
        <ul>
          <li>Zero security deposit — no money blocked</li>
          <li>Unlimited km — drive anywhere</li>
          <li>Home delivery across Chennai, Coimbatore and Bangalore</li>
          <li>Fully insured {car.name}</li>
          <li>24/7 roadside assistance</li>
        </ul>
      </section>

      {/* What people see: the landing page, in this car's words */}
      <LandingPage
        faqs={faqs}
        hero={{
          kicker: "Doorstep delivery across Chennai",
          title: `Self-drive ${car.name} in Chennai,`,
          lead: `${car.description} Zero deposit, insurance included, and rentals from 6 hours to a month.`,
        }}
        fleetCity="Chennai"
        fleetFilter={{ kind: "model", slug: car.slug, name: car.name }}
      />
    </>
  );
}
