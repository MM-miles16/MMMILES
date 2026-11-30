export const metadata = {
  title: "Terms & Conditions",
  description:
    "Read the terms and conditions for self drive car rental at MM Miles Chennai. Booking policy, cancellation, fuel, insurance and usage rules.",
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: "https://www.mmmiles.com/terms",
  },
};

export default function TermsLayout({ children }) {
  return <>{children}</>;
}
