// Host panel helpers (server only): who is a host, their cars, and how a booking reads for the host.
// A host is a hosts row with the signed-in phone number that is verified (set by host registration
// after DigiLocker) or already has cars on MM Miles. Numbers with the "host" staff role
// (lib/staffRoles.js) get the panel too. Everyone else only has the customer dashboard.
import { coverImage, db, notSetUp } from "./dashboardServer";
import { hasRole, last10 } from "./staffRoles";

// The host's share of the car rental: our commission is capped at 20%, so at least 80% is theirs.
// The rental is the hire part of the price: before GST, insurance, the convenience fee and any
// coupon (coupons are MM Miles offers).
export const HOST_SHARE = 0.8;
const GST_RATE = 0.18; // lib/pricing.js: 18% GST on the rental only

// Booking times are stored at face value (the Indian clock time written as UTC), so "now" is
// compared the same way.
const IST_MS = 330 * 60000;
export const nowFace = () => Date.now() + IST_MS;

// The pickup code can be entered from a day before the trip starts until it was due to end
const PICKUP_EARLY_MS = 24 * 36e5;

const phoneOf = (user) => user?.phone_number || user?.phone || "";

// Hosts may be saved as 919876543210, 9876543210 or +919876543210
export function phoneVariants(phone) {
  const ten = last10(phone);
  return ten ? [...new Set([String(phone), ten, `91${ten}`, `+91${ten}`])] : [];
}

// → { host: hosts row | null, deliverySetup }
// deliverySetup: hosts.home_delivery isn't there yet (supabase/migrations/20261119_home_delivery.sql).
// The whole row is read so a column that doesn't exist yet can't break the lookup.
export async function findHost(user) {
  const variants = phoneVariants(phoneOf(user));
  if (!variants.length) return { host: null, deliverySetup: false };
  const { data, error } = await db().from("hosts").select("*").in("phone", variants).order("id").limit(1);
  if (error) throw error;
  const host = data?.[0] || null;
  return { host, deliverySetup: host ? !("home_delivery" in host) : false };
}

export const CAR_COLUMNS =
  "id, make, model, model_year, registration_number, city, location_name, available_status, base_daily_rate, seating_capacity, fuel_type, transmission_type, range_km_limit, vehicle_images(image_url, is_primary)";

export async function hostCars(hostId, columns = "id") {
  if (!hostId) return [];
  const { data, error } = await db().from("vehicles").select(columns).eq("host_id", hostId).order("id");
  if (error) throw error;
  return data || [];
}

// Verified host, a host with cars on the site, or the "host" staff role
export function canHost(user, host, cars) {
  if (host && (host.verified === true || cars.length > 0)) return true;
  return hasRole(phoneOf(user), "host");
}

// The host, their cars and whether they may use the panel, in one call
export async function hostAccess(user, carColumns = "id") {
  const { host, deliverySetup } = await findHost(user);
  const cars = host ? await hostCars(host.id, carColumns) : [];
  return { host, cars, deliverySetup, allowed: canHost(user, host, cars) };
}

/* ---------- bookings, as the host sees them ---------- */

export const isPaid = (b) => Boolean(b.payment_id) || b.status === "confirmed";

// upcoming → onTrip (pickup code entered) → completed (return code entered, or past its end
// without being started); cancelled stays cancelled
export function hostStage(b, now = nowFace()) {
  if (b.status === "cancelled") return "cancelled";
  if (b.trip_ended_at) return "completed";
  if (b.trip_started_at) return "onTrip";
  return new Date(b.end_time).getTime() < now ? "completed" : "upcoming";
}

// The car hire part of the booking (GST is 18% of exactly that)
export function carRental(b) {
  const gst = Number(b.gst);
  if (gst > 0) return Math.round(gst / GST_RATE);
  return Math.max(0, Math.round((Number(b.base_price) || 0) - (Number(b.conv_fee) || 0)));
}

export const hostShare = (b) => Math.round(carRental(b) * HOST_SHARE);

// Handover codes need bookings.trip_started_at / trip_ended_at
// (supabase/migrations/20261122_trip_codes.sql)
export const codesReady = (b) => Boolean(b) && "trip_started_at" in b && "trip_ended_at" in b;

