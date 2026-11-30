// /api/dashboard/host/complaints — the host reports a problem with a booking (damage, behaviour,
// late return, fuel, cleanliness, fines…), with up to 4 photos.
//   GET  → { complaints: [{ id, bookingId, category, details, photos: [signed url], status, teamNote, createdAt }] }
//   POST multipart: bookingId, category, details, photos (files) → { complaint }
// Photos go to the private "host-complaints" bucket and are only shown through links that expire
// after an hour. Only for bookings on the host's cars that have started.
import crypto from "crypto";
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { hostAccess, hostStage, nowFace } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const BUCKET = "host-complaints";
const CATEGORIES = ["damage", "behaviour", "late_return", "fuel", "cleanliness", "fine", "other"];
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_PHOTOS = 4;
const MAX_BYTES = 5 * 1024 * 1024;

async function withLinks(rows) {
  const paths = [...new Set(rows.flatMap((r) => r.photos || []))];
  const links = new Map();
  if (paths.length) {
    const { data } = await db().storage.from(BUCKET).createSignedUrls(paths, 3600);
    for (const x of data || []) if (x.signedUrl) links.set(x.path, x.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id,
    bookingId: r.booking_id,
    carId: r.vehicle_id,
    category: r.category,
    details: r.details,
    photos: (r.photos || []).map((p) => links.get(p)).filter(Boolean),
    status: r.status,
    teamNote: r.team_note || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed) return failed("Only hosts can see this.", 403);
    if (!host) return NextResponse.json({ complaints: [] });
    const { data, error } = await db().from("host_complaints").select("*").eq("host_id", String(host.id)).order("created_at", { ascending: false }).limit(100);
    if (error) return notSetUp(error) ? setUpLater({ complaints: [] }) : failed();
    return NextResponse.json({ complaints: await withLinks(data || []) });
  } catch (err) {
    console.error("Host complaints error:", err);
    return failed();
  }
}

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  let form;
  try {
    form = await request.formData();
  } catch {
    return failed("Please try again.", 400);
  }
  const category = String(form.get("category") || "");
  const details = String(form.get("details") || "").trim().slice(0, 1500);
  const bookingId = String(form.get("bookingId") || "");
  const files = form.getAll("photos").filter((f) => f && typeof f === "object" && f.size > 0);
  if (!CATEGORIES.includes(category)) return failed("Choose what the problem is.", 400);
  if (details.length < 10) return failed("Tell us a little more about what happened.", 400);
  if (files.length > MAX_PHOTOS) return failed(`Add up to ${MAX_PHOTOS} photos.`, 400);
  for (const f of files) {
    if (!TYPES[f.type]) return failed("Photos must be JPG, PNG or WebP.", 400);
    if (f.size > MAX_BYTES) return failed("Each photo must be under 5 MB.", 400);
  }

  try {
    const { host, cars, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can do this.", 403);

    const { data: b, error: bError } = await db().from("bookings").select("*").eq("id", bookingId).maybeSingle();
    if (bError) throw bError;
    const mine = b && (String(b.host_id) === String(host.id) || cars.some((c) => String(c.id) === String(b.vehicle_id)));
    if (!mine) return failed("We couldn't find this booking.", 404);
    const status = hostStage(b, nowFace());
    if (status !== "onTrip" && status !== "completed") return failed("You can report a problem once the trip has started.", 409);

    // Photos first, so a complaint is never saved pointing at files that aren't there
    const photos = [];
    for (const f of files) {
      const path = `${host.id}/${b.id}-${crypto.randomUUID()}.${TYPES[f.type]}`;
      const { error } = await db().storage.from(BUCKET).upload(path, Buffer.from(await f.arrayBuffer()), { contentType: f.type, upsert: false });
      if (error) {
        if (/bucket not found/i.test(error.message || "")) return setUpLater();
        throw error;
      }
      photos.push(path);
    }

    const { data, error } = await db()
      .from("host_complaints")
      .insert({ host_id: String(host.id), booking_id: String(b.id), vehicle_id: b.vehicle_id != null ? String(b.vehicle_id) : null, category, details, photos })
      .select("*")
      .single();
    if (error) {
      if (photos.length) await db().storage.from(BUCKET).remove(photos);
      return notSetUp(error) ? setUpLater() : failed();
    }
    const [complaint] = await withLinks([data]);
    return NextResponse.json({ complaint });
  } catch (err) {
    console.error("Host complaint error:", err);
    return failed();
  }
}
