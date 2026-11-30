import { Gauge, IdCard, Scale, Wallet } from "lucide-react";
import PolicyPage from "../components/policy/PolicyPage";

// Terms of Use. The wording is unchanged; PolicyPage lays it out.

const GLANCE = [
  { Icon: IdCard, value: "18+ with a licence", label: "A valid driving licence and a government ID" },
  { Icon: Wallet, value: "Zero deposit", label: "Subject to deductions for damage, fuel, fines or late returns" },
  { Icon: Gauge, value: "120 km/h limit", label: "Breaches may attract penalties and blacklisting" },
  { Icon: Scale, value: "Chennai courts", label: "Governed by the laws of Tamil Nadu, India" },
];

const SECTIONS = [
  {
    title: "Eligibility & Documentation",
    blocks: [
      {
        list: [
          "Minimum driver age is 18 years.",
          "Renter must present a valid driving license and government-issued ID proof (Aadhar/Passport/PAN).",
          "Only drivers listed at the time of booking are authorized to drive. Unauthorized driving will void insurance and attract penalties.",
        ],
      },
    ],
  },
  {
    title: "Booking, Payment & Security Deposit",
    blocks: [
      {
        list: [
          "A booking is confirmed only after full payment of rental charges and security deposit.",
          "Security deposit is Zero, subject to deductions for damages, fuel shortage, fines, tolls, or late returns.",
          "Extension of booking is subject to availability and must be approved in advance.",
        ],
      },
    ],
  },
  {
    title: "Vehicle Usage & Prohibited Activities",
    blocks: [
      {
        list: [
          "The vehicle must be used responsibly and returned in the same condition.",
          {
            text: "The vehicle must not be used for:",
            sub: [
              "Racing, speed testing, or off-roading.",
              "Commercial passenger or goods transport.",
              "Driving under the influence of alcohol, drugs, or narcotics.",
              "Illegal activities, carrying hazardous items, or towing.",
              "Exceeding permitted geographical limits without approval.",
            ],
          },
          "Speed Limit: 120 km/h. Breach may attract penalties, fines, and repeated violations may lead to permanent blacklisting.",
        ],
      },
    ],
  },
  {
    title: "Fuel, Kilometers & Maintenance",
    blocks: [
      {
        list: [
          "Vehicles are provided with fuel; renters must return them with the same level.",
          "Each booking includes a fixed kilometer limit. Extra kilometers will be charged at the agreed rate.",
          "Renters must immediately report any mechanical issues, warning lights, or breakdowns.",
        ],
      },
    ],
  },
  {
    title: "Insurance, Damage & Liability",
    blocks: [
      {
        list: [
          "All vehicles are insured with standard motor insurance.",
          {
            text: "In case of an accident:",
            sub: [
              "The renter must immediately inform MM MILES and local authorities.",
              "An FIR may be required where applicable.",
              "Insurance claims are subject to terms of the insurer.",
            ],
          },
          {
            text: "Renter is liable for:",
            sub: [
              "Damages due to negligent or unauthorized use.",
              "Insurance deductibles not covered by policy.",
              "Tyre damage, interior damage, or loss of accessories.",
              "Traffic fines, challans, and penalties incurred during rental.",
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Theft, Loss & Accidents",
    blocks: [
      {
        list: [
          "In case of theft or total loss of vehicle, renter must file an FIR and cooperate with insurance claim.",
          "Until insurance settlement, renter remains liable for the vehicle.",
          "Any delay or non-cooperation may result in forfeiture of the security deposit and additional recovery charges.",
        ],
      },
    ],
  },
  {
    title: "Late Return & Cancellation",
    blocks: [
      {
        list: [
          { text: "Late returns will attract:", sub: ["Hourly charges for delays up to 4 hours.", "Full-day charges if beyond 4 hours."] },
          {
            text: "Cancellation Policy:",
            sub: ["More than 24 hrs before trip: 90% refund.", "Within 24 hrs: 50% refund.", "No-show: No refund."],
          },
          "Any delay or non-cooperation may result in forfeiture of the security deposit and additional recovery charges.",
        ],
      },
    ],
  },
  {
    title: "Cleanliness & Conduct",
    blocks: [
      {
        list: [
          "Smoking, alcohol, or drug consumption inside the vehicle is strictly prohibited.",
          "Extra cleaning charges apply for stains, spills, or foul odor.",
          "Renters are expected to treat the vehicle with care and return it in good condition.",
        ],
      },
    ],
  },
  {
    title: "Privacy, Tracking & Data",
    blocks: [
      {
        list: [
          "Vehicles may be GPS-enabled for safety and misuse prevention.",
          "By renting with MM MILES, you consent to data collection related to driving behavior, trip records, and location tracking.",
        ],
      },
    ],
  },
  {
    title: "Indemnity & Governing Law",
    blocks: [
      {
        list: [
          "The renter agrees to indemnify and hold MM MILES harmless from all claims, damages, losses, or legal costs arising from misuse of the vehicle.",
          "This agreement is governed by the laws of Tamil Nadu, India.",
          "All disputes shall be subject to the exclusive jurisdiction of courts in Chennai.",
        ],
      },
    ],
  },
];

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of"
      accent="Use"
      lead="The rules for booking and driving an MM Miles car, all in one place."
      dateLabel="Last updated:"
      date="September 07, 2025"
      glance={GLANCE}
      intro="These Terms & Conditions (“Agreement”) govern the use of vehicles provided by MM MILES (“Company”) to customers (“Renter/Driver”). By booking or driving a vehicle from MM MILES, you agree to comply with the following:"
      sections={SECTIONS}
      notice="MM MILES reserves the right to cancel, terminate, or refuse bookings in case of invalid documents, unsafe driving, or breach of these Terms & Conditions."
      closing="Drive safe. Drive responsibly. Drive with MM MILES."
    />
  );
}