// The code the host can enter now: "pickup", "return" or null
export function nextCode(b, now = nowFace()) {
  if (!codesReady(b) || !isPaid(b) || b.status === "cancelled" || b.trip_ended_at) return null;
  if (b.trip_started_at) return "return";
  const start = new Date(b.start_time).getTime();
  const end = new Date(b.end_time).getTime();
  return now >= start - PICKUP_EARLY_MS && now <= end ? "pickup" : null;
}

export function carSummary(v) {
  return {
    id: v.id,
    name: `${v.make || ""} ${v.model || ""}`.trim() || "Your car",
    plate: v.registration_number || null,
    year: v.model_year || null,
    city: v.city || null,
    area: v.location_name || null,
    live: v.available_status === true,
    dailyRate: Number(v.base_daily_rate) || null,
    kmLimit: Number(v.range_km_limit?.range_km_limit ?? v.range_km_limit) || null,
    seats: v.seating_capacity || null,
    fuel: v.fuel_type || null,
    transmission: v.transmission_type || null,
    image: coverImage(v),
  };
}

/* ---------- customer details: only around the trip ---------- */

// The customer's phone and address show from 2 hours before pickup until the trip is completed.
// Before that and afterwards the host sees the booking and the customer's name only.
export const CONTACT_BEFORE_MS = 2 * 36e5;
export function contactOpen(b, status, now = nowFace()) {
  if (status === "onTrip") return true;
  if (status !== "upcoming") return false;
  return now >= new Date(b.start_time).getTime() - CONTACT_BEFORE_MS;
}

export const cancelledBy = (b) => (["customer", "host", "team"].includes(b.cancelled_by) ? b.cancelled_by : null);

/* ---------- approvals ---------- */

// A booking the host cancels (or a car they refuse to hand over, which the team records as
// cancelled by the host) costs 20% of that booking, taken from the next payout, unless the team
// waives it (bookings.host_penalty_waived).
export const CANCEL_PENALTY = 0.2;
export const penaltyFor = (b) => Math.round((Number(b.total_amount) || 0) * CANCEL_PENALTY);
export const hostPenalty = (b) => (b.status === "cancelled" && b.cancelled_by === "host" && b.host_penalty_waived !== true ? penaltyFor(b) : 0);

/* ---------- pauses (maintenance_logs rows on the host's cars) ---------- */

// The host's own pauses carry these reasons. The team adds two more (the old hub admin portal wrote
// them; it was removed on 2026-11-30 and the new admin panel will):
// "MAINTENANCE" (the host's maintenance, entered by the team, e.g. an approved request or one
// phoned in) and "OFFLINE BOOKING" (a booking the team took by phone or in person). Offline bookings
// are for the managers only: hosts never see them (HIDDEN_FROM_HOST is left out of every host
// query). MM Miles never services host cars and never blocks them for itself; any other reason
// just shows as not available.
export const BLOCK_REASONS = { personal: "HOST BLOCK", maintenance: "HOST MAINTENANCE" };
export const HIDDEN_FROM_HOST = "OFFLINE BOOKING";
// "NOT YET READY": a newly approved car before the start date its host chose (lib/listCar.js)
const BLOCK_KIND = { "HOST BLOCK": "personal", "HOST MAINTENANCE": "maintenance", MAINTENANCE: "maintenance", "NOT YET READY": "notready" };

export function blockSummary(m) {
  return {
    id: m.id,
    carId: m.vehicle_id,
    start: m.start_time,
    end: m.end_time,
    kind: BLOCK_KIND[m.reason] || "other",
    own: m.reason === BLOCK_REASONS.personal || m.reason === BLOCK_REASONS.maintenance,
  };
}

export const REQUEST_KINDS = ["cancel_booking", "no_delivery", "change_address", "maintenance", "go_live"];

export function requestSummary(r) {
  return {
    id: r.id,
    kind: r.kind,
    bookingId: r.booking_id || null,
    carId: r.vehicle_id || null,
    details: r.details || {},
    status: r.status,
    teamNote: r.team_note || null,
    // what cancelling would cost (20% of the booking), for the card; the deduction itself comes
    // from the booking once it's cancelled by the host
    penalty: r.kind === "cancel_booking" ? Number(r.details?.penalty) || 0 : 0,
    createdAt: r.created_at,
    decidedAt: r.decided_at || null,
  };
}

