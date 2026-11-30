// /api/dashboard/admin — the Admin panel's overview (admins and finance).
//   GET → { counts: { cars, hosts, users }, cities: [{ city, cars, live, hosts, users }],
//           revenue: { day, week, month }, months: [{ key, bookings, collected, mm }],
//           newCars: [...], waiting: { cars, requests, complaints, latest: [...] },
//           complaints: [...], team: [{ phone, roles }], features }
// Revenue counts paid bookings that weren't cancelled, by when they were booked: the last 24 hours,
// 7 days and 30 days, and the last 6 calendar months. "collected" is what customers paid; "mm" is
// what MM Miles keeps after GST and the host's 80% of the rental.
import { NextResponse } from "next/server";
import { coverImage, db, failed } from "@/lib/dashboardServer";
import { adminUser, carName, cityOf, faceMs, fullName, groupBy, loadCore, loadPeople, money, nowFace, optionalRows, userCity } from "@/lib/adminServer";
import { BUILT_IN, OWNER, loadStaffTables } from "@/lib/staff";
import { last10 } from "@/lib/staffRoles";
import { REQUEST_KINDS } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const CITY_ROWS = ["Chennai", "Bengaluru"];

export async function GET(request) {
  const gate = await adminUser(request, "admin");
  if (gate.error) return gate.error;

  try {
    const [{ vehicles, hosts, bookings }, { users, customers }, submissions, requests, complaints] = await Promise.all([
      loadCore(),
      loadPeople(),
      optionalRows(() => db().from("host_car_submissions").select("id, host_id, status, registration_number, details, created_at").in("status", ["submitted", "in_review"]).order("created_at", { ascending: false })),
      // go-live requests aren't the team's any more: hosts put cars live themselves (2026-11-30)
      optionalRows(() => db().from("host_requests").select("id, host_id, kind, vehicle_id, details, status, created_at").eq("status", "pending").neq("kind", "go_live").order("created_at", { ascending: false })),
      optionalRows(() => db().from("host_complaints").select("id, host_id, booking_id, category, status, created_at").order("created_at", { ascending: false })),
    ]);
    const carsById = new Map(vehicles.map((v) => [String(v.id), v]));
    const hostsById = new Map(hosts.map((h) => [String(h.id), h]));

    // Cars and hosts by city (a host counts in every city they have a car in)
    const carCity = (v) => cityOf(v.city) || "Other";
    const hostCities = new Map();
    for (const v of vehicles) {
      const key = String(v.host_id || "");
      if (!key) continue;
      if (!hostCities.has(key)) hostCities.set(key, new Set());
      hostCities.get(key).add(carCity(v));
    }

    // Users by city (their address, else the city of the car they booked last)
    const custById = new Map(customers.map((c) => [String(c.user_id), c]));
    const bookingsByUser = groupBy(bookings, (b) => String(b.user_id || ""));
    const usersCity = users.map((u) => userCity(custById.get(String(u.id)), bookingsByUser.get(String(u.id)), carsById) || "Other");

    const cities = [...CITY_ROWS, "Other"].map((city) => ({
      city,
      cars: vehicles.filter((v) => carCity(v) === city).length,
      live: vehicles.filter((v) => carCity(v) === city && v.available_status === true).length,
      hosts: [...hostCities.values()].filter((set) => set.has(city)).length,
      users: usersCity.filter((c) => c === city).length,
    }));

    // Revenue
    const now = nowFace();
    const paid = bookings.filter((b) => b.status !== "cancelled");
    const windowSum = (ms) => {
      const rows = paid.filter((b) => now - faceMs(b.created_at || b.start_time) <= ms);
      return { bookings: rows.length, collected: rows.reduce((s, b) => s + money(b).collected, 0), mm: rows.reduce((s, b) => s + money(b).mm, 0) };
    };
    const months = [];
    const d = new Date(now);
    for (let i = 5; i >= 0; i--) {
      const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
      const key = m.toISOString().slice(0, 7);
      const rows = paid.filter((b) => String(b.created_at || b.start_time).slice(0, 7) === key);
      months.push({ key, bookings: rows.length, collected: rows.reduce((s, b) => s + money(b).collected, 0), mm: rows.reduce((s, b) => s + money(b).mm, 0) });
    }

    // The newest cars (by id: the newest row was added last)
    const newCars = [...vehicles]
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, 6)
      .map((v) => ({
        id: v.id,
        name: carName(v),
        plate: v.registration_number || null,
        city: cityOf(v.city) || v.city || null,
        area: v.location_name || null,
        live: v.available_status === true,
        image: coverImage(v),
        host: hostsById.get(String(v.host_id))?.full_name || null,
        addedAt: v.created_at || null,
      }));

    // Waiting for the team
    const hostName = (id) => hostsById.get(String(id))?.full_name || "A host";
    const latest = [
      ...(submissions || []).map((s) => ({ type: "car", id: s.id, title: `${s.details?.make || ""} ${s.details?.model || ""}`.trim() || "New car", who: hostName(s.host_id), at: s.created_at })),
      ...(requests || []).filter((r) => REQUEST_KINDS.includes(r.kind)).map((r) => ({ type: "request", kind: r.kind, id: r.id, title: r.kind, who: hostName(r.host_id), car: carName(carsById.get(String(r.vehicle_id))), at: r.created_at })),
    ]
      .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .slice(0, 6);
    const openComplaints = (complaints || []).filter((c) => c.status !== "resolved");

    return NextResponse.json({
      counts: {
        cars: { total: vehicles.length, live: vehicles.filter((v) => v.available_status === true).length },
        hosts: { total: hosts.length, withCars: hostCities.size, verified: hosts.filter((h) => h.verified === true).length },
        users: { total: users.length, booked: new Set(paid.map((b) => String(b.user_id))).size },
      },
      cities,
      revenue: { day: windowSum(24 * 36e5), week: windowSum(7 * 864e5), month: windowSum(30 * 864e5) },
      months,
      newCars,
      waiting: { cars: (submissions || []).length, requests: (requests || []).length, complaints: openComplaints.length, latest },
      complaints: openComplaints.slice(0, 5).map((c) => ({ id: c.id, category: c.category, status: c.status, host: hostName(c.host_id), at: c.created_at })),
      team: await (async () => {
        const { roles, members } = await loadStaffTables();
        const roleName = (k) => roles.find((r) => r.key === k)?.name || BUILT_IN.find((r) => r.key === k)?.name || k;
        const ownerName = fullName(customers.find((c) => last10(c.phone) === OWNER)) || null;
        return [
          { phone: OWNER, name: ownerName, roles: ["Admin"], owner: true },
          ...members.filter((m) => m.active !== false && last10(m.phone) !== OWNER).map((m) => ({ phone: last10(m.phone), name: m.name || null, roles: (m.roles || []).map(roleName), owner: false })),
        ];
      })(),
      features: { submissions: submissions !== null, requests: requests !== null, complaints: complaints !== null },
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    return failed();
  }
}
