// DEVELOPMENT ONLY: /dashboard?tab=hosting&sample=1 shows this example host (3 cars, bookings in
// every state, pauses, approval requests, complaints, payouts, documents, referrals, updates, cars
// waiting for the team and a UPI ID)
// so the Host panel can be seen without being a host. The dashboard only loads it under
// `next dev`; it's left out of production builds. In the preview, codes are checked in the browser
// (1234 works), forms answer instantly and nothing is saved anywhere.
export function sampleHost() {
  const h = 36e5;
  const IST = 330 * 60000;
  const now = Date.now() + IST; // booking times are face value (the Indian clock time)
  const at = (ms) => new Date(Math.round(ms / (15 * 60e3)) * 15 * 60e3).toISOString();
  const day = (offsetDays, hour) => {
    const d = new Date(now + offsetDays * 864e5);
    d.setUTCHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const real = (iso) => new Date(new Date(iso).getTime() - IST).toISOString(); // a real timestamp

  const cars = [
    { id: "s-swift", name: "Maruti Suzuki Swift", plate: "TN 09 AB 1234", year: 2024, city: "Chennai", area: "Anna Nagar", live: true, dailyRate: 2200, kmLimit: null, seats: 5, fuel: "Petrol", transmission: "Manual", image: "/landing/cars/swift.webp", homeDelivery: true, deliveryReady: true },
    { id: "s-venue", name: "Hyundai Venue", plate: "TN 10 CD 5678", year: 2023, city: "Chennai", area: "Velachery", live: true, dailyRate: 2900, kmLimit: 300, seats: 5, fuel: "Petrol", transmission: "Automatic", image: "/landing/cars/venue.webp", homeDelivery: false, deliveryReady: true },
    { id: "s-rumion", name: "Toyota Rumion", plate: "TN 07 EF 9012", year: 2024, city: "Chennai", area: "Porur", live: false, dailyRate: 3400, kmLimit: null, seats: 7, fuel: "CNG", transmission: "Manual", image: "/landing/cars/rumion.webp", homeDelivery: true, deliveryReady: true },
  ];
  const car = (c) => ({ carId: c.id, car: c.name, image: c.image, plate: c.plate });
  const money = (rental) => ({ rental, share: Math.round(rental * 0.8), total: Math.round(rental * 1.18 + 450), penalty: Math.round((rental * 1.18 + 450) * 0.2) });
  const contactFrom = (start) => new Date(new Date(start).getTime() - 2 * h).toISOString();

  const soon = at(now + 1.5 * h); // within 2 hours: phone shows
  const later = day(4, 9);
  const bookings = [
    {
      ...car(cars[1]),
      id: "s-1",
      code: "#SAMPLE-101",
      renter: { name: "Karthik Raman", phone: "9876543210" },
      contactFrom: null,
      start: at(now - 5 * h),
      end: at(now + 19 * h),
      hours: 24,
      status: "onTrip",
      handover: "delivery",
      deliverTo: "12, 4th Avenue, Ashok Nagar, Chennai",
      docCheck: "digilocker",
      ...money(2760),
      startedAt: at(now - 5 * h),
      next: "return",
    },
    {
      ...car(cars[0]),
      id: "s-2",
      code: "#SAMPLE-102",
      renter: { name: "Divya Menon", phone: "9123456780" },
      contactFrom: contactFrom(soon),
      start: soon,
      end: at(now + 25.5 * h),
      hours: 24,
      status: "upcoming",
      handover: "pickup",
      deliverTo: null,
      docCheck: "host",
      ...money(2090),
      next: "pickup",
    },
    {
      ...car(cars[0]),
      id: "s-3",
      code: "#SAMPLE-103",
      renter: { name: "Arjun S", phone: null }, // more than 2 hours away: no phone yet
      contactFrom: contactFrom(later),
      start: later,
      end: day(6, 9),
      hours: 48,
      status: "upcoming",
      handover: "delivery",
      deliverTo: null,
      docCheck: "host",
      ...money(3970),
      next: null,
    },
    ...[
      [cars[0], -3, 26, 2090, "Meena Iyer"],
      [cars[1], -9, 48, 5240, "Rahul Verma"],
      [cars[0], -21, 24, 2090, "Sneha P"],
      [cars[1], -38, 72, 7450, "Vikram N"],
      [cars[0], -52, 24, 2090, "Priya Das"],
      [cars[1], -67, 48, 5240, "Anand K"],
      [cars[0], -95, 96, 7900, "Lakshmi R"],
      [cars[1], -128, 24, 2760, "Nikhil J"],
    ].map(([c, d, hours, rental, name], i) => ({
      ...car(c),
      id: `s-past-${i}`,
      code: `#SAMPLE-${90 - i}`,
      renter: { name, phone: null }, // after the trip: name only
      contactFrom: null,
      start: day(d, 10),
      end: new Date(new Date(day(d, 10)).getTime() + hours * h).toISOString(),
      hours,
      status: "completed",
      handover: i % 3 ? "pickup" : "delivery",
      deliverTo: null,
      docCheck: "host",
      ...money(rental),
      next: null,
    })),
    {
      ...car(cars[0]),
      id: "s-cancel",
      code: "#SAMPLE-80",
      renter: { name: "Ganesh M", phone: null },
      contactFrom: null,
      start: day(-14, 9),
      end: day(-13, 9),
      hours: 24,
      status: "cancelled",
      cancelledBy: "customer",
      handover: "pickup",
      deliverTo: null,
      docCheck: null,
      ...money(2090),
      share: 0,
      next: null,
    },
    {
      ...car(cars[1]),
      id: "s-cancel-2",
      code: "#SAMPLE-79",
      renter: { name: "Suresh B", phone: null },
      contactFrom: null,
      start: day(-30, 9),
      end: day(-29, 9),
      hours: 24,
      status: "cancelled",
      cancelledBy: "host",
      handover: "pickup",
      deliverTo: null,
      docCheck: null,
      ...money(2760),
      share: 0,
      deducted: money(2760).penalty, // the host cancelled: 20% comes off the payout
      next: null,
    },
  ];

  const blocks = [
    { id: "s-b1", carId: "s-swift", start: day(9, 8), end: day(10, 20), kind: "personal", own: true },
    { id: "s-b2", carId: "s-venue", start: day(12, 9), end: day(12, 18), kind: "maintenance", own: false }, // entered by the team
  ];

  const requests = [
    {
      id: "s-r1",
      kind: "no_delivery",
      bookingId: "s-3",
      carId: "s-swift",
      status: "pending",
      details: { reason: "No one free to deliver", note: "I'm travelling that morning.", bookingCode: "#SAMPLE-103", start: later, end: day(6, 9) },
      penalty: 0,
      teamNote: null,
      createdAt: real(at(now - 3 * h)),
      decidedAt: null,
    },
    {
      id: "s-r2",
      kind: "change_address",
      bookingId: null,
      carId: "s-venue",
      status: "approved",
      details: { address: "Plot 8, 2nd Main Road, Velachery, Chennai 600042", note: "" },
      penalty: 0,
      teamNote: "Checked and updated. Customers now see the new address.",
      createdAt: real(day(-20, 11)),
      decidedAt: real(day(-19, 15)),
    },
    {
      id: "s-r3",
      kind: "cancel_booking",
      bookingId: "s-cancel-2",
      carId: "s-venue",
      status: "approved",
      details: { reason: "I need the car myself", note: "", bookingCode: "#SAMPLE-79", start: day(-30, 9), end: day(-29, 9), total: money(2760).total, penalty: money(2760).penalty },
      penalty: money(2760).penalty,
      teamNote: "Cancelled as you asked, and the customer was moved to another car. Next time, pause the car before it gets booked.",
      createdAt: real(day(-32, 18)),
      decidedAt: real(day(-31, 10)),
    },
  ];

  // Payouts: two transfers already made; the latest completed trips are ready
  const done = bookings.filter((b) => b.status === "completed").sort((a, b) => b.start.localeCompare(a.start));
  const paid1 = done.slice(4);
  const paid2 = done.slice(2, 4);
  const ready = done.slice(0, 2);
  const transfer = (list, d, ref) => ({ id: ref, amount: list.reduce((s, b) => s + b.share, 0), reference: ref, paidAt: real(day(d, 12)), count: list.length, note: null });
  const t1 = transfer(paid1, -45, "UTR0091827364");
  const t2 = transfer(paid2, -8, "UTR0093344551");
  const item = (b, status, t) => ({ kind: "booking", id: `b-${b.id}`, bookingId: b.id, code: b.code, car: b.car, date: b.status === "completed" ? b.end : b.start, rental: b.rental, amount: b.status === "cancelled" ? 0 : b.share, status, cancelledBy: b.cancelledBy || null, transfer: t ? { reference: t.reference, paidAt: t.paidAt } : null });
  const penalty = money(2760).penalty;
  const items = [
    ...bookings.filter((b) => b.status === "upcoming" || b.status === "onTrip").map((b) => item(b, "upcoming")),
    ...ready.map((b) => item(b, "ready")),
    ...paid2.map((b) => item(b, "transferred", t2)),
    ...paid1.map((b) => item(b, "transferred", t1)),
    ...bookings.filter((b) => b.status === "cancelled").map((b) => item(b, "cancelled")),
    { kind: "penalty", id: "p-s-cancel-2", bookingId: "s-cancel-2", code: "#SAMPLE-79", car: "Hyundai Venue", date: real(day(-31, 10)), amount: -penalty, status: "deducted", transfer: { reference: t2.reference, paidAt: t2.paidAt } },
    { kind: "bonus", id: "r-1", name: "Mohan K.", date: real(day(-2, 16)), amount: 500, status: "ready", transfer: null },
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const readySum = ready.reduce((s, b) => s + b.share, 0) + 500;

  const extra = {
    // Pauses that are over (the Past tab)
    "/api/dashboard/host/blocks": {
      blocks: [
        { id: "s-p1", carId: "s-venue", start: day(-6, 10), end: day(-5, 18), kind: "maintenance", own: true },
        { id: "s-p2", carId: "s-swift", start: day(-14, 8), end: day(-12, 20), kind: "personal", own: true },
        { id: "s-p3", carId: "s-rumion", start: day(-21, 9), end: day(-21, 17), kind: "personal", own: true },
        { id: "s-p4", carId: "s-swift", start: day(-40, 7), end: day(-39, 21), kind: "maintenance", own: true },
      ],
    },
    "/api/dashboard/host/payouts": {
      shareRate: 0.8,
      ledgerReady: true,
      summary: { next: readySum, upcoming: bookings.filter((b) => b.status === "upcoming" || b.status === "onTrip").reduce((s, b) => s + b.share, 0), transferred: t1.amount + t2.amount - penalty },
      items,
      transfers: [{ ...t2, amount: t2.amount - penalty }, t1],
    },
    "/api/dashboard/host/complaints": {
      complaints: [
        {
          id: "s-c1",
          bookingId: "s-past-1",
          carId: "s-venue",
          category: "damage",
          details: "A deep scratch on the rear right door that wasn't there at pickup. The customer says it happened in a parking lot.",
          photos: ["/landing/cars/venue.webp"],
          status: "in_review",
          teamNote: "We've contacted the customer and the insurer. We'll update you within 2 days.",
          createdAt: real(day(-8, 9)),
        },
        {
          id: "s-c2",
          bookingId: "s-past-3",
          carId: "s-venue",
          category: "fuel",
          details: "Returned with about a quarter tank less than at pickup.",
          photos: [],
          status: "resolved",
          teamNote: "The fuel cost was charged to the customer and added to your payout.",
          createdAt: real(day(-37, 19)),
        },
      ],
    },
    "/api/dashboard/host/documents": {
      person: { name: "Ravi Kumar", idName: "RAVI KUMAR S", verifiedAt: real(day(-140, 10)), aadhaar: "XXXX XXXX 4821", pan: "XXXXXX234F", licence: "TN01XXXXXXX4567" },
      carDocsReady: true,
      cars: [
        { id: "s-swift", name: "Maruti Suzuki Swift", plate: "TN 09 AB 1234", docs: [{ kind: "rc", number: "TN09AB1234", validUntil: "2039-03-14", verified: true, state: "valid" }, { kind: "insurance", number: "POL-3301-778211", validUntil: day(21, 0).slice(0, 10), verified: true, state: "expiring" }, { kind: "puc", number: "PUC-TN09-55120", validUntil: day(160, 0).slice(0, 10), verified: true, state: "valid" }] },
        { id: "s-venue", name: "Hyundai Venue", plate: "TN 10 CD 5678", docs: [{ kind: "rc", number: "TN10CD5678", validUntil: "2038-07-02", verified: true, state: "valid" }, { kind: "insurance", number: "POL-1188-204563", validUntil: day(240, 0).slice(0, 10), verified: true, state: "valid" }] },
        { id: "s-rumion", name: "Toyota Rumion", plate: "TN 07 EF 9012", docs: [] },
      ],
    },
    "/api/dashboard/host/referrals": {
      code: "HK7Q2MZ",
      bonus: 500,
      earned: 500,
      referrals: [
        { id: 1, name: "Mohan K.", joinedAt: real(day(-25, 12)), bonus: 500, stage: "earned" },
        { id: 2, name: "Farhana S.", joinedAt: real(day(-6, 17)), bonus: 500, stage: "listed" },
        { id: 3, name: "Dinesh R.", joinedAt: real(day(-1, 11)), bonus: 500, stage: "joined" },
      ],
    },
    "/api/dashboard/host/updates": {
      updates: [
        { id: "keep-bookings", tone: "important", pinned: true, title: "Keep every booking", body: "Hosts who don't cancel get more push from our team. Cancelling needs the team's approval, and if you cancel a booking or don't hand over the car, 20% of that booking comes off your next payout.", date: null },
        { id: "refer", tone: "tip", pinned: false, title: "Refer a host, earn ₹500", body: "Share your link from Refer a host. When the host you invite lists their car and it finishes its first trip, ₹500 is added to your next payout.", date: null },
        { id: "pause", tone: "tip", pinned: false, title: "Pause your car when you need it", body: "Using the car yourself or sending it for service? Pause it for those dates in Pauses. Dates that are already booked need the team's approval.", date: null },
      ],
    },
  };

  return {
    isHost: true,
    sample: true,
    host: { name: "Ravi Kumar", email: "ravi.host@example.com", phone: "919876543210", verified: true, since: real(day(-140, 10)), homeDelivery: true, deliverySetup: false, upiId: "ravikumar@okaxis", upiReady: true },
    shareRate: 0.8,
    penaltyRate: 0.2,
    codesReady: true,
    features: { requests: true, complaints: true, payouts: true, documents: true, referrals: true, cars: true },
    cars,
    bookings,
    blocks,
    requests,
    // cars added from the panel, waiting for the team
    submissions: [
      {
        id: "s-sub-1",
        ref: "0f8c2b1e-6a43-4d6e-9b1a-2f7c9d4e8a10",
        status: "in_review",
        plate: "TN 22 XY 4455",
        name: "Tata Nexon",
        details: { make: "Tata", model: "Nexon", year: 2023, type: "Compact SUV", fuel: "Petrol", transmission: "Manual", seats: 5, color: "Blue", kmDriven: 18000, city: "Chennai", area: "Adyar", address: "22, 3rd Cross Street, Indira Nagar, Adyar, Chennai 600020" },
        photos: [{ path: "sample/a", url: "/landing/cars/sonet.webp" }, { path: "sample/b", url: "/landing/cars/venue.webp" }, { path: "sample/c", url: "/landing/cars/swift.webp" }],
        docPhotos: {},
        teamNote: null,
        vehicleId: null,
        createdAt: real(day(-2, 11)),
        updatedAt: real(day(-1, 16)),
      },
      {
        id: "s-sub-2",
        ref: "5b7e9c1a-2d34-4f8b-a1c2-9e8d7f6a5b40",
        status: "changes_needed",
        plate: "TN 05 MN 7788",
        name: "Honda City",
        details: { make: "Honda", model: "City", year: 2021, type: "Sedan", fuel: "Petrol", transmission: "Automatic", seats: 5, color: "White", kmDriven: 42000, city: "Chennai", area: "T. Nagar", address: "8, Bazullah Road, T. Nagar, Chennai 600017" },
        photos: [{ path: "sample/d", url: "/landing/cars/rumion.webp" }, { path: "sample/e", url: "/landing/cars/sonet.webp" }, { path: "sample/f", url: "/landing/cars/venue.webp" }],
        docPhotos: {},
        teamNote: "The photos are too dark and the insurance copy is missing. Please add daylight photos of the front and both sides, and the insurance.",
        vehicleId: null,
        createdAt: real(day(-6, 10)),
        updatedAt: real(day(-4, 12)),
      },
    ],
    extra,
  };
}