/* ---------- tables from supabase/migrations/20261128_host_panel.sql ---------- */

// Which of the new tables exist yet (the panel only shows sections that work)
export async function hostFeatures() {
  const probe = async (table) => {
    const { error } = await db().from(table).select("id").limit(1);
    if (!error) return true;
    if (notSetUp(error)) return false;
    throw error;
  };
  const [requests, complaints, payouts, documents, referrals, cars] = await Promise.all([
    probe("host_requests"),
    probe("host_complaints"),
    probe("host_payouts"),
    probe("vehicle_documents"),
    probe("host_referrals"),
    probe("host_car_submissions"),
  ]);
  return { requests, complaints, payouts, documents, referrals, cars };
}

/* ---------- referrals between hosts ---------- */

export const HOST_REFERRAL_BONUS = 500;

// Has this host's car finished a trip? (a paid booking on one of their cars, returned, or past its
// end without being cancelled)
export async function hasCompletedTrip(hostId) {
  const cars = await hostCars(hostId);
  const ids = cars.map((c) => c.id);
  let q = db().from("bookings").select("*").neq("status", "cancelled").lt("start_time", new Date(nowFace()).toISOString()).limit(50);
  q = ids.length ? q.or(`host_id.eq.${hostId},vehicle_id.in.(${ids.join(",")})`) : q.eq("host_id", hostId);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).some((b) => isPaid(b) && hostStage(b) === "completed");
}

// Paid (or cancelled) bookings on the host's cars, newest first
export async function hostBookingRows(host, cars) {
  if (!host) return [];
  const ids = cars.map((c) => c.id);
  let q = db().from("bookings").select("*").order("start_time", { ascending: false }).limit(500);
  q = ids.length ? q.or(`host_id.eq.${host.id},vehicle_id.in.(${ids.join(",")})`) : q.eq("host_id", host.id);
  const { data, error } = await q;
  if (error) throw error;
  return (data || []).filter((b) => isPaid(b) || b.status === "cancelled");
}

// Mark the host's referrals whose new host has finished a first trip (₹500 for the next payout).
// Safe to call on every visit; does nothing when the table isn't there yet.
export async function settleHostReferrals(hostId) {
  const { data, error } = await db().from("host_referrals").select("id, referred_host_id").eq("referrer_host_id", String(hostId)).eq("status", "joined");
  if (error) return;
  for (const r of data || []) {
    if (await hasCompletedTrip(r.referred_host_id)) {
      await db().from("host_referrals").update({ status: "earned", earned_at: new Date().toISOString() }).eq("id", r.id).eq("status", "joined");
    }
  }
}

// The host's own invite code (hosts.referral_code), created on first use; null before the
// migration adds the column
export async function ensureHostCode(host) {
  if (!host || !("referral_code" in host)) return null;
  if (host.referral_code) return host.referral_code;
  const { randomCode } = await import("./referrals");
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = `H${randomCode(6)}`;
    const { data, error } = await db().from("hosts").update({ referral_code: code }).eq("id", host.id).is("referral_code", null).select("referral_code");
    if (!error && data?.length) return data[0].referral_code;
    if (error && error.code !== "23505") throw error;
    const again = await db().from("hosts").select("referral_code").eq("id", host.id).maybeSingle();
    if (again.data?.referral_code) return again.data.referral_code;
  }
  throw new Error("Could not create a host referral code");
}

// At host registration: link a brand-new host to the host who invited them (never fails the
// registration)
export async function recordHostReferral(code, newHostId) {
  const clean = String(code || "").toUpperCase();
  if (!/^H[A-Z0-9]{6}$/.test(clean) || newHostId == null) return;
  const { data: owner } = await db().from("hosts").select("id").eq("referral_code", clean).maybeSingle();
  if (!owner?.id || String(owner.id) === String(newHostId)) return;
  const { error } = await db().from("host_referrals").insert({ referrer_host_id: String(owner.id), referred_host_id: String(newHostId) });
  if (error && error.code !== "23505") console.error("Host referral not recorded:", error.message);
}
