// /api/dashboard/admin/cars — every car on MM Miles with its bookings, for admins.
//   GET → { cars: [{ id, name, plate, year, city, area, live, dailyRate, seats, fuel, transmission,
//                    image, host: { id, name, phone }, bookings: { total, upcoming, completed,
//                    cancelled }, collected, lastBookedAt }] }
//   PATCH { carId, dailyRate } → { car: { id, dailyRate } }   sets the car's daily price (₹500 to ₹50,000)
// bookings.total counts paid bookings that weren't cancelled; collected is what customers paid for them.
// Prices are set by the team (admin or manager, the Cars section), never by the host (user, 2026-11-30).
import { NextResponse } from "next/server";
import { db, failed } from "@/lib/dashboardServer";
import { carSummary } from "@/lib/hostServer";
import { adminUser, cityOf, groupBy, hostStage, loadCore, money, nowFace } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const gate = await adminUser(request, "admin-cars");
  if (gate.error) return gate.error;

  try {
    const { vehicles, hosts, bookings } = await loadCore();
    const hostsById = new Map(hosts.map((h) => [String(h.id), h]));
    const byCar = groupBy(bookings, (b) => String(b.vehicle_id));
    const now = nowFace();

    const cars = vehicles.map((v) => {
      const s = carSummary(v);
      const mine = byCar.get(String(v.id)) || [];
      const kept = mine.filter((b) => b.status !== "cancelled");
      const stages = kept.map((b) => hostStage(b, now));
      const h = hostsById.get(String(v.host_id));
      return {
        id: s.id,
        name: s.name,
        plate: s.plate,
        year: s.year,
        city: cityOf(v.city) || v.city || null,
        area: s.area,
        live: s.live,
        dailyRate: s.dailyRate,
        seats: s.seats,
        fuel: s.fuel,
        transmission: s.transmission,
        image: s.image,
        host: h ? { id: h.id, name: h.full_name || "Host", phone: h.phone || null } : null,
        bookings: {
          total: kept.length,
          upcoming: stages.filter((x) => x === "upcoming" || x === "onTrip").length,
          completed: stages.filter((x) => x === "completed").length,
          cancelled: mine.length - kept.length,
        },
        collected: kept.reduce((sum, b) => sum + money(b).collected, 0),
        lastBookedAt: kept.map((b) => b.start_time).sort().pop() || null,
      };
    });
    cars.sort((a, b) => b.bookings.total - a.bookings.total || String(a.name).localeCompare(String(b.name)));
    return NextResponse.json({ cars });
  } catch (err) {
    console.error("Admin cars error:", err);
    return failed();
  }
}

export async function PATCH(request) {
  const gate = await adminUser(request, "admin-cars");
  if (gate.error) return gate.error;
  let body;
  try {
    body = await request.json();
  } catch {
    return failed("Something was missing. Please try again.", 400);
  }
  const carId = body?.carId;
  const price = Math.round(Number(body?.dailyRate));
  if (carId == null || carId === "") return failed("Choose a car.", 400);
  if (!(price >= 500 && price <= 50000)) return failed("Set the daily price, between ₹500 and ₹50,000.", 400);
  try {
    const { data, error } = await db().from("vehicles").update({ base_daily_rate: price }).eq("id", carId).select("id, base_daily_rate");
    if (error) throw error;
    if (!data?.length) return failed("This car isn't there any more.", 404);
    return NextResponse.json({ car: { id: data[0].id, dailyRate: Number(data[0].base_daily_rate) || price } });
  } catch (err) {
    console.error("Admin car price error:", err);
    return failed();
  }
}
