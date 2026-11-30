// /api/dashboard/admin/referrals — referrals by customers and by hosts, for admins.
//   GET → { users: { ready, joined, rewarded, bonusTotal, inviters: [...], recent: [...] },
//           hosts: { ready, joined, earned, bonusTotal, inviters: [...], recent: [...] } }
// Customers: the inviter gets ₹200 off a booking as soon as a friend joins with their link
// (lib/referrals.js). Hosts: ₹500 in the next payout once the invited host's car finishes its first
// trip (lib/hostServer.js). ready is false until the table exists.
import { NextResponse } from "next/server";
import { db, failed } from "@/lib/dashboardServer";
import { adminUser, fullName, groupBy, optionalRows } from "@/lib/adminServer";
import { REFERRAL_REWARD } from "@/lib/referrals";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const gate = await adminUser(request, "admin-referrals");
  if (gate.error) return gate.error;

  try {
    const [userRefs, hostRefs] = await Promise.all([
      optionalRows(() => db().from("referrals").select("id, referrer_id, referred_id, status, created_at, rewarded_at").order("created_at", { ascending: false })),
      optionalRows(() => db().from("host_referrals").select("*").order("created_at", { ascending: false })),
    ]);

    // Names: customers for user referrals, hosts for host referrals
    const userIds = [...new Set((userRefs || []).flatMap((r) => [r.referrer_id, r.referred_id]).map(String))];
    const hostIds = [...new Set((hostRefs || []).flatMap((r) => [r.referrer_host_id, r.referred_host_id]).map(String))];
    const [cust, hosts] = await Promise.all([
      userIds.length ? db().from("customers").select("user_id, first_name, last_name, phone").in("user_id", userIds) : { data: [] },
      hostIds.length ? db().from("hosts").select("id, full_name, phone").in("id", hostIds) : { data: [] },
    ]);
    const person = new Map((cust.data || []).map((c) => [String(c.user_id), { name: fullName(c) || "Customer", phone: c.phone || null }]));
    const host = new Map((hosts.data || []).map((h) => [String(h.id), { name: h.full_name || "Host", phone: h.phone || null }]));

    const users = (() => {
      const rows = userRefs || [];
      const inviters = [...groupBy(rows, (r) => String(r.referrer_id)).entries()].map(([id, list]) => ({
        id,
        ...(person.get(id) || { name: "Customer", phone: null }),
        friends: list.length,
        rewarded: list.filter((r) => r.status === "rewarded").length,
        earned: list.filter((r) => r.status === "rewarded").length * REFERRAL_REWARD,
        lastAt: list[0]?.created_at || null,
      }));
      inviters.sort((a, b) => b.friends - a.friends);
      const rewarded = rows.filter((r) => r.status === "rewarded").length;
      return {
        ready: userRefs !== null,
        joined: rows.length,
        rewarded,
        bonusTotal: rewarded * REFERRAL_REWARD,
        inviters,
        recent: rows.slice(0, 30).map((r) => ({ id: r.id, friend: person.get(String(r.referred_id))?.name || "A friend", inviter: person.get(String(r.referrer_id))?.name || "Customer", joinedAt: r.created_at, status: r.status })),
      };
    })();

    const hostSide = (() => {
      const rows = hostRefs || [];
      const inviters = [...groupBy(rows, (r) => String(r.referrer_host_id)).entries()].map(([id, list]) => ({
        id,
        ...(host.get(id) || { name: "Host", phone: null }),
        joined: list.length,
        earned: list.filter((r) => r.status === "earned").length,
        bonus: list.filter((r) => r.status === "earned").reduce((s, r) => s + (Number(r.bonus) || 0), 0),
        lastAt: list[0]?.created_at || null,
      }));
      inviters.sort((a, b) => b.joined - a.joined);
      const earned = rows.filter((r) => r.status === "earned");
      return {
        ready: hostRefs !== null,
        joined: rows.length,
        earned: earned.length,
        bonusTotal: earned.reduce((s, r) => s + (Number(r.bonus) || 0), 0),
        inviters,
        recent: rows.slice(0, 30).map((r) => ({ id: r.id, host: host.get(String(r.referred_host_id))?.name || "A host", inviter: host.get(String(r.referrer_host_id))?.name || "Host", joinedAt: r.created_at, status: r.status })),
      };
    })();

    return NextResponse.json({ users, hosts: hostSide });
  } catch (err) {
    console.error("Admin referrals error:", err);
    return failed();
  }
}
