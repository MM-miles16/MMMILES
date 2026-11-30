// /api/dashboard/host/cars/photos — one photo for a car the host is adding (one per request, so each
// upload stays small).
//   POST multipart: ref (the new car's id, made in the browser), kind: car | rc | insurance, photo
//   → { path }
// Saved in the private "host-cars" bucket under <host id>/<ref>/; the car's form then sends the
// paths with the details (/api/dashboard/host/cars).
import crypto from "crypto";
import { NextResponse } from "next/server";
import { currentUser, db, failed, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { CAR_BUCKET, MAX_CAR_PHOTOS, isRef } from "@/lib/hostCars";
import { hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const KINDS = ["car", "rc", "insurance"];
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  let form;
  try {
    form = await request.formData();
  } catch {
    return failed("Please try again.", 400);
  }
  const ref = String(form.get("ref") || "");
  const kind = String(form.get("kind") || "car");
  const file = form.get("photo");
  if (!isRef(ref) || !KINDS.includes(kind)) return failed("Please try again.", 400);
  if (!file || typeof file !== "object" || !file.size) return failed("Choose a photo.", 400);
  if (!TYPES[file.type]) return failed("Photos must be JPG, PNG or WebP.", 400);
  if (file.size > MAX_BYTES) return failed("Each photo must be under 5 MB.", 400);

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can add cars.", 403);

    const folder = `${host.id}/${ref}`;
    const { data: existing, error: listError } = await db().storage.from(CAR_BUCKET).list(folder, { limit: 50 });
    if (listError) return /not found/i.test(listError.message || "") ? setUpLater() : failed();
    if ((existing || []).length >= MAX_CAR_PHOTOS + 4) return failed("That's the most photos one car can have.", 400);

    const path = `${folder}/${kind}-${crypto.randomUUID()}.${TYPES[file.type]}`;
    const { error } = await db().storage.from(CAR_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
    if (error) return /bucket not found/i.test(error.message || "") ? setUpLater() : failed();
    return NextResponse.json({ path });
  } catch (err) {
    console.error("Host car photo error:", err);
    return failed();
  }
}
