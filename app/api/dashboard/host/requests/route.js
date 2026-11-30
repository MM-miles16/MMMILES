// /api/dashboard/host/requests — approvals the host asks the MM Miles team for.
//   POST  { kind, bookingId?, carId?, reason, note?, address?, start?, end? } → { request }
//     cancel_booking  an upcoming booking on their car. If it's cancelled, 20% of the booking
//                     (worked out now and saved with the request, for the card) comes off the next
//                     payout; if the team rejects the request, the booking stays.
//     no_delivery     an upcoming home-delivery booking they can't deliver
//     change_address  a new pickup address for one of their cars (lat/lng too when the host used
//                     their live location: the exact spot for the team)
//     maintenance     no longer accepted (user, 2026-11-30): maintenance is only on free dates, which
//                     the host pauses directly in Pauses. Old requests stay readable.
//     go_live         no longer accepted: hosts put a car live themselves (POST /api/dashboard/host/cars/live,
//                     user 2026-11-30). Old requests stay readable. Before:
//                     papers, then switches vehicles.available_status on (one open request a car)
//   PATCH { id, action: "withdraw" } → { request }   (only while it's pending)
// The team decides in the admin panel; the host sees the answer in Approvals.
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { hostAccess, hostStage, isPaid, nowFace, penaltyFor, requestSummary } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const clean = (s, max) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

function faceValue(s) {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return isNaN(d) ? null : d;
}

async function ownBooking(host, cars, bookingId) {
  if (bookingId == null || bookingId === "") return null;
  const { data, error } = await db().from("bookings").select("*").eq("id", bookingId).maybeSingle();
  if (error) throw error;
  const mine = data && (String(data.host_id) === String(host.id) || cars.some((c) => String(c.id) === String(data.vehicle_id)));
  return mine ? data : null;
}

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const kind = body.kind;
  const reason = clean(body.reason, 80);
  const note = clean(body.note, 500);

  try {
    const { host, cars, allowed } = await hostAccess(user, "id, available_status");
    if (!allowed || !host) return failed("Only hosts can do this.", 403);

    const row = { host_id: String(host.id), kind, details: {} };

    if (kind === "cancel_booking" || kind === "no_delivery") {
      const b = await ownBooking(host, cars, body.bookingId);
      if (!b || !isPaid(b)) return failed("We couldn't find this booking.", 404);
      if (hostStage(b, nowFace()) !== "upcoming" || b.trip_started_at) return failed("You can only ask this before the trip starts.", 409);
      if (kind === "no_delivery" && b.handover !== "delivery") return failed("This booking isn't a home delivery.", 409);
      if (!reason) return failed("Choose a reason.", 400);
      row.booking_id = String(b.id);
      row.vehicle_id = b.vehicle_id != null ? String(b.vehicle_id) : null;
      row.details = { reason, note, bookingCode: b.booking_code || `#${b.id}`, start: b.start_time, end: b.end_time };
      if (kind === "cancel_booking") Object.assign(row.details, { total: Number(b.total_amount) || 0, penalty: penaltyFor(b) });
    } else if (kind === "maintenance") {
      return failed("Maintenance can only be on dates with no bookings. Pause the car for free dates in Pauses.", 409);
    } else if (kind === "change_address") {
      const car = cars.find((c) => String(c.id) === String(body.carId));
      if (!car) return failed("Choose one of your cars.", 400);
      // a car that isn't live is locked until it goes live (the address can go in that request's note)
      if (kind === "change_address" && car.available_status !== true) return failed("This car isn't live. Ask to go live first, and add the new address in your note.", 409);
      row.vehicle_id = String(car.id);
      if (kind === "change_address") {
        const address = clean(body.address, 300);
        if (address.length < 10) return failed("Enter the full new address.", 400);
        const lat = Number(body.lat);
        const lng = Number(body.lng);
        const pinned = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
        row.details = { address, note, ...(pinned ? { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 } : {}) };
      } else {
        const start = faceValue(body.start);
        const end = faceValue(body.end);
        if (!start || !end || end <= start) return failed("Choose when the maintenance starts and ends.", 400);
        if (start.getTime() < nowFace() - 10 * 60000) return failed("Choose a start time from now on.", 400);
        const { data: booked, error } = await db()
          .from("bookings")
          .select("id, booking_code")
          .eq("vehicle_id", car.id)
          .neq("status", "cancelled")
          .lt("start_time", end.toISOString())
          .gt("end_time", start.toISOString())
          .limit(5);
        if (error) throw error;
        row.details = { reason: reason || "Maintenance", note, start: start.toISOString(), end: end.toISOString(), bookings: (booked || []).map((x) => x.booking_code || `#${x.id}`) };
      }
    } else if (kind === "go_live") {
      // hosts put a car live themselves now, straight away (user, 2026-11-30)
      return failed("You don't need to ask: open My cars and tap Go live on the car.", 409);
    } else {
      return failed("Please try again.", 400);
    }

    const { data, error } = await db().from("host_requests").insert(row).select("*").single();
    if (error) {
      if (notSetUp(error)) return setUpLater();
      if (error.code === "23505") return failed(kind === "go_live" ? "You've already asked to put this car live. The team will reply soon." : "You've already asked about this booking. The team will reply soon.", 409);
      throw error;
    }
    return NextResponse.json({ request: requestSummary(data) });
  } catch (err) {
    console.error("Host request error:", err);
    return failed();
  }
}

export async function PATCH(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (body.action !== "withdraw" || body.id == null) return failed("Please try again.", 400);

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can do this.", 403);
    const { data, error } = await db()
      .from("host_requests")
      .update({ status: "withdrawn", decided_at: new Date().toISOString() })
      .eq("id", body.id)
      .eq("host_id", String(host.id))
      .eq("status", "pending")
      .select("*");
    if (error) {
      if (notSetUp(error)) return setUpLater();
      throw error;
    }
    if (!data?.length) return failed("This request has already been answered.", 409);
    return NextResponse.json({ request: requestSummary(data[0]) });
  } catch (err) {
    console.error("Host request withdraw error:", err);
    return failed();
  }
}
