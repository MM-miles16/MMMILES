// /api/dashboard/host/blocks — the host pauses their own car for a while (maintenance_logs, which
// the availability check already respects). Offline bookings (also in maintenance_logs) are for the
// managers only and never sent to the host:
//   reason "personal"    → "HOST BLOCK"        only when the car isn't booked then
//   reason "maintenance" → "HOST MAINTENANCE"  same: only on dates with no booking. Booked dates
//                          can't be given for maintenance at all, not even with the team's approval
//                          (user, 2026-11-30); the answer lists the bookings in the way (clash: true)
//   GET    → { blocks }  the pauses that are over (last 12 months, newest first): the history in
//                        the Pauses section; current and upcoming ones come with /api/dashboard/host
//   POST   { carId, reason, start: "2026-12-01T09:00", end: "2026-12-02T18:00" } → { block }
//   DELETE ?id=…  → { ok: true }            an upcoming pause is removed
//                 → { ok: true, block }     a pause that has started ends now, so it stays in the
//                                           history (only the host's own pauses either way)
// Times are the Indian clock time, stored at face value like bookings.
import { NextResponse } from "next/server";
import { currentUser, db, failed, unauthorized } from "@/lib/dashboardServer";
import { BLOCK_REASONS, HIDDEN_FROM_HOST, blockSummary, hostAccess, nowFace } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const REASONS = BLOCK_REASONS;
const MAX_DAYS = 90;
const HISTORY_DAYS = 365;

// "2026-12-01T09:00" → "2026-12-01T09:00:00.000Z" (face value), or null
function faceValue(s) {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return isNaN(d) ? null : d;
}

async function ownCar(user, carId) {
  const { host, cars, allowed } = await hostAccess(user, "id, available_status");
  if (!allowed || !host) return null;
  return cars.find((c) => String(c.id) === String(carId)) || null;
}

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  try {
    const { host, cars, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can see this.", 403);
    if (!cars.length) return NextResponse.json({ blocks: [] });
    const now = nowFace();
    const { data, error } = await db()
      .from("maintenance_logs")
      .select("id, vehicle_id, start_time, end_time, reason")
      .in("vehicle_id", cars.map((c) => c.id))
      .neq("reason", HIDDEN_FROM_HOST)
      .lte("end_time", new Date(now).toISOString())
      .gt("end_time", new Date(now - HISTORY_DAYS * 864e5).toISOString())
      .order("start_time", { ascending: false })
      .limit(200);
    if (error) throw error;
    return NextResponse.json({ blocks: (data || []).map(blockSummary) });
  } catch (err) {
    console.error("Host pause history error:", err);
    return failed();
  }
}

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const reason = REASONS[body.reason] ? body.reason : "personal";
  const start = faceValue(body.start);
  const end = faceValue(body.end);
  if (!start || !end) return failed("Choose when the pause starts and ends.", 400);
  if (end <= start) return failed("The end must be after the start.", 400);
  if (start.getTime() < nowFace() - 10 * 60000) return failed("Choose a start time from now on.", 400);
  if (end - start > MAX_DAYS * 864e5) return failed(`Pause up to ${MAX_DAYS} days at a time.`, 400);

  try {
    const car = await ownCar(user, body.carId);
    if (!car) return failed("Only the car's host can do this.", 403);
    // A car that isn't live can't be booked, so there's nothing to pause
    if (car.available_status !== true) return failed("This car isn't live, so customers can't book it. There's nothing to pause.", 400);

    // Bookings and other pauses at that time
    const [b, m] = await Promise.all([
      db().from("bookings").select("id, booking_code, status, payment_id").eq("vehicle_id", car.id).neq("status", "cancelled").lt("start_time", end.toISOString()).gt("end_time", start.toISOString()).limit(5),
      db().from("maintenance_logs").select("id").eq("vehicle_id", car.id).lt("start_time", end.toISOString()).gt("end_time", start.toISOString()).limit(1),
    ]);
    if (b.error || m.error) throw b.error || m.error;
    const booked = (b.data || []).filter((x) => x.payment_id || x.status === "confirmed");
    if (booked.length) {
      return NextResponse.json(
        {
          error:
            `Your car is booked at that time (${booked.map((x) => x.booking_code || `#${x.id}`).join(", ")}), so it can't be paused${reason === "maintenance" ? " for maintenance" : ""}. Choose dates with no bookings.`,
          clash: true,
          bookings: booked.map((x) => ({ id: x.id, code: x.booking_code || `#${x.id}` })),
        },
        { status: 409 }
      );
    }
    if (m.data?.length) return failed("Your car isn't free at that time. Choose other dates.", 409);

    // The availability check customers' bookings go through (also covers the buffer after a trip)
    const { data: overlap } = await db().rpc("check_car_overlap", { p_vehicle_id: car.id, p_start_time: start.toISOString(), p_end_time: end.toISOString() });
    if (overlap === true) return failed("A booking ends close to that time. Choose a start a few hours later.", 409);

    const { data, error } = await db()
      .from("maintenance_logs")
      .insert([{ vehicle_id: car.id, start_time: start.toISOString(), end_time: end.toISOString(), reason: REASONS[reason] }])
      .select("id, vehicle_id, start_time, end_time")
      .single();
    if (error) throw error;
    return NextResponse.json({ block: { id: data.id, carId: data.vehicle_id, start: data.start_time, end: data.end_time, kind: reason, own: true } });
  } catch (err) {
    console.error("Host block error:", err);
    return failed();
  }
}

export async function DELETE(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return failed("Please try again.", 400);

  try {
    const { host, cars, allowed } = await hostAccess(user);
    if (!allowed || !host || !cars.length) return failed("Only the car's host can do this.", 403);
    const { data: rows, error: findError } = await db()
      .from("maintenance_logs")
      .select("id, vehicle_id, start_time, end_time, reason")
      .eq("id", id)
      .in("reason", Object.values(REASONS))
      .in("vehicle_id", cars.map((c) => c.id))
      .limit(1);
    if (findError) throw findError;
    const row = rows?.[0];
    if (!row) return failed("We couldn't find this pause.", 404);

    const now = nowFace();
    if (new Date(row.end_time).getTime() <= now) return failed("This pause is already over.", 400);

    // Started already: end it now and keep it in the history
    if (new Date(row.start_time).getTime() <= now) {
      const { data, error } = await db()
        .from("maintenance_logs")
        .update({ end_time: new Date(now).toISOString() })
        .eq("id", row.id)
        .select("id, vehicle_id, start_time, end_time, reason")
        .single();
      if (error) throw error;
      return NextResponse.json({ ok: true, block: blockSummary(data) });
    }

    // Not started yet: it never happened, so it goes
    const { error } = await db().from("maintenance_logs").delete().eq("id", row.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Host unblock error:", err);
    return failed();
  }
}
