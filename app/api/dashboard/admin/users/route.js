// /api/dashboard/admin/users — customers (everyone who has logged in), with where they are, for admins.
//   GET → { users: [{ id, name, phone, email, city, joinedAt, lastLoginAt, bookings, cancelled,
//                     spent, lastBookingAt }] }
// city: from their saved address, else the city of the car they booked last (null when neither says).
// bookings counts paid bookings that weren't cancelled; spent is what they paid for them.
import { NextResponse } from "next/server";
import { failed } from "@/lib/dashboardServer";
import { adminUser, fullName, groupBy, loadCore, loadPeople, money, userCity } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const gate = await adminUser(request, "admin-users");
  if (gate.error) return gate.error;

  try {
    const [{ vehicles, bookings }, { users, customers }] = await Promise.all([loadCore(), loadPeople()]);
    const carsById = new Map(vehicles.map((v) => [String(v.id), v]));
    const custById = new Map(customers.map((c) => [String(c.user_id), c]));
    const byUser = groupBy(bookings, (b) => String(b.user_id || ""));

    const list = users.map((u) => {
      const id = String(u.id);
      const c = custById.get(id);
      const mine = byUser.get(id) || [];
      const kept = mine.filter((b) => b.status !== "cancelled");
      return {
        id: u.id,
        name: fullName(c) || null,
        phone: c?.phone || u.phone || null,
        email: c?.email || null,
        city: userCity(c, mine, carsById),
        joinedAt: u.created_at || null,
        lastLoginAt: u.last_login || null,
        bookings: kept.length,
        cancelled: mine.length - kept.length,
        spent: kept.reduce((s, b) => s + money(b).collected, 0),
        lastBookingAt: kept.map((b) => b.start_time).sort().pop() || null,
      };
    });
    list.sort((a, b) => String(b.joinedAt || "").localeCompare(String(a.joinedAt || "")));
    return NextResponse.json({ users: list });
  } catch (err) {
    console.error("Admin users error:", err);
    return failed();
  }
}
