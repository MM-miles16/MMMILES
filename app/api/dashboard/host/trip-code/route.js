// /api/dashboard/host/trip-code — the host enters the renter's handover code.
//   POST { bookingId, kind: "pickup" | "return", code: "1234" }
//     pickup → the trip starts (bookings.trip_started_at)
//     return → the trip ends (bookings.trip_ended_at)
//   → { ok: true, status: "onTrip" | "completed" }
//   | 400 { error, triesLeft }   wrong code
//   | 429 { error }              5 wrong codes within 10 minutes: locked for 10 minutes from the
//                                last wrong code
//   | { setup: true }            supabase/migrations/20261122_trip_codes.sql isn't applied yet
// Only for the host of the booking's car, a paid booking, and the code that's due now.
import { NextResponse } from "next/server";
import { checkTripCode } from "@/lib/tripCodes";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { codesReady, hostAccess, nextCode, nowFace } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const MAX_WRONG = 5;
const WINDOW_MS = 10 * 60000; // 10 minutes

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  const body = await request.json().catch(() => ({}));
  const kind = body.kind === "return" ? "return" : body.kind === "pickup" ? "pickup" : null;
  const code = String(body.code || "").replace(/\D/g, "");
  const bookingId = body.bookingId;
  if (!kind || bookingId == null || bookingId === "") return failed("Please try again.", 400);
  if (code.length !== 4) return failed("Enter the 4-digit code.", 400);

  try {
    const { host, cars, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only the car's host can do this.", 403);

    const { data: booking, error } = await db().from("bookings").select("*").eq("id", bookingId).maybeSingle();
    if (error) throw error;
    const mine = booking && (String(booking.host_id) === String(host.id) || cars.some((c) => String(c.id) === String(booking.vehicle_id)));
    if (!mine) return failed("We couldn't find this booking.", 404);
    if (!codesReady(booking)) return setUpLater();

    const due = nextCode(booking, nowFace());
    if (due !== kind) {
      if (booking.status === "cancelled") return failed("This booking was cancelled.", 409);
      if (kind === "pickup" && booking.trip_started_at) return failed("This trip has already started.", 409);
      if (booking.trip_ended_at) return failed("This trip has already ended.", 409);
      if (kind === "return") return failed("Start the trip with the pickup code first.", 409);
      return failed("The pickup code works from a day before the trip starts.", 409);
    }

    // Wrong codes in the last 10 minutes; 5 of them lock the booking for 10 minutes after the last one
    const now = Date.now();
    const tries = await db()
      .from("trip_code_attempts")
      .select("created_at")
      .eq("booking_id", String(booking.id))
      .eq("ok", false)
      .gte("created_at", new Date(now - 2 * WINDOW_MS).toISOString())
      .order("created_at", { ascending: false })
      .limit(MAX_WRONG);
    if (tries.error) {
      if (notSetUp(tries.error)) return setUpLater();
      throw tries.error;
    }
    const times = (tries.data || []).map((t) => new Date(t.created_at).getTime());
    if (times.length >= MAX_WRONG && times[0] - times[MAX_WRONG - 1] <= WINDOW_MS && now - times[0] < WINDOW_MS) {
      const mins = Math.max(1, Math.ceil((times[0] + WINDOW_MS - now) / 60000));
      return failed(`Too many wrong codes. Please try again in ${mins} minute${mins === 1 ? "" : "s"}, or call the host helpline.`, 429);
    }
    const wrong = times.filter((t) => now - t < WINDOW_MS).length;

    const ok = checkTripCode(booking.id, kind, code);
    await db().from("trip_code_attempts").insert({ booking_id: String(booking.id), kind, ok, host_id: String(host.id) });
    if (!ok) {
      const left = MAX_WRONG - wrong - 1;
      return NextResponse.json(
        { error: left > 0 ? `That code doesn't match. ${left} ${left === 1 ? "try" : "tries"} left.` : "That code doesn't match. Please try again in 10 minutes.", triesLeft: left },
        { status: 400 }
      );
    }

    // Only if it hasn't been set meanwhile (two phones entering the same code)
    const column = kind === "pickup" ? "trip_started_at" : "trip_ended_at";
    const { error: saveError } = await db().from("bookings").update({ [column]: new Date().toISOString() }).eq("id", booking.id).is(column, null);
    if (saveError) {
      if (notSetUp(saveError)) return setUpLater();
      throw saveError;
    }
    return NextResponse.json({ ok: true, status: kind === "pickup" ? "onTrip" : "completed" });
  } catch (err) {
    console.error("Trip code error:", err);
    return failed();
  }
}
