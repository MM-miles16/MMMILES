// /api/dashboard/host/referrals — "Refer a host": the host's invite code and the hosts who joined
// with it. ₹500 goes into the next payout once the new host's car finishes its first trip.
//   GET → { code, bonus, earned, referrals: [{ id, name, joinedAt, stage }] }
//   stage: joined → listed (their car is on MM Miles) → earned (first trip done) → paid
//   { setup: true } until supabase/migrations/20261128_host_panel.sql is applied
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { HOST_REFERRAL_BONUS, ensureHostCode, hostAccess, settleHostReferrals } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const shortName = (full) => {
  const [first, ...rest] = String(full || "").trim().split(/\s+/);
  return [first, rest.length ? `${rest[rest.length - 1][0]}.` : ""].filter(Boolean).join(" ") || "A host";
};

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed) return failed("Only hosts can see this.", 403);
    if (!host) return NextResponse.json({ code: null, bonus: HOST_REFERRAL_BONUS, earned: 0, referrals: [] });

    const code = await ensureHostCode(host);
    if (!code) return setUpLater();
    await settleHostReferrals(host.id);

    const { data: rows, error } = await db().from("host_referrals").select("*").eq("referrer_host_id", String(host.id)).order("created_at", { ascending: false });
    if (error) return notSetUp(error) ? setUpLater() : failed();
    const list = rows || [];

    const ids = list.map((r) => r.referred_host_id);
    const [hosts, cars, payouts] = ids.length
      ? await Promise.all([
          db().from("hosts").select("id, full_name").in("id", ids),
          db().from("vehicles").select("host_id").in("host_id", ids),
          db().from("host_payouts").select("referral_ids").eq("host_id", String(host.id)),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];
    const names = new Map((hosts.data || []).map((h) => [String(h.id), shortName(h.full_name)]));
    const listed = new Set((cars.data || []).map((v) => String(v.host_id)));
    const paid = new Set((payouts.data || []).flatMap((p) => (p.referral_ids || []).map(String)));

    const referrals = list.map((r) => ({
      id: r.id,
      name: names.get(String(r.referred_host_id)) || "A host",
      joinedAt: r.created_at,
      bonus: Number(r.bonus) || HOST_REFERRAL_BONUS,
      stage: paid.has(String(r.id)) ? "paid" : r.status === "earned" ? "earned" : listed.has(String(r.referred_host_id)) ? "listed" : "joined",
    }));

    return NextResponse.json({
      code,
      bonus: HOST_REFERRAL_BONUS,
      earned: referrals.filter((r) => r.stage === "earned" || r.stage === "paid").reduce((s, r) => s + r.bonus, 0),
      referrals,
    });
  } catch (err) {
    console.error("Host referrals error:", err);
    return failed();
  }
}
