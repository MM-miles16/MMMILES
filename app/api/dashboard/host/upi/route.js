// /api/dashboard/host/upi — where the host wants their payouts: their UPI ID (hosts.upi_id).
// Stored for the team for now; the team makes the transfers.
//   PATCH { upiId } → { upiId }   ("" removes it)
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

// name@bank, as UPI apps show it
const isUpiId = (v) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,255}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(v);

export async function PATCH(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const upiId = String(body.upiId ?? "").trim();
  if (upiId && !isUpiId(upiId)) return failed("Enter a UPI ID like name@okaxis.", 400);

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can do this.", 403);
    if (!("upi_id" in host)) return setUpLater();
    const { error } = await db()
      .from("hosts")
      .update({ upi_id: upiId || null, upi_updated_at: new Date().toISOString() })
      .eq("id", host.id);
    if (error) return notSetUp(error) ? setUpLater() : failed();
    return NextResponse.json({ upiId });
  } catch (err) {
    console.error("Host UPI error:", err);
    return failed();
  }
}
