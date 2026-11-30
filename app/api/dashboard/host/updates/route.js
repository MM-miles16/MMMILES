// /api/dashboard/host/updates — announcements from the MM Miles team for hosts (host_announcements,
// live ones, pinned first). Until the team posts any (or the table exists), the standing host
// notes below are shown: they repeat the hosting rules, nothing new.
//   GET → { updates: [{ id, title, body, tone: info | tip | important, pinned, date }] }
import { NextResponse } from "next/server";
import { currentUser, db, failed, unauthorized } from "@/lib/dashboardServer";
import { HOST_REFERRAL_BONUS, hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const STANDING = [
  {
    id: "keep-bookings",
    tone: "important",
    pinned: true,
    title: "Keep every booking",
    body: "Hosts who don't cancel get more push from our team. Cancelling needs the team's approval, and if you cancel a booking or don't hand over the car, 20% of that booking comes off your next payout.",
  },
  {
    id: "refer",
    tone: "tip",
    pinned: false,
    title: `Refer a host, earn ₹${HOST_REFERRAL_BONUS}`,
    body: `Share your link from Refer a host. When the host you invite lists their car and it finishes its first trip, ₹${HOST_REFERRAL_BONUS} is added to your next payout.`,
  },
  {
    id: "pause",
    tone: "tip",
    pinned: false,
    title: "Pause your car when you need it",
    body: "Using the car yourself or sending it for service? Pause it for those dates in Pauses. Dates that are already booked need the team's approval.",
  },
  {
    id: "documents",
    tone: "info",
    pinned: false,
    title: "Check documents at every handover",
    body: "Before you hand over the keys, check the customer's original driving licence and Aadhaar, or that their licence is verified on DigiLocker.",
  },
];

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  try {
    const { allowed } = await hostAccess(user);
    if (!allowed) return failed("Only hosts can see this.", 403);

    const now = new Date().toISOString();
    const { data, error } = await db()
      .from("host_announcements")
      .select("*")
      .lte("starts_at", now)
      .or(`ends_at.is.null,ends_at.gt.${now}`)
      .order("pinned", { ascending: false })
      .order("starts_at", { ascending: false })
      .limit(30);
    const posted = error ? [] : (data || []).map((a) => ({ id: a.id, title: a.title, body: a.body, tone: a.tone, pinned: a.pinned, date: a.starts_at }));
    return NextResponse.json({ updates: posted.length ? posted : STANDING.map((u) => ({ ...u, date: null })) });
  } catch (err) {
    console.error("Host updates error:", err);
    return failed();
  }
}
