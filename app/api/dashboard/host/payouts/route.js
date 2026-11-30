// /api/dashboard/host/payouts — money from MM Miles to the host (not what customers paid).
//   GET → { shareRate, summary: { next, upcoming, transferred }, items, transfers, ledgerReady }
// items, newest first:
//   booking  the host's share: "upcoming" (booked, trip not done) → "ready" (trip completed,
//            ready to transfer) → "transferred" (listed in a transfer); "cancelled" earns nothing
//   penalty  a booking the host cancelled (or a car they refused to hand over): 20% of the booking,
//            "pending" until a transfer lists that booking (then "deducted")
//   bonus    ₹500 for a referred host's first completed trip: "ready" → "transferred"
// next = ready shares + ready bonuses − pending penalties (never below zero).
// Without supabase/migrations/20261128_host_panel.sql there are no transfers, penalties or
// bonuses yet (ledgerReady: false): every completed trip reads "ready to transfer".
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, unauthorized } from "@/lib/dashboardServer";
import { CAR_COLUMNS, HOST_SHARE, cancelledBy, carRental, carSummary, hostAccess, hostBookingRows, hostPenalty, hostShare, hostStage, nowFace, settleHostReferrals } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

async function optional(query) {
  const { data, error } = await query;
  if (error) {
    if (notSetUp(error)) return null;
    throw error;
  }
  return data || [];
}

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  try {
    const { host, cars, allowed } = await hostAccess(user, CAR_COLUMNS);
    if (!allowed) return failed("Only hosts can see this.", 403);
    const hostId = host ? String(host.id) : null;

    const rows = await hostBookingRows(host, cars);
    const names = new Map(cars.map((c) => [c.id, carSummary(c).name]));

    let transfers = [];
    let bonuses = [];
    let ledgerReady = false;
    if (hostId) {
      await settleHostReferrals(hostId);
      const [t, r] = await Promise.all([
        optional(db().from("host_payouts").select("*").eq("host_id", hostId).order("paid_at", { ascending: false })),
        optional(db().from("host_referrals").select("*").eq("referrer_host_id", hostId).eq("status", "earned")),
      ]);
      ledgerReady = t !== null;
      transfers = t || [];
      bonuses = r || [];
    }

    // What each transfer covered
    const paidBooking = new Map();
    const paidReferral = new Map();
    for (const t of transfers) {
      for (const id of t.booking_ids || []) paidBooking.set(String(id), t);
      for (const id of t.referral_ids || []) paidReferral.set(String(id), t);
    }

    // Names of referred hosts (first name and initial)
    const referred = new Map();
    if (bonuses.length) {
      const { data } = await db().from("hosts").select("id, full_name").in("id", bonuses.map((b) => b.referred_host_id));
      for (const h of data || []) {
        const [first, ...rest] = String(h.full_name || "").trim().split(/\s+/);
        referred.set(String(h.id), [first, rest.length ? `${rest[rest.length - 1][0]}.` : ""].filter(Boolean).join(" ") || "A host");
      }
    }

    const now = nowFace();
    const items = [];
    for (const b of rows) {
      const status = hostStage(b, now);
      const paid = paidBooking.get(String(b.id));
      items.push({
        kind: "booking",
        id: `b-${b.id}`,
        bookingId: b.id,
        code: b.booking_code || `#${b.id}`,
        car: names.get(b.vehicle_id) || "Your car",
        date: status === "completed" ? b.end_time : b.start_time,
        rental: carRental(b),
        amount: status === "cancelled" ? 0 : hostShare(b),
        status: status === "cancelled" ? "cancelled" : status !== "completed" ? "upcoming" : paid ? "transferred" : "ready",
        cancelledBy: status === "cancelled" ? cancelledBy(b) : null,
        transfer: paid ? { reference: paid.reference || null, paidAt: paid.paid_at } : null,
      });
      // Cancelled by the host: 20% of the booking comes off the next payout
      const penalty = hostPenalty(b);
      if (penalty) {
        items.push({
          kind: "penalty",
          id: `p-${b.id}`,
          bookingId: b.id,
          code: b.booking_code || `#${b.id}`,
          car: names.get(b.vehicle_id) || "Your car",
          date: b.cancelled_at || b.start_time,
          amount: -penalty,
          status: paid ? "deducted" : "pending",
          transfer: paid ? { reference: paid.reference || null, paidAt: paid.paid_at } : null,
        });
      }
    }
    for (const r of bonuses) {
      const paid = paidReferral.get(String(r.id));
      items.push({
        kind: "bonus",
        id: `r-${r.id}`,
        name: referred.get(String(r.referred_host_id)) || "A host",
        date: r.earned_at || r.created_at,
        amount: Number(r.bonus) || 0,
        status: paid ? "transferred" : "ready",
        transfer: paid ? { reference: paid.reference || null, paidAt: paid.paid_at } : null,
      });
    }
    items.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const sum = (f) => items.filter(f).reduce((s, i) => s + i.amount, 0);
    const next = Math.max(0, sum((i) => (i.kind !== "penalty" && i.status === "ready") || (i.kind === "penalty" && i.status === "pending")));
    return NextResponse.json({
      shareRate: HOST_SHARE,
      ledgerReady,
      summary: {
        next,
        upcoming: sum((i) => i.kind === "booking" && i.status === "upcoming"),
        transferred: transfers.reduce((s, t) => s + (Number(t.amount) || 0), 0),
      },
      items,
      transfers: transfers.map((t) => ({ id: t.id, amount: Number(t.amount) || 0, reference: t.reference || null, paidAt: t.paid_at, count: (t.booking_ids || []).length, note: t.note || null })),
    });
  } catch (err) {
    console.error("Host payouts error:", err);
    return failed();
  }
}
