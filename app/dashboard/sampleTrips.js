// DEVELOPMENT ONLY: /dashboard?tab=orders&sample=1 shows these example trips instead of your real
// bookings, so the trip cards (with the pickup / return codes) can be seen without booking a car.
// The dashboard only loads this under `next dev` (process.env.NODE_ENV === "development"); it is
// left out of production builds. Nothing here is saved anywhere.
export function sampleTrips() {
  const h = 36e5;
  const now = Date.now();
  const at = (ms) => new Date(Math.round(ms / (15 * 60e3)) * 15 * 60e3).toISOString(); // on the quarter hour
  const car = (title, img, seats, modelYear, plate) => ({ title, img, seats, modelYear, registrationNumber: plate, vehicleId: null, hostPhone: "" });

  return [
    {
      // booked: the pickup code is shown
      ...car("Maruti Suzuki Swift", "/landing/cars/swift.webp", 5, 2024, "TN 09 AB 1234"),
      id: "sample-booked",
      status: "upcoming",
      stage: "booked",
      pickupCode: "4821",
      returnCode: null,
      startTime: at(now + 26 * h),
      endTime: at(now + 50 * h),
      hours: 24,
      price: "₹2912",
      amount: 2912,
      bookingCode: "#SAMPLE-1",
      handover: "pickup",
      hostName: "Ravi Kumar",
      hostAddress: "Anna Nagar, Chennai",
      carAddress: "Anna Nagar, Chennai",
      paymentId: "pay_sample1",
    },
    {
      // on the trip: the host entered the pickup code, the return code is shown
      ...car("Hyundai Venue", "/landing/cars/venue.webp", 5, 2023, "TN 10 CD 5678"),
      id: "sample-ontrip",
      status: "upcoming",
      stage: "onTrip",
      pickupCode: null,
      returnCode: "0937",
      startTime: at(now - 5 * h),
      endTime: at(now + 19 * h),
      startedAt: at(now - 5 * h),
      hours: 24,
      price: "₹3480",
      amount: 3480,
      bookingCode: "#SAMPLE-2",
      handover: "delivery",
      hostName: "Priya S",
      hostAddress: "Velachery, Chennai",
      carAddress: "Velachery, Chennai",
      paymentId: "pay_sample2",
    },
    {
      // done: the return code was entered
      ...car("Kia Sonet", "/landing/cars/sonet.webp", 5, 2024, "TN 07 EF 9012"),
      id: "sample-done",
      status: "completed",
      stage: "done",
      pickupCode: null,
      returnCode: null,
      startTime: at(now - 10 * 24 * h),
      endTime: at(now - 9 * 24 * h),
      hours: 24,
      price: "₹2650",
      amount: 2650,
      bookingCode: "#SAMPLE-3",
      handover: "pickup",
      hostName: "Arun M",
      hostAddress: "T Nagar, Chennai",
      carAddress: "T Nagar, Chennai",
      paymentId: "pay_sample3",
    },
  ];
}
