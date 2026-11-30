export const metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Read MM Miles refund and cancellation policy for self drive car rental bookings in Chennai. 90% refund if you cancel more than 24 hours before pickup, 50% if more than 4 hours before.",
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: "https://www.mmmiles.com/refund",
  },
};

export default function RefundLayout({ children }) {
  return <>{children}</>;
}
