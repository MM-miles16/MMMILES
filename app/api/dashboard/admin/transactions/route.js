// /api/dashboard/admin/transactions — money in, day by day (totals for the day, not each customer),
// for admins and finance. The last 90 days, split by city, so the panel can switch city and range
// without asking again.
//   GET → { days: [{ day, cities: { Chennai|Bengaluru|Other: { bookings, collected, gst, host, mm,
//                                                              cancelled, cancelledAmount } } }] }
// A day is the day the booking was made (booking times are stored at face value, the Indian clock).
// collected = what customers paid; host = the hosts' 80% of the rental; mm = what MM Miles keeps
// after GST and the host's share. Cancelled bookings are counted apart (refunds are done in Razorpay).
import { NextResponse } from "next/server";
import { failed } from "@/lib/dashboardServer";
import { adminUser, cityOf, faceDay, loadCore, money, nowFace } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

const DAYS = 90;
const blank = () => ({ bookings: 0, collected: 0, gst: 0, host: 0, mm: 0, cancelled: 0, cancelledAmount: 0 });

export async function GET(request) {
  const gate = await adminUser(request, "admin-transactions");
  if (gate.error) return gate.error;

  try {
    const { vehicles, bookings } = await loadCore();
    const cityByCar = new Map(vehicles.map((v) => [String(v.id), cityOf(v.city) || "Other"]));

    const today = new Date(nowFace());
    const days = [];
    const byDay = new Map();
    for (let i = 0; i < DAYS; i++) {
      const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10);
      const row = { day, cities: { Chennai: blank(), Bengaluru: blank(), Other: blank() } };
      days.push(row);
      byDay.set(day, row);
    }

    for (const b of bookings) {
      const row = byDay.get(faceDay(b.created_at || b.start_time));
      if (!row) continue;
      const c = row.cities[cityByCar.get(String(b.vehicle_id)) || "Other"] || row.cities.Other;
      const m = money(b);
      if (b.status === "cancelled") {
        c.cancelled += 1;
        c.cancelledAmount += m.collected;
      } else {
        c.bookings += 1;
        c.collected += m.collected;
        c.gst += m.gst;
        c.host += m.host;
        c.mm += m.mm;
      }
    }

    return NextResponse.json({ days });
  } catch (err) {
    console.error("Admin transactions error:", err);
    return failed();
  }
}
