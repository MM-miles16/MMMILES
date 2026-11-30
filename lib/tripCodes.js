// Trip handover codes (server only — never import this in a client component).
// Every booking has two 4-digit codes:
//  - pickup code: the renter tells it to the host when they get the car; the host enters it and
//    the trip starts (bookings.trip_started_at)
//  - return code: the renter tells it to the host when they hand the car back; the host enters it
//    and the trip ends (bookings.trip_ended_at)
// The codes aren't stored: each one is an HMAC of the booking id with a server secret, so the
// renter's "My trips" and the host's check (host dashboard, to come) always agree. Only the renter
// is shown them (/api/dashboard/bookings returns a renter's own bookings). The host side must limit
// wrong tries (4 digits): 5 per booking in 10 minutes (/api/dashboard/host/trip-code).
import crypto from "crypto";

const secret = () => process.env.TRIP_CODE_SECRET || process.env.SUPABASE_JWT_SECRET || "";

function raw(bookingId, kind, key) {
  const hex = crypto.createHmac("sha256", key).update(`mm-trip:${bookingId}:${kind}`).digest("hex");
  return parseInt(hex.slice(0, 8), 16) % 10000;
}

// "pickup" | "return" → "0000"–"9999", or null when no secret is configured
export function tripCode(bookingId, kind) {
  const key = secret();
  if (!key || bookingId == null) return null;
  let n = raw(bookingId, kind, key);
  if (kind === "return" && n === raw(bookingId, "pickup", key)) n = (n + 1) % 10000; // never the same as pickup
  return String(n).padStart(4, "0");
}

// For the host's check (later): true when the entered code matches
export function checkTripCode(bookingId, kind, entered) {
  const code = tripCode(bookingId, kind);
  const given = String(entered || "").replace(/\D/g, "");
  if (!code || given.length !== 4) return false;
  return crypto.timingSafeEqual(Buffer.from(code), Buffer.from(given));
}
