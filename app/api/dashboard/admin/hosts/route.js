// /api/dashboard/admin/hosts — every host with their cars, money and where they're paid, for admins.
//   GET → { upiReady, hosts: [{ id, name, phone, email, verified, since, cities, cars, live,
//                               bookings, earned, paid, due, upiId, upiUpdatedAt }] }
// Banking: hosts are paid to their UPI ID (hosts.upi_id, set by the host in the Host panel; the
// column comes with supabase/migrations/20261128_host_panel.sql). earned = 80% of the rental of
// every completed trip; paid = transfers recorded in Payouts; due = what's owed now.
import { NextResponse } from "next/server";
import { db, failed } from "@/lib/dashboardServer";
import { adminUser, bookingHost, cityOf, groupBy, hostPenalty, hostShare, hostStage, loadCore, nowFace, optionalRows } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const gate = await adminUser(request, "admin-hosts");
  if (gate.error) return gate.error;

  try {
    const [{ vehicles, hosts, bookings }, payouts] = await Promise.all([loadCore(), optionalRows(() => db().from("host_payouts").select("host_id, amount, booking_ids").order("paid_at"))]);
    const carsById = new Map(vehicles.map((v) => [String(v.id), v]));
    const carsByHost = groupBy(vehicles, (v) => String(v.host_id || ""));
    const bookingsByHost = groupBy(bookings, (b) => bookingHost(b, carsById));
    const paidByHost = groupBy(payouts || [], (p) => String(p.host_id));
    const paidBooking = new Set((payouts || []).flatMap((p) => (p.booking_ids || []).map(String)));
    const now = nowFace();

    const list = hosts.map((h) => {
      const id = String(h.id);
      const cars = carsByHost.get(id) || [];
      const mine = (bookingsByHost.get(id) || []).filter((b) => b.status !== "cancelled");
      const completed = mine.filter((b) => hostStage(b, now) === "completed");
      const unpaid = completed.filter((b) => !paidBooking.has(String(b.id)));
      const deductions = (bookingsByHost.get(id) || []).filter((b) => hostPenalty(b) && !paidBooking.has(String(b.id))).reduce((s, b) => s + hostPenalty(b), 0);
      return {
        id: h.id,
        name: h.full_name || "Host",
        phone: h.phone || null,
        email: h.email || null,
        verified: h.verified === true,
        since: h.created_at || null,
        cities: [...new Set(cars.map((v) => cityOf(v.city) || v.city).filter(Boolean))],
        cars: cars.length,
        live: cars.filter((v) => v.available_status === true).length,
        bookings: mine.length,
        earned: completed.reduce((s, b) => s + hostShare(b), 0),
        paid: (paidByHost.get(id) || []).reduce((s, p) => s + (Number(p.amount) || 0), 0),
        due: Math.max(0, unpaid.reduce((s, b) => s + hostShare(b), 0) - deductions),
        upiId: h.upi_id || null,
        upiUpdatedAt: h.upi_updated_at || null,
      };
    });
    list.sort((a, b) => b.cars - a.cars || b.bookings - a.bookings || String(a.name).localeCompare(String(b.name)));
    return NextResponse.json({ upiReady: hosts.length ? "upi_id" in hosts[0] : false, hosts: list });
  } catch (err) {
    console.error("Admin hosts error:", err);
    return failed();
  }
}
