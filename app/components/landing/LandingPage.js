import { CityProvider } from "../../context/CityContext";
import FleetSection from "../FleetSection";
import LandingHero from "./LandingHero";
import HowItWorks from "./HowItWorks";
import WhyMMMiles from "./WhyMMMiles";
import Offers from "./Offers";
import RoadTrips from "./RoadTrips";
import Testimonials from "./Testimonials";
import Faq from "./Faq";
import ClosingCta from "./ClosingCta";
import LatestBlogs from "./LatestBlogs";
import ui from "./ui.module.css";
import { latestCards } from "@/lib/blogCards";

// The landing page's sections, in order. The homepage renders it as is; the city, area, car-type
// and car-model pages (/cities/…, /rent/…) render the same page with their own words:
//   hero        { kicker, title, accent, lead } for the H1 block
//   fleetCity   the city the search bar and fleet start in ("Chennai", "Bengaluru")
//   fleetFilter { kind: "type", slug } or { kind: "model", slug, name } — the fleet lists those cars
//   area        an area page's name ("Anna Nagar") for the fleet and delivery lines
//   citySlug / cityName  for the road trips and the delivery line
//   trips       two drives for the "Unlimited km" card ("Mysore or Coorg")
export default function LandingPage({
  faqs,
  hero = {},
  fleetCity = null,
  fleetFilter = null,
  area = null,
  citySlug = "chennai",
  cityName = "Chennai",
  trips,
}) {
  return (
    <main className={ui.homeType} data-mm>
      {/* Hero search and fleet share the selected city and dates */}
      <CityProvider initialCity={fleetCity}>
        <LandingHero {...hero} />
        <FleetSection filter={fleetFilter} area={area} cityLabel={fleetCity ? cityName : null} />
      </CityProvider>
      <HowItWorks />
      <WhyMMMiles place={area || cityName} {...(trips ? { trips } : {})} />
      <Offers />
      <RoadTrips citySlug={citySlug} cityName={cityName} />
      <Testimonials />
      <Faq faqs={faqs} />
      <ClosingCta />
      <LatestBlogs posts={latestCards(8)} />
    </main>
  );
}
