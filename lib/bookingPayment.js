// Paying for a booking without the checkout page (the car page's "Confirm and pay").
// The same steps, checks and requests as app/checkout/EnhancedCheckoutClient.jsx:
//   1. availability   rpc/check_car_overlap (fallback: bookings + maintenance_logs)
//   2. hold the car   /api/locks (reuse/extend your own lock; someone else's blocks)
//   3. price + order  /api/create-order (server price, coupon, first-trip offer, Razorpay order)
//   4. pay            Razorpay Checkout
//   5. save           bookings row (same payload as checkout; duplicate payment guard)
//   6. complete       /api/booking-complete (verifies the payment, sends the confirmations)
import { makeAuthenticatedRequest } from "./customSupabaseClient";
import { formatDateTimeForDB, parseBookingRawDateTime, parseDate } from "./dateUtils";

const SB = "/api/sb";

/** 1. Is the car free for these dates? → { ok, message } */
export async function checkAvailability(carId, pickup, returnTime) {
  const start = parseBookingRawDateTime(pickup);
  const end = parseBookingRawDateTime(returnTime);
  if (!start || !end) return { ok: false, message: "These dates don't look right. Please pick them again." };
  const startIso = formatDateTimeForDB(start);
  const endIso = formatDateTimeForDB(end);
  const taken = { ok: false, message: "This car is already booked or in maintenance for these dates. Please choose other dates or another car." };

  try {
    const overlaps = await makeAuthenticatedRequest("POST", "rpc/check_car_overlap", {
      body: JSON.stringify({ p_vehicle_id: carId, p_start_time: startIso, p_end_time: endIso }),
    });
    return overlaps === true ? taken : { ok: true };
  } catch {
    // RPC unavailable: check bookings (with the 3-hour buffer) and maintenance directly
    try {
      const endWithBufferIso = formatDateTimeForDB(new Date(end.getTime() + 3 * 3600000));
      const headers = { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY };
      const [b, m] = await Promise.all([
        fetch(`${SB}/rest/v1/bookings?vehicle_id=eq.${carId}&status=eq.confirmed&booking_range=ov.(%5B${startIso},${endWithBufferIso}%29)&select=id`, { headers }).then((r) => r.json()),
        fetch(`${SB}/rest/v1/maintenance_logs?vehicle_id=eq.${carId}&start_time=lt.${endWithBufferIso}&end_time=gt.${startIso}&select=id`, { headers }).then((r) => r.json()),
      ]);
      return (Array.isArray(b) && b.length) || (Array.isArray(m) && m.length) ? taken : { ok: true };
    } catch {
      return { ok: false, message: "We couldn't check if the car is free. Please try again." };
    }
  }
}

/** 2. Hold the car while paying → { ok, message } */
export async function holdCar(carId, userId, pickup, returnTime) {
  const someoneElse = { ok: false, message: "Someone else is booking this car right now. Please try again in a few minutes, or pick another car." };
  try {
    const res = await fetch(`/api/locks?vehicle_id=${carId}`, { headers: { "Content-Type": "application/json" }, credentials: "include" });
    if (!res.ok) throw new Error("lock check failed");
    const locks = (await res.json()).locks || [];
    if (locks.some((l) => l.user_id !== userId)) return someoneElse;
    if (locks.some((l) => l.user_id === userId)) {
      // your own hold: extend it (carry on even if extending fails, as checkout does)
      await fetch("/api/locks", { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ vehicle_id: carId }) }).catch(() => {});
      return { ok: true };
    }
    const created = await fetch("/api/locks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ vehicle_id: carId, start_time: formatDateTimeForDB(parseDate(pickup)), end_time: formatDateTimeForDB(parseDate(returnTime)) }),
    });
    if (!created.ok) {
      const err = await created.json().catch(() => ({}));
      if (err.locked_by_other) return someoneElse;
      throw new Error(err.error || "lock failed");
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "We couldn't hold the car for you. Please try again." };
  }
}

/** 3. Server price + Razorpay order → { orderId, key, pricing } (throws with a message) */
export async function createOrder({ carId, pickup, returnTime, couponCode, handover, docCheck }) {
  const start = parseDate(pickup);
  const end = parseDate(returnTime);
  if (!start || !end) throw new Error("These dates don't look right. Please pick them again.");
  const res = await fetch("/api/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ carId, pickupTime: start.toISOString(), returnTime: end.toISOString(), couponCode: couponCode || undefined, handover, docCheck }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "We couldn't get the price for these dates. Please try again.");
  return { orderId: data.orderId, key: data.key, pricing: data.pricing };
}

/** 4. Razorpay Checkout script */
export function loadRazorpay() {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

/** 5. Save the booking after payment (same payload as checkout) → booking id */
export async function saveBooking({ userId, car, pickup, returnTime, pricing, couponCode, paymentId, orderId }) {
  const start = parseBookingRawDateTime(pickup);
  const end = parseBookingRawDateTime(returnTime);
  if (!start || !end) throw new Error("Invalid booking dates");
  const dup = await makeAuthenticatedRequest("GET", `bookings?payment_id=eq.${paymentId}&select=id`);
  if (dup?.length) return dup[0].id;
  const payload = {
    user_id: userId,
    vehicle_id: car.id,
    host_id: car.host_id,
    hours: pricing.hours,
    base_price: pricing.costs.subtotalBeforeGST,
    gst: pricing.costs.gst,
    conv_fee: pricing.costs.convFee,
    total_amount: pricing.total,
    payment_id: paymentId,
    razorpay_order_id: orderId,
    pickup_datetime_raw: pickup,
    return_datetime_raw: returnTime,
    start_time: formatDateTimeForDB(start),
    end_time: formatDateTimeForDB(end),
    status: "confirmed",
    created_at: formatDateTimeForDB(new Date()),
    applied_coupon: pricing.couponApplied === false ? null : couponCode || null,
  };
  const res = await makeAuthenticatedRequest("POST", "bookings", {
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(payload),
  });
  return Array.isArray(res) ? res[0]?.id : res?.id;
}

/** 6. Verify the payment and send the confirmations */
export async function completeBooking({ carId, bookingId, paymentId, expectedAmount }) {
  const res = await fetch("/api/booking-complete", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ vehicle_id: carId, booking_id: bookingId, payment_id: paymentId, expected_amount: expectedAmount }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Booking completion failed");
  }
  return true;
}
