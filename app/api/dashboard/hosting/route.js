// /api/dashboard/hosting — the signed-in user's hosting settings (hosts are matched by phone, as in
// /api/host/register).
//   GET   → { isHost: false } or { isHost: true, name, cars, homeDelivery }
//           (setup: true when hosts.home_delivery doesn't exist yet: supabase/migrations/20261119_home_delivery.sql)
//   PATCH { homeDelivery: boolean } → { homeDelivery }
// Home delivery: customers can choose it on this host's cars and pay the host directly
// (₹500 for the first 5 km, then ₹25 per extra km). Pick-up from the host is always offered.
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, unauthorized } from "@/lib/dashboardServer";
import { findHost as findHostRow } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

// Same host lookup as the Host panel (the number may be saved with or without 91)
async function findHost(user) {
  try {
    const { host, deliverySetup } = await findHostRow(user);
    return { data: host, setup: deliverySetup, error: null };
  } catch (error) {
    return { data: null, setup: false, error };
  }
}

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  const res = await findHost(user);
  const setup = res.setup;
  if (res.error) return failed();
  if (!res.data) return NextResponse.json({ isHost: false });

  const { count } = await db().from("vehicles").select("id", { count: "exact", head: true }).eq("host_id", res.data.id);
  return NextResponse.json({
    isHost: true,
    name: res.data.full_name || "",
    cars: count || 0,
    homeDelivery: res.data.home_delivery === true,
    ...(setup ? { setup: true } : {}),
  });
}

export async function PATCH(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (typeof body.homeDelivery !== "boolean") return failed("Please choose on or off.", 400);

  const host = await findHost(user);
  if (host.error) return failed();
  if (!host.data) return failed("Only hosts can change this.", 403);

  const { error } = await db().from("hosts").update({ home_delivery: body.homeDelivery }).eq("id", host.data.id);
  if (error) return notSetUp(error) ? NextResponse.json({ setup: true }) : failed();
  return NextResponse.json({ homeDelivery: body.homeDelivery });
}
