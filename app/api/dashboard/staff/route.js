// /api/dashboard/staff — what the signed-in number can open in the Admin panel (lib/staff.js), so the
// dashboard knows whether to offer the Admin view and which sections to list. Every admin API checks
// it again on the server.
//   GET → { roles: ["manager", …], sections: ["admin", "admin-approvals", …], owner }
import { NextResponse } from "next/server";
import { currentUser, failed, unauthorized } from "@/lib/dashboardServer";
import { staffAccess } from "@/lib/staff";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  try {
    const { roles, sections, owner } = await staffAccess(user.phone_number || user.phone);
    return NextResponse.json({ roles, sections, owner });
  } catch (err) {
    console.error("Staff access error:", err);
    return failed();
  }
}
