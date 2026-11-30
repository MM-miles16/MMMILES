// Example data for the Admin panel, keyed by API path, so the panel can be seen without the live
// database. The dashboard only loads it under `next dev` with ?sample=1; it's left out of production
// builds. Actions answer instantly and nothing is saved anywhere.
export function sampleAdmin() {
  const IST = 330 * 60000;
  const now = Date.now() + IST; // face value (the Indian clock time)
  const day = (offset, hour = 10) => {
    const d = new Date(now + offset * 864e5);
    d.setUTCHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const date = (offset) => day(offset).slice(0, 10);
  const real = (iso) => new Date(new Date(iso).getTime() - IST).toISOString();
  const img = (n) => `/landing/cars/${n}.webp`;

  const hosts = [
    { id: 11, name: "Ravi Kumar", phone: "919876543210", email: "ravi.host@example.com", city: "Chennai", upiId: "ravikumar@okaxis" },
    { id: 12, name: "Meena Iyer", phone: "919840011223", email: "meena@example.com", city: "Chennai", upiId: "meena.iyer@oksbi" },
    { id: 13, name: "Arun Prakash", phone: "919900122334", email: "arun.p@example.com", city: "Bengaluru", upiId: null },
    { id: 14, name: "Divya Rao", phone: "919886655443", email: "divya.rao@example.com", city: "Bengaluru", upiId: "divyarao@ybl" },
    { id: 15, name: "Karthik S", phone: "919790033445", email: "karthik.s@example.com", city: "Chennai", upiId: "karthik@paytm" },
  ];
  const hostRef = (h) => ({ id: h.id, name: h.name, phone: h.phone });
  const cars = [
    { id: 101, name: "Maruti Suzuki Swift", plate: "TN 09 AB 1234", year: 2024, city: "Chennai", area: "Anna Nagar", live: true, dailyRate: 2200, seats: 5, fuel: "Petrol", transmission: "Manual", image: img("swift"), host: hosts[0], b: [26, 2, 22, 1], collected: 148600 },
    { id: 102, name: "Hyundai Venue", plate: "TN 10 CD 5678", year: 2023, city: "Chennai", area: "Velachery", live: true, dailyRate: 2900, seats: 5, fuel: "Petrol", transmission: "Automatic", image: img("venue"), host: hosts[0], b: [19, 1, 17, 2], collected: 131200 },
    { id: 103, name: "Toyota Rumion", plate: "TN 07 EF 9012", year: 2024, city: "Chennai", area: "Porur", live: false, dailyRate: 3400, seats: 7, fuel: "CNG", transmission: "Manual", image: img("rumion"), host: hosts[0], b: [4, 0, 4, 0], collected: 31800 },
    { id: 104, name: "Kia Sonet", plate: "TN 22 GH 3456", year: 2023, city: "Chennai", area: "T. Nagar", live: true, dailyRate: 2600, seats: 5, fuel: "Diesel", transmission: "Automatic", image: img("sonet"), host: hosts[1], b: [15, 2, 12, 1], collected: 96400 },
    { id: 105, name: "Maruti Suzuki Swift", plate: "TN 11 JK 7788", year: 2022, city: "Chennai", area: "Tambaram", live: true, dailyRate: 2000, seats: 5, fuel: "Petrol", transmission: "Manual", image: img("swift"), host: hosts[4], b: [9, 1, 8, 0], collected: 44100 },
    { id: 201, name: "Hyundai Venue", plate: "KA 03 MN 4321", year: 2024, city: "Bengaluru", area: "Koramangala", live: true, dailyRate: 3100, seats: 5, fuel: "Petrol", transmission: "Automatic", image: img("venue"), host: hosts[2], b: [21, 3, 17, 1], collected: 154900 },
    { id: 202, name: "Kia Sonet", plate: "KA 05 PQ 8765", year: 2023, city: "Bengaluru", area: "Indiranagar", live: true, dailyRate: 2800, seats: 5, fuel: "Diesel", transmission: "Manual", image: img("sonet"), host: hosts[3], b: [12, 1, 11, 0], collected: 78300 },
    { id: 203, name: "Toyota Rumion", plate: "KA 01 RS 2468", year: 2024, city: "Bengaluru", area: "Whitefield", live: false, dailyRate: 3600, seats: 7, fuel: "CNG", transmission: "Manual", image: img("rumion"), host: hosts[3], b: [0, 0, 0, 0], collected: 0 },
  ].map((c) => ({
    ...c,
    host: hostRef(c.host),
    bookings: { total: c.b[0], upcoming: c.b[1], completed: c.b[2], cancelled: c.b[3] },
    lastBookedAt: c.b[0] ? day(-(c.id % 5), 9) : null,
    b: undefined,
  }));

  // 90 days of money, made up but steady
  const days = [];
  for (let i = 0; i < 90; i++) {
    const city = (seed, base) => {
      const n = Math.max(0, Math.round(base + Math.sin(i * 1.7 + seed) * 2 + ((i * 7 + seed) % 3) - 1));
      const collected = n * (5200 + ((i * 13 + seed * 7) % 9) * 310);
      const gst = Math.round(collected * 0.13);
      const host = Math.round(collected * 0.58);
      const cancelled = (i + seed) % 9 === 0 ? 1 : 0;
      return { bookings: n, collected, gst, host, mm: collected - gst - host, cancelled, cancelledAmount: cancelled * 4800 };
    };
    days.push({ day: date(-i), cities: { Chennai: city(1, 4), Bengaluru: city(3, 3), Other: { bookings: 0, collected: 0, gst: 0, host: 0, mm: 0, cancelled: 0, cancelledAmount: 0 } } });
  }
  const sumDays = (n, key) => days.slice(0, n).reduce((s, d) => s + d.cities.Chennai[key] + d.cities.Bengaluru[key], 0);

  const users = [
    ["Priya", "Sharma", "919811122233", "Chennai", -2, 3, 18400],
    ["Arjun", "Menon", "919822233344", "Bengaluru", -4, 1, 6200],
    ["Sneha", "Reddy", "919833344455", "Bengaluru", -6, 5, 31900],
    ["Vikram", "Singh", "919844455566", "Chennai", -9, 0, 0],
    ["Lakshmi", "Narayan", "919855566677", "Chennai", -12, 2, 11800],
    ["Rahul", "Das", "919866677788", null, -15, 0, 0],
    ["Fatima", "Khan", "919877788899", "Bengaluru", -21, 4, 24600],
    ["Harish", "Kumar", "919888899900", "Chennai", -30, 7, 46300],
    ["Anjali", "Pillai", "919899900011", "Chennai", -44, 1, 5400],
    ["Naveen", "Gowda", "919800011122", "Bengaluru", -60, 2, 13900],
  ].map(([first, last, phone, city, joined, bookings, spent], i) => ({
    id: `u-${i + 1}`,
    name: `${first} ${last}`,
    phone,
    email: `${first.toLowerCase()}@example.com`,
    city,
    joinedAt: day(joined, 11),
    lastLoginAt: day(Math.min(0, joined + 3), 18),
    bookings,
    cancelled: i % 4 === 0 ? 1 : 0,
    spent,
    lastBookingAt: bookings ? day(joined + 1, 9) : null,
  }));

  const submissions = [
    {
      id: 31, ref: "s-ref-1", status: "submitted", plate: "TN 22 XY 4455", name: "Tata Nexon",
      details: { make: "Tata", model: "Nexon", year: 2023, type: "Compact SUV", fuel: "Diesel", transmission: "Manual", seats: 5, color: "Silver", availableFrom: date(3), city: "Chennai", area: "Adyar", address: "12, 3rd Main Road, Adyar, Chennai", insuranceValidUntil: date(200) },
      photos: [{ url: img("sonet") }, { url: img("venue") }, { url: img("swift") }], docPhotos: { rc: { url: img("rumion") }, insurance: { url: img("sonet") } },
      teamNote: null, createdAt: real(day(-2, 10)), updatedAt: real(day(-2, 10)), host: hostRef(hosts[0]),
    },
    {
      id: 32, ref: "s-ref-2", status: "changes_needed", plate: "TN 05 MN 7788", name: "Honda City",
      details: { make: "Honda", model: "City", year: 2022, type: "Sedan", fuel: "Petrol", transmission: "Automatic", seats: 5, color: "White", availableFrom: date(10), city: "Chennai", area: "T. Nagar", address: "8, Usman Road, T. Nagar, Chennai", insuranceValidUntil: date(90) },
      photos: [{ url: img("venue") }, { url: img("swift") }, { url: img("sonet") }], docPhotos: { rc: { url: img("rumion") } },
      teamNote: "The photos are too dark and the insurance copy is missing.", createdAt: real(day(-6, 16)), updatedAt: real(day(-5, 12)), host: hostRef(hosts[1]),
    },
    {
      id: 33, ref: "s-ref-3", status: "submitted", plate: "KA 51 AB 9090", name: "Mahindra XUV300",
      details: { make: "Mahindra", model: "XUV300", year: 2024, type: "Compact SUV", fuel: "Petrol", transmission: "Automatic", seats: 5, color: "Grey", availableFrom: date(1), city: "Bengaluru", area: "HSR Layout", address: "45, 27th Main, HSR Layout, Bengaluru", insuranceValidUntil: date(320) },
      photos: [{ url: img("venue") }, { url: img("sonet") }, { url: img("rumion") }], docPhotos: { rc: { url: img("swift") }, insurance: { url: img("venue") } },
      teamNote: null, createdAt: real(day(-1, 9)), updatedAt: real(day(-1, 9)), host: hostRef(hosts[2]),
    },
  ];
  const carRef = (c) => ({ id: c.id, name: c.name, plate: c.plate, city: c.city, area: c.area, live: c.live, image: c.image });
  const requests = [
    { id: 42, kind: "cancel_booking", status: "pending", carId: 104, bookingId: "b-881", details: { reason: "Car is in the workshop", note: "Accident repair, back in a week.", bookingCode: "#MM-2207", start: day(3, 9), end: day(5, 9), total: 7420, penalty: 1484 }, penalty: 1484, createdAt: real(day(0, 8)), host: hostRef(hosts[1]), car: carRef(cars[3]), booking: { id: "b-881", customer: { name: "Karthik Raman", phone: "9876501234", email: "karthik@example.com", address: null }, findCar: "/search?city=Chennai", code: "#MM-2207", start: day(3, 9), end: day(5, 9), total: 7420, status: "confirmed" } },
    { id: 43, kind: "maintenance", status: "pending", carId: 201, details: { reason: "Service", note: "Yearly service at the showroom.", start: day(6, 9), end: day(7, 18), bookings: ["#MM-2215"] }, createdAt: real(day(-1, 11)), host: hostRef(hosts[2]), car: carRef(cars[5]), booking: null },
    { id: 44, kind: "no_delivery", status: "pending", carId: 102, bookingId: "b-883", details: { reason: "Too far", note: "Customer is 40 km away.", bookingCode: "#MM-2210", start: day(2, 10), end: day(3, 10) }, createdAt: real(day(-1, 19)), host: hostRef(hosts[0]), car: carRef(cars[1]), booking: { id: "b-883", delivery: true, customer: { name: "Divya Menon", phone: "9845012345", email: "divya.m@example.com", address: "4, Lake View Road, Velachery, Chennai 600042" }, findCar: "/search?city=Chennai", code: "#MM-2210", start: day(2, 10), end: day(3, 10), total: 6100, status: "confirmed" } },
    { id: 45, kind: "change_address", status: "approved", carId: 105, details: { address: "22, GST Road, Tambaram, Chennai", note: "Moved house.", lat: 12.9249, lng: 80.1 }, teamNote: null, createdAt: real(day(-8, 10)), decidedAt: real(day(-7, 12)), host: hostRef(hosts[4]), car: carRef(cars[4]), booking: null },
  ].map((r) => ({ penalty: 0, teamNote: null, decidedAt: null, bookingId: null, ...r }));
  const complaints = [
    { id: 51, category: "damage", status: "open", details: "Rear bumper scratched after the trip. The customer says it was already there.", teamNote: null, createdAt: real(day(-1, 20)), photos: [img("venue"), img("swift")], host: hostRef(hosts[0]), car: carRef(cars[1]), booking: { id: "b-870", customer: { name: "Arun Prasad", phone: "9790045678", email: "arun.p@example.com", address: "21, 5th Cross, Kodambakkam, Chennai 600024" }, findCar: "/search?city=Chennai", code: "#MM-2188", start: day(-4, 9), end: day(-2, 9), total: 6800, status: "confirmed" } },
    { id: 52, category: "late_return", status: "in_review", details: "Car came back 5 hours late without a call.", teamNote: null, createdAt: real(day(-3, 13)), photos: [], host: hostRef(hosts[3]), car: carRef(cars[6]), booking: { id: "b-861", customer: { name: "Nisha Rao", phone: "9886012345", email: "nisha@example.com", address: "88, 4th Main, Indiranagar, Bengaluru 560038" }, findCar: "/search?city=Chennai", code: "#MM-2171", start: day(-6, 9), end: day(-4, 9), total: 5600, status: "confirmed" } },
    { id: 53, category: "fuel", status: "resolved", details: "Fuel was a quarter tank less than at pickup.", teamNote: "We charged the customer for the fuel; it's added to your next payout.", createdAt: real(day(-12, 10)), photos: [], host: hostRef(hosts[1]), car: carRef(cars[3]), booking: { id: "b-842", customer: { name: "Rohit Shah", phone: "9840098765", email: "rohit@example.com", address: null }, findCar: "/search?city=Chennai", code: "#MM-2140", start: day(-15, 9), end: day(-13, 9), total: 5200, status: "confirmed" } },
  ];

  const dueHosts = [
    { ...hosts[0], trips: 4, shares: 18240, bonuses: 500, deductions: 0, upcoming: 9600, lastPaidAt: real(day(-7, 12)) },
    { ...hosts[2], trips: 3, shares: 14880, bonuses: 0, deductions: 0, upcoming: 7440, lastPaidAt: real(day(-7, 12)) },
    { ...hosts[3], trips: 2, shares: 8960, bonuses: 0, deductions: 1120, upcoming: 4480, lastPaidAt: real(day(-14, 12)) },
    { ...hosts[1], trips: 0, shares: 0, bonuses: 0, deductions: 1484, upcoming: 5200, lastPaidAt: real(day(-7, 12)) },
  ].map((h) => ({ id: h.id, name: h.name, phone: h.phone, upiId: h.upiId, city: h.city, trips: h.trips, shares: h.shares, bonuses: h.bonuses, deductions: h.deductions, due: Math.max(0, h.shares + h.bonuses - h.deductions), upcoming: h.upcoming, lastPaidAt: h.lastPaidAt }));
  const history = [
    { id: 61, hostId: 11, host: "Ravi Kumar", amount: 21760, reference: "UTR 4421 8890 1123", paidAt: real(day(-7, 12)), trips: 5, note: "Weekly payout. Recorded by finance" },
    { id: 62, hostId: 12, host: "Meena Iyer", amount: 11200, reference: "UTR 4421 8890 1124", paidAt: real(day(-7, 12)), trips: 3, note: "Weekly payout. Recorded by finance" },
    { id: 63, hostId: 13, host: "Arun Prakash", amount: 17360, reference: "UTR 4421 8890 1125", paidAt: real(day(-7, 12)), trips: 4, note: "Recorded by admin" },
    { id: 64, hostId: 14, host: "Divya Rao", amount: 9180, reference: "UTR 4398 1102 7781", paidAt: real(day(-14, 12)), trips: 2, note: "Recorded by finance" },
    { id: 65, hostId: 11, host: "Ravi Kumar", amount: 19840, reference: "UTR 4398 1102 7782", paidAt: real(day(-14, 12)), trips: 5, note: "Recorded by finance" },
  ];
  const IST_MON = (() => {
    const f = new Date(now);
    const dow = (f.getUTCDay() + 6) % 7;
    return Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), f.getUTCDate() - dow) - IST;
  })();

  const docState = (offset) => (offset < 0 ? "expired" : offset <= 30 ? "expiring" : "valid");
  const doc = (number, offset, verified = true) => ({ number, validUntil: date(offset), verified, state: docState(offset), photo: img("rumion") });
  const docCars = cars.map((c, i) => ({
    id: c.id, name: c.name, plate: c.plate, city: c.city, image: c.image, live: c.live, host: { id: c.host.id, name: c.host.name },
    docs: {
      rc: doc(c.plate.replace(/ /g, ""), 2400 - i * 100),
      insurance: i === 6 ? null : doc(`INS-${4410 + i}`, [210, 18, 300, -6, 120, 75, 0, 400][i]),
      puc: i % 3 === 2 ? null : doc(`PUC-${880 + i}`, [60, 140, 0, 25, -12, 90, 45, 180][i], i !== 4),
      permit: null,
      fitness: null,
    },
  }));

  return {
    "/api/dashboard/admin": {
      counts: { cars: { total: cars.length, live: cars.filter((c) => c.live).length }, hosts: { total: hosts.length + 2, withCars: hosts.length, verified: hosts.length + 1 }, users: { total: 1284, booked: 412 } },
      cities: [
        { city: "Chennai", cars: 5, live: 4, hosts: 3, users: 742 },
        { city: "Bengaluru", cars: 3, live: 2, hosts: 2, users: 461 },
        { city: "Other", cars: 0, live: 0, hosts: 0, users: 81 },
      ],
      revenue: {
        day: { bookings: days[0].cities.Chennai.bookings + days[0].cities.Bengaluru.bookings, collected: sumDays(1, "collected"), mm: sumDays(1, "mm") },
        week: { bookings: sumDays(7, "bookings"), collected: sumDays(7, "collected"), mm: sumDays(7, "mm") },
        month: { bookings: sumDays(30, "bookings"), collected: sumDays(30, "collected"), mm: sumDays(30, "mm") },
      },
      months: [5, 4, 3, 2, 1, 0].map((back) => {
        const d = new Date(now);
        const key = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
        const bookings = 140 + back * 11 - (back % 2) * 17;
        return { key, bookings, collected: bookings * 6150, mm: Math.round(bookings * 6150 * 0.27) };
      }),
      newCars: [...cars].reverse().slice(0, 6).map((c, i) => ({ id: c.id, name: c.name, plate: c.plate, city: c.city, area: c.area, live: c.live, image: c.image, host: c.host.name, addedAt: real(day(-3 - i * 4, 11)) })),
      waiting: {
        cars: submissions.filter((s) => s.status === "submitted").length,
        requests: requests.filter((r) => r.status === "pending").length,
        complaints: complaints.filter((c) => c.status !== "resolved").length,
        latest: [
          { type: "request", kind: "cancel_booking", id: 42, who: "Meena Iyer", car: "Kia Sonet", at: real(day(0, 8)) },
          { type: "car", id: 33, title: "Mahindra XUV300", who: "Arun Prakash", at: real(day(-1, 9)) },
          { type: "request", kind: "no_delivery", id: 44, who: "Ravi Kumar", car: "Hyundai Venue", at: real(day(-1, 19)) },
          { type: "request", kind: "maintenance", id: 43, who: "Arun Prakash", car: "Hyundai Venue", at: real(day(-1, 11)) },
          { type: "car", id: 31, title: "Tata Nexon", who: "Ravi Kumar", at: real(day(-2, 10)) },
        ],
      },
      complaints: complaints.filter((c) => c.status !== "resolved").map((c) => ({ id: c.id, category: c.category, status: c.status, host: c.host.name, at: c.createdAt })),
      team: [
        { phone: "9945686287", roles: ["Admin"], name: null, owner: true },
        { phone: "9840012345", roles: ["Manager"], name: "Priya Raman", owner: false },
        { phone: "9790011223", roles: ["Finance"], name: "Suresh Accounts", owner: false },
      ],
      features: { submissions: true, requests: true, complaints: true },
    },
    "/api/dashboard/admin/approvals": { features: { cars: true, requests: true, complaints: true }, cars: submissions, requests, complaints },
    "/api/dashboard/admin/staff": {
      ready: true,
      owner: { phone: "9945686287", name: null },
      staff: [
        { id: 1, name: "Priya Raman", phone: "9840012345", roles: ["manager"], active: true, addedAt: real(day(-20, 11)), addedBy: "+91 99456 86287" },
        { id: 2, name: "Suresh Accounts", phone: "9790011223", roles: ["finance"], active: true, addedAt: real(day(-12, 15)), addedBy: "+91 99456 86287" },
      ],
      roles: [
        { key: "admin", name: "Admin", builtIn: true, people: 0, sections: ["admin", "admin-approvals", "admin-transactions", "admin-payouts", "admin-cars", "admin-hosts", "admin-users", "admin-referrals", "admin-docs", "admin-staff"] },
        { key: "manager", name: "Manager", builtIn: true, people: 1, sections: ["admin", "admin-approvals", "admin-cars", "admin-hosts", "admin-users", "admin-referrals", "admin-docs"] },
        { key: "finance", name: "Finance", builtIn: true, people: 1, sections: ["admin", "admin-transactions", "admin-payouts"] },
      ],
      sections: [
        ["admin", "Overview"], ["admin-approvals", "Approvals"], ["admin-transactions", "Transactions"], ["admin-payouts", "Payouts"], ["admin-cars", "Cars"],
        ["admin-hosts", "Hosts"], ["admin-users", "Users"], ["admin-referrals", "Referrals"], ["admin-docs", "Documents"], ["admin-staff", "Staff"],
      ].map(([id, label]) => ({ id, label, adminOnly: id === "admin-staff" })),
    },
    "/api/dashboard/admin/transactions": { days },
    "/api/dashboard/admin/payouts": {
      ledgerReady: true,
      week: { start: new Date(IST_MON).toISOString(), end: new Date(IST_MON + 7 * 864e5 - 1).toISOString() },
      summary: { due: dueHosts.reduce((s, h) => s + h.due, 0), hostsWaiting: dueHosts.filter((h) => h.due > 0).length, paidThisWeek: 0, paidAllTime: history.reduce((s, p) => s + p.amount, 0) },
      hosts: dueHosts,
      history,
    },
    "/api/dashboard/admin/cars": { cars: cars.map(({ collected, ...c }) => ({ ...c, collected })) },
    "/api/dashboard/admin/hosts": {
      upiReady: true,
      hosts: [
        ...hosts.map((h, i) => {
          const mine = cars.filter((c) => c.host.id === h.id);
          const earned = Math.round(mine.reduce((s, c) => s + c.collected, 0) * 0.58);
          return { id: h.id, name: h.name, phone: h.phone, email: h.email, verified: true, since: real(day(-140 + i * 20, 10)), cities: [h.city], cars: mine.length, live: mine.filter((c) => c.live).length, bookings: mine.reduce((s, c) => s + c.bookings.total, 0), earned, paid: Math.max(0, earned - (dueHosts.find((d) => d.id === h.id)?.due || 0)), due: dueHosts.find((d) => d.id === h.id)?.due || 0, upiId: h.upiId, upiUpdatedAt: h.upiId ? real(day(-30, 10)) : null };
        }),
        { id: 16, name: "Suresh Babu", phone: "919765544332", email: "suresh@example.com", verified: true, since: real(day(-3, 10)), cities: [], cars: 0, live: 0, bookings: 0, earned: 0, paid: 0, due: 0, upiId: null, upiUpdatedAt: null },
        { id: 17, name: "Kavya N", phone: "919754433221", email: null, verified: false, since: real(day(-1, 10)), cities: [], cars: 0, live: 0, bookings: 0, earned: 0, paid: 0, due: 0, upiId: null, upiUpdatedAt: null },
      ],
    },
    "/api/dashboard/admin/users": { users },
    "/api/dashboard/admin/referrals": {
      users: {
        ready: true, joined: 9, rewarded: 8, bonusTotal: 1600,
        inviters: [
          { id: "u-8", name: "Harish Kumar", phone: "919888899900", friends: 4, rewarded: 4, earned: 800, lastAt: real(day(-2, 10)) },
          { id: "u-3", name: "Sneha Reddy", phone: "919833344455", friends: 3, rewarded: 2, earned: 400, lastAt: real(day(-5, 10)) },
          { id: "u-1", name: "Priya Sharma", phone: "919811122233", friends: 2, rewarded: 2, earned: 400, lastAt: real(day(-9, 10)) },
        ],
        recent: [
          { id: 1, friend: "Vikram", inviter: "Harish Kumar", joinedAt: real(day(-2, 10)), status: "rewarded" },
          { id: 2, friend: "Rahul", inviter: "Sneha Reddy", joinedAt: real(day(-5, 10)), status: "joined" },
          { id: 3, friend: "Anjali", inviter: "Priya Sharma", joinedAt: real(day(-9, 10)), status: "rewarded" },
        ],
      },
      hosts: {
        ready: true, joined: 3, earned: 1, bonusTotal: 500,
        inviters: [
          { id: "11", name: "Ravi Kumar", phone: "919876543210", joined: 2, earned: 1, bonus: 500, lastAt: real(day(-25, 10)) },
          { id: "14", name: "Divya Rao", phone: "919886655443", joined: 1, earned: 0, bonus: 0, lastAt: real(day(-3, 10)) },
        ],
        recent: [
          { id: 1, host: "Karthik S", inviter: "Ravi Kumar", joinedAt: real(day(-25, 10)), status: "earned" },
          { id: 2, host: "Suresh Babu", inviter: "Ravi Kumar", joinedAt: real(day(-3, 10)), status: "joined" },
          { id: 3, host: "Kavya N", inviter: "Divya Rao", joinedAt: real(day(-1, 10)), status: "joined" },
        ],
      },
    },
    "/api/dashboard/admin/docs": {
      carDocsReady: true,
      cars: docCars,
      hosts: [
        ...hosts.map((h, i) => ({ id: h.id, name: h.name, phone: h.phone, verified: true, kyc: { idName: h.name.toUpperCase(), verifiedAt: real(day(-140 + i * 20, 10)), aadhaar: `XXXX XXXX ${4410 + i}`, pan: i === 2 ? null : `XXXXXX${1230 + i}F`, licence: `TN09XXXXXXX${2210 + i}` } })),
        { id: 17, name: "Kavya N", phone: "919754433221", verified: false, kyc: null },
      ],
    },
  };
}
