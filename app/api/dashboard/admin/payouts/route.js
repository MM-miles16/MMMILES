// /api/dashboard/admin/payouts — paying hosts, for admins and finance.
//   GET → { ledgerReady, week: { start, end }, summary: { due, hostsWaiting, paidThisWeek, paidAllTime },
//           hosts: [{ id, name, phone, upiId, city, trips, shares, bonuses, deductions, due, upcoming, lastPaidAt }],
//           history: [{ id, host, amount, reference, paidAt, trips, note }] }
//   POST { hostId, reference, note } → { payout }   records a transfer made to the host (UPI / bank)
// What a host is owed is worked out exactly like their own Payouts page (lib/hostServer.js): 80% of
// the rental of every completed trip not yet paid, plus ₹500 host referral bonuses not yet paid,
// minus 20% of every booking the host cancelled that hasn't been deducted yet. A transfer lists the
// trips, deductions and bonuses it settles, so nothing is paid twice.
import { NextResponse } from "next/server";
import { db, failed } from "@/lib/dashboardServer";
import { adminUser, bookingHost, cityOf, hostPenalty, hostShare, hostStage, loadCore, nowFace, optionalRows } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

const IST_MS = 330 * 60000;

async function ledger() {
  const [{ vehicles, hosts, bookings }, payouts, bonuses] = await Promise.all([
    loadCore(),
    optionalRows(() => db().from("host_payouts").select("*").order("paid_at", { ascending: false })),
    optionalRows(() => db().from("host_referrals").select("*").eq("status", "earned")),
  ]);
  const carsById = new Map(vehicles.map((v) => [String(v.id), v]));
  const paidBooking = new Set((payouts || []).flatMap((p) => (p.booking_ids || []).map(String)));
  const paidReferral = new Set((payouts || []).flatMap((p) => (p.referral_ids || []).map(String)));
  const now = nowFace();

  const owed = new Map(); // host id → running totals
  const forHost = (id) => {
    if (!owed.has(id)) owed.set(id, { trips: 0, shares: 0, bonuses: 0, deductions: 0, upcoming: 0, bookingIds: [], referralIds: [] });
    return owed.get(id);
  };
  for (const b of bookings) {
    const id = bookingHost(b, carsById);
    if (!id || paidBooking.has(String(b.id))) continue;
    const stage = hostStage(b, now);
    const o = forHost(id);
    if (stage === "completed") {
      o.trips += 1;
      o.shares += hostShare(b);
      o.bookingIds.push(String(b.id));
    } else if (stage === "upcoming" || stage === "onTrip") {
      o.upcoming += hostShare(b);
    }
    const penalty = hostPenalty(b);
    if (penalty) {
      o.deductions += penalty;
      o.bookingIds.push(String(b.id));
    }
  }
  for (const r of bonuses || []) {
    if (paidReferral.has(String(r.id))) continue;
    const o = forHost(String(r.referrer_host_id));
    o.bonuses += Number(r.bonus) || 0;
    o.referralIds.push(r.id);
  }
  return { hosts, vehicles, payouts, owed, ledgerReady: payouts !== null };
}

// Monday 00:00 to Sunday 23:59 of this week, Indian time (as real timestamps)
function thisWeek() {
  const face = new Date(nowFace());
  const dow = (face.getUTCDay() + 6) % 7; // Monday = 0
  const startFace = Date.UTC(face.getUTCFullYear(), face.getUTCMonth(), face.getUTCDate() - dow);
  return { start: startFace - IST_MS, end: startFace - IST_MS + 7 * 864e5 - 1 };
}

