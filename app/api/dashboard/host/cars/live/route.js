// /api/dashboard/host/cars/live — the host puts one of their cars live, straight away, with no team
// approval (user, 2026-11-30). The panel shows a short checklist first (GoLiveSheet).
//   POST { carId } → { carId, live: true }
// Only the host's own car. Taking a car off the site is done by pausing it (Pauses) or by the team.
import { NextResponse } from "next/server";
import { currentUser, db, failed, unauthorized } from "@/lib/dashboardServer";
import { hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (body.carId == null) return failed("Choose one of your cars.", 400);

  try {
    const { host, cars, allowed } = await hostAccess(user, "id, available_status");
    if (!allowed || !host) return failed("Only hosts can do this.", 403);
    const car = cars.find((c) => String(c.id) === String(body.carId));
    if (!car) return failed("Choose one of your cars.", 400);
    if (car.available_status === true) return NextResponse.json({ carId: car.id, live: true });

    const now = new Date().toISOString();
    const { error } = await db().from("vehicles").update({ available_status: true, current_status: "available", last_status_change: now }).eq("id", car.id).eq("host_id", host.id);
    if (error) throw error;
    // any "go live" request still waiting for the team isn't needed any more
    await db().from("host_requests").update({ status: "withdrawn", decided_at: now }).eq("host_id", String(host.id)).eq("vehicle_id", String(car.id)).eq("kind", "go_live").eq("status", "pending");
    return NextResponse.json({ carId: car.id, live: true });
  } catch (err) {
    console.error("Host go live error:", err);
    return failed();
  }
}
