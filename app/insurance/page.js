import { Clock3, FileText, IndianRupee, ShieldCheck } from "lucide-react";
import PolicyPage from "../components/policy/PolicyPage";

// Insurance & Protection Policy. The policy wording is unchanged; PolicyPage lays it out.

const GLANCE = [
  { Icon: ShieldCheck, value: "Comprehensive cover", label: "Commercial comprehensive and third-party insurance on every car" },
  { Icon: IndianRupee, value: "₹4,500 per incident", label: "Standard liability for minor external damage" },
  { Icon: Clock3, value: "Report within 2 hours", label: "Tell us, share photos and file an FIR where required" },
  { Icon: FileText, value: "FIR for theft", label: "Theft and third-party claims go through the host's insurance" },
];

const SECTIONS = [
  {
    title: "Platform Role Clarification",
    blocks: [
      {
        list: [
          "MM Miles is a technology platform that connects vehicle owners (“Hosts”) with renters (“Users”).",
          "MM Miles does not own the vehicles listed on the platform and is not the primary insurer of such vehicles.",
          "All vehicles listed are owned by independent Hosts.",
        ],
      },
    ],
  },
  {
    title: "Base Vehicle Insurance",
    blocks: [
      "Each vehicle listed on MM Miles is required to maintain valid:",
      {
        list: [
          "Commercial Comprehensive Motor Insurance",
          "Third-party liability coverage as per Indian law",
          "Self-drive rental usage endorsement (where applicable)",
        ],
      },
      "Insurance is maintained by the Host (vehicle owner).",
    ],
  },
  {
    title: "Mandatory Renter Protection Plan",
    blocks: [
      {
        list: [
          "All renters must select a Damage Protection Plan at the time of booking. Bookings will not be confirmed without selecting a protection plan.",
          "The selected plan limits the renter’s financial liability in case of accidental damage.",
        ],
      },
    ],
  },
  {
    title: "Standard Damage Liability (Mandatory for All Bookings)",
    blocks: [
      {
        list: [
          "If any accidental external damage occurs during the trip, Renter must pay ₹4,500 per incident to the Host.",
          "Subject to vehicle inspection and verification.",
          "Covers minor dents, scratches, and external body damage.",
          {
            text: "Not applicable in cases of:",
            sub: ["Negligence", "Drunk driving / intoxication", "Violation of rental terms", "Rash or illegal driving"],
          },
        ],
      },
    ],
  },
  {
    title: "What Is Covered",
    blocks: [
      {
        checks: [
          "Accidental collision damage",
          "External body panel damage",
          "Natural calamities (flood, fire, cyclone)",
          "Theft (with FIR submission) processed under host’s insurance",
          "Third-party claims (with FIR submission) processed under host’s insurance",
        ],
      },
    ],
  },
  {
    title: "Exclusions - Full Renter Liability Applies",
    blocks: [
      "Protection becomes void if:",
      {
        crosses: [
          "Driving under influence of alcohol or drugs",
          "Driving without valid license",
          "Unauthorized driver operating vehicle",
          "Off-road or prohibited terrain usage",
          "Engine damage due to waterlogging negligence",
          "Interior damage (burns, stains, misuse)",
          "Tyre/clutch/suspension damage due to rash driving",
          "Failure to report accident within 2 hours",
        ],
      },
      "In such cases, renter is liable for full repair/replacement cost.",
    ],
  },
  {
    title: "Accident & Claim Procedure",
    blocks: [
      "In case of accident or damage, renter must:",
      {
        steps: [
          "Inform MM Miles within 2 hours",
          "Share photos and videos immediately",
          "File FIR where required",
          "Cooperate with Host, MM Miles, and insurer",
        ],
      },
      "Failure to follow procedure may result in loss of protection benefits.",
    ],
  },
  {
    title: "Payment Terms",
    blocks: [
      {
        list: [
          "Damage assessment will be conducted via authorized service centers.",
          "Renter must pay applicable liability amount immediately on the end of the trip.",
          "Non-payment may result in legal recovery action.",
        ],
      },
    ],
  },
  {
    title: "Third-Party Liability Disclaimer",
    blocks: [
      {
        list: [
          "Third-party claims are processed under the Host’s motor insurance policy.",
          "MM Miles acts only as a platform facilitator and shall not be directly liable for third-party claims unless proven negligent under applicable law.",
        ],
      },
    ],
  },
  {
    title: "Jurisdiction",
    blocks: [{ list: ["All disputes shall be subject to courts located in Chennai, Tamil Nadu"] }],
  },
];

export default function InsurancePage() {
  return (
    <PolicyPage
      title="Insurance & Protection"
      accent="Policy"
      lead="How every trip is protected, what is covered and what to do if something happens."
      dateLabel="Effective date:"
      date="01-10-2025"
      glance={GLANCE}
      sections={SECTIONS}
    />
  );
}