export async function GET(request) {
  const gate = await adminUser(request, "admin-payouts");
  if (gate.error) return gate.error;

  try {
    const { hosts, vehicles, payouts, owed, ledgerReady } = await ledger();
    const hostCity = new Map();
    for (const v of vehicles) if (v.host_id && !hostCity.has(String(v.host_id))) hostCity.set(String(v.host_id), cityOf(v.city) || v.city || null);
    const lastPaid = new Map();
    for (const p of payouts || []) if (!lastPaid.has(String(p.host_id))) lastPaid.set(String(p.host_id), p.paid_at);

    const list = hosts
      .map((h) => {
        const o = owed.get(String(h.id)) || { trips: 0, shares: 0, bonuses: 0, deductions: 0, upcoming: 0 };
        return {
          id: h.id,
          name: h.full_name || "Host",
          phone: h.phone || null,
          upiId: h.upi_id || null,
          city: hostCity.get(String(h.id)) || null,
          trips: o.trips,
          shares: o.shares,
          bonuses: o.bonuses,
          deductions: o.deductions,
          due: Math.max(0, o.shares + o.bonuses - o.deductions),
          upcoming: o.upcoming,
          lastPaidAt: lastPaid.get(String(h.id)) || null,
        };
      })
      .filter((h) => h.due > 0 || h.deductions > 0 || h.upcoming > 0)
      .sort((a, b) => b.due - a.due);

    const week = thisWeek();
    const names = new Map(hosts.map((h) => [String(h.id), h.full_name || "Host"]));
    const history = (payouts || []).map((p) => ({
      id: p.id,
      hostId: p.host_id,
      host: names.get(String(p.host_id)) || "Host",
      amount: Number(p.amount) || 0,
      reference: p.reference || null,
      paidAt: p.paid_at,
      trips: (p.booking_ids || []).length,
      note: p.note || null,
    }));
    const inWeek = (p) => {
      const t = new Date(p.paidAt).getTime();
      return t >= week.start && t <= week.end;
    };

    return NextResponse.json({
      ledgerReady,
      week: { start: new Date(week.start).toISOString(), end: new Date(week.end).toISOString() },
      summary: {
        due: list.reduce((s, h) => s + h.due, 0),
        hostsWaiting: list.filter((h) => h.due > 0).length,
        paidThisWeek: history.filter(inWeek).reduce((s, p) => s + p.amount, 0),
        paidAllTime: history.reduce((s, p) => s + p.amount, 0),
      },
      hosts: list,
      history,
    });
  } catch (err) {
    console.error("Admin payouts error:", err);
    return failed();
  }
}

export async function POST(request) {
  const gate = await adminUser(request, "admin-payouts");
  if (gate.error) return gate.error;
  let body;
  try {
    body = await request.json();
  } catch {
    return failed("Something was missing. Please try again.", 400);
  }
  const hostId = String(body?.hostId ?? "");
  const reference = String(body?.reference || "").trim().slice(0, 60);
  const note = String(body?.note || "").trim().slice(0, 300);
  if (!hostId) return failed("Choose a host.", 400);
  if (reference.length < 4) return failed("Enter the UPI or bank reference (UTR) of the transfer.", 400);

  try {
    const { owed, ledgerReady } = await ledger();
    if (!ledgerReady) return failed("Payouts aren't switched on yet: the host panel database update hasn't been applied.", 409);
    const o = owed.get(hostId);
    const due = o ? o.shares + o.bonuses - o.deductions : 0;
    if (!o || due <= 0) return failed("Nothing is due to this host right now.", 409);

    const row = {
      host_id: hostId,
      amount: due,
      reference,
      booking_ids: [...new Set(o.bookingIds)],
      referral_ids: o.referralIds,
      note: [note, `Recorded by ${gate.who}`].filter(Boolean).join(". "),
      paid_at: new Date().toISOString(),
    };
    const { data, error } = await db().from("host_payouts").insert(row).select("*").single();
    if (error) throw error;
    return NextResponse.json({ payout: { id: data.id, amount: Number(data.amount) || 0, reference: data.reference, paidAt: data.paid_at, trips: (data.booking_ids || []).length } });
  } catch (err) {
    console.error("Admin payout error:", err);
    return failed();
  }
}
