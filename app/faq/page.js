import PolicyPage from "../components/policy/PolicyPage";
import FaqExplorer from "./FaqExplorer";

// FAQs in the landing design: the shared Support heading, then a searchable, filterable accordion,
// the help band and links to the other Support pages. The same list feeds the FAQPage schema.

const CATEGORIES = ["Booking & documents", "Pricing & payments", "On the trip"];

const FAQS = [
  {
    cat: "Booking & documents",
    q: "What document do I need to rent a car?",
    a: "You need a valid Driving License and a government-issued ID proof (Aadhar / Passport / PAN).",
  },
  { cat: "Booking & documents", q: "What is the minimum age to rent a car?", a: "The minimum age is 18 years." },
  {
    cat: "Booking & documents",
    q: "How do I book a car with MM MILES?",
    a: "Book online at www.mmmiles.com: choose your city and dates, pick a car and pay securely.",
    link: { href: "/#search", label: "Find a car" },
  },
  {
    cat: "Booking & documents",
    q: "Can someone else drive the car I rented?",
    a: "No. Only the registered renter (and any approved co-driver added at booking) can drive. Unauthorized drivers will void insurance and attract penalties.",
  },
  { cat: "Pricing & payments", q: "Do I need to pay a security deposit?", a: "No. There is no security deposit." },
  {
    cat: "Pricing & payments",
    q: "How does fuel policy work?",
    a: "Vehicles are provided with fuel, and you must return them with the same fuel level. Any shortage will be charged.",
  },
  {
    cat: "Pricing & payments",
    q: "Is there a kilometer limit?",
    a: "Almost all of our cars come with unlimited kilometres. Only our premium cars have a kilometre limit, because their maintenance costs are much higher.",
  },
  {
    cat: "Pricing & payments",
    q: "Can I cancel my booking?",
    a: ["Yes.", "90% refund: cancel more than 24 hours before pickup.", "50% refund: cancel more than 4 hours before pickup."],
    link: { href: "/refund", label: "Read the refund policy" },
  },
  {
    cat: "On the trip",
    q: "What happens if I return the car late?",
    a: ["Delay up to 4 hours: an hourly late fee applies.", "Delay beyond 4 hours: a full-day rental charge applies."],
  },
  {
    cat: "On the trip",
    q: "What if the car breaks down during my trip?",
    a: "Call our 24x7 support team immediately. We will arrange roadside assistance or a replacement vehicle (subject to availability).",
  },
  {
    cat: "On the trip",
    q: "Is insurance included?",
    a: "Yes. All vehicles have standard motor insurance. However, damages due to negligence, speeding, or policy violations are the renter’s responsibility.",
    link: { href: "/insurance", label: "Read the insurance policy" },
  },
  {
    cat: "On the trip",
    q: "Can I take the car outside the city or state?",
    a: "Yes, but only with prior approval from MM MILES. Interstate taxes, tolls, and permits are your responsibility.",
  },
  {
    cat: "On the trip",
    q: "Are smoking or alcohol allowed in the car?",
    a: "No, both are strictly prohibited. Cleaning charges or penalties will apply for violations.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: Array.isArray(f.a) ? f.a.join(" ") : f.a },
  })),
};

export default function FAQPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <PolicyPage
        title="Frequently asked"
        accent="questions"
        lead="Know before you go: documents, deposits, fuel, cancellations and help on the road."
      >
        <FaqExplorer faqs={FAQS} categories={CATEGORIES} />
      </PolicyPage>
    </>
  );
}
