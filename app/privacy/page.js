import { Cookie, CreditCard, Lock, Trash2 } from "lucide-react";
import PolicyPage from "../components/policy/PolicyPage";

// Privacy Policy. The wording is unchanged; PolicyPage lays it out.

const GLANCE = [
  { Icon: CreditCard, value: "Payments not stored", label: "Payment details are only processed securely" },
  { Icon: Lock, value: "Encrypted and restricted", label: "Secure servers and restricted access to your data" },
  { Icon: Trash2, value: "Delete on request", label: "Ask support to access, update or delete your data" },
  { Icon: Cookie, value: "Cookies are optional", label: "You can disable them in your browser any time" },
];

const SECTIONS = [
  {
    title: "Information We Collect",
    blocks: [
      {
        list: [
          "Personal details (Name, Email, Phone, Driving License)",
          "Payment details (only processed securely, not stored)",
          "Usage data (bookings, website/app interactions)",
        ],
      },
    ],
  },
  {
    title: "How We Use Your Information",
    blocks: [
      {
        list: [
          "To confirm and manage bookings",
          "For customer support",
          "To improve our services & ensure safety",
          "For legal compliance when required",
        ],
      },
    ],
  },
  {
    title: "Data Protection & Security",
    blocks: [
      { list: ["We take appropriate measures to safeguard your information with encryption, secure servers, and restricted access."] },
    ],
  },
  {
    title: "Your Rights",
    blocks: [{ list: ["You may access, update, or request deletion of your personal data by contacting our support team."] }],
  },
  {
    title: "Data Retention",
    blocks: [
      {
        list: [
          "Rental records and ID proofs are retained as long as legally required.",
          "GPS trip history is stored for a limited time for safety and audit purposes.",
          "Customers may request deletion of personal data (except where legally required to retain).",
        ],
      },
    ],
  },
  {
    title: "Your Rights",
    blocks: [
      "You have the right to:",
      {
        list: [
          "Access and review the data we hold about you",
          "Request corrections to inaccurate data",
          "Opt out of promotional communications",
          "Request deletion of personal data (subject to legal obligations)",
        ],
      },
    ],
  },
  {
    title: "Cookies & Online Tracking (if website/app is used)",
    blocks: [
      {
        list: [
          "Our website may use cookies to improve user experience.",
          "Cookies help us remember preferences and analyze traffic.",
          "You can disable cookies in your browser, though some features may not work properly.",
        ],
      },
    ],
  },
  {
    title: "Policy Updates",
    blocks: [
      "MM MILES may update this Privacy Policy from time to time. Updated policies will be posted on our website/WhatsApp, and continued use of services will mean acceptance of the updated terms.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy"
      accent="Policy"
      lead="What we collect, why we collect it and how we keep it safe."
      dateLabel="Last updated:"
      date="September 07, 2025"
      glance={GLANCE}
      intro="At MM MILES, your privacy is important to us. This Privacy Policy explains how we collect, use, store, and protect your information when you use our services. By booking with MM MILES, you consent to the practices described below."
      sections={SECTIONS}
      notice="MM MILES is committed to protecting your privacy while ensuring safe and reliable car rental services."
    />
  );
}
