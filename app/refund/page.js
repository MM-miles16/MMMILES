import { CalendarCheck, CalendarClock, CalendarX2, Wallet } from "lucide-react";
import PolicyPage from "../components/policy/PolicyPage";

// Refund and Cancellation Policy. The wording is unchanged; PolicyPage lays it out.

const GLANCE = [
  { Icon: CalendarCheck, value: "90% refund", label: "Cancel more than 24 hours before pickup" },
  { Icon: CalendarClock, value: "50% refund", label: "Cancel between 24 and 4 hours before pickup" },
  { Icon: CalendarX2, value: "No refund", label: "Within 4 hours of the pickup time" },
  { Icon: Wallet, value: "2-3 business days", label: "Approved refunds go back to your original payment method" },
];

const SECTIONS = [
  {
    title: "General Policy",
    blocks: [
      {
        list: [
          "All rental payments are billed upfront at the time of booking.",
          "Payments are non-refundable once processed, except as specified below.",
        ],
      },
    ],
  },
  {
    title: "Cancellations by the Customer",
    blocks: [
      {
        list: [
          "More than 24 hours before scheduled pickup: are eligible for a 90% refund of the rental fees.",
          "Cancellations made less than 24 hours but more than 4 hours before pickup will receive a 50% refund of the rental fees.",
          "Cancellations made within 4 hours of the scheduled pickup time are non-refundable, as the vehicle and resources are fully committed for your journey.",
        ],
      },
    ],
  },
  {
    title: "Cancellations by MM Miles",
    blocks: [
      {
        list: [
          {
            text: "If MM Miles is unable to provide the reserved vehicle due to mechanical issues, unavailability, or other reasons, we will:",
            sub: [
              "Provide a vehicle of similar or higher category at no additional cost, OR",
              "Issue a full refund of the rental fee if no suitable replacement is available.",
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Early Returns",
    blocks: [{ list: ["Returning vehicles before the agreed date/time will entitle the renter to a no refund for unused time."] }],
  },
  {
    title: "Modifications",
    blocks: [
      {
        list: [
          "Booking modifications (dates, times, or vehicle type) are subject to availability and may result in adjusted fees.",
          "Refunds will not apply for downgrades or shortened rental periods.",
        ],
      },
    ],
  },
  {
    title: "Exceptions",
    blocks: [
      {
        list: [
          {
            text: "Refunds may not be considered on a case-by-case in the event of:",
            sub: ["Verified duplicate charges", "Extenuating circumstances, at MM Miles’ sole discretion"],
          },
        ],
      },
    ],
  },
  {
    title: "Refund Processing",
    blocks: [{ list: ["Approved refunds will be processed back to the original payment method within 2-3 business days."] }],
  },
];

export default function RefundPolicyPage() {
  return (
    <PolicyPage
      title="Refund and Cancellation"
      accent="Policy"
      lead="Your satisfaction is our priority."
      glance={GLANCE}
      sections={SECTIONS}
    />
  );
}
