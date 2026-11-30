// /api/dashboard/admin/docs/photo — a photo of one car paper (RC, insurance, PUC, permit, fitness),
// taken or uploaded by the team in Admin → Documents.
//   POST multipart: carId, kind, photo → { path, url }
// Saved in the private "host-cars" bucket under docs/<car id>/; the paper is then saved with this
// path (PUT /api/dashboard/admin/docs). url is a link that works for an hour, for the preview.
import crypto from "crypto";
import { NextResponse } from "next/server";
import { db, failed } from "@/lib/dashboardServer";
import { CAR_BUCKET } from "@/lib/hostCars";
import { adminUser } from "@/lib/adminServer";

export const dynamic = "force-dynamic";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const KINDS = ["rc", "insurance", "puc", "permit", "fitness"];
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request) {
  const gate = await adminUser(request, "admin-docs");
  if (gate.error) return gate.error;
  let form;
  try {
    form = await request.formData();
  } catch {
    return failed("Please try again.", 400);
  }
  const carId = String(form.get("carId") || "").replace(/[^0-9a-zA-Z-]/g, "");
  const kind = String(form.get("kind") || "");
  const file = form.get("photo");
  if (!carId || !KINDS.includes(kind)) return failed("Choose the car and the paper.", 400);
  if (!file || typeof file !== "object" || !file.size) return failed("Choose a photo.", 400);
  if (!TYPES[file.type]) return failed("Photos must be JPG, PNG or WebP.", 400);
  if (file.size > MAX_BYTES) return failed("The photo must be under 5 MB.", 400);
  try {
    const path = `docs/${carId}/${kind}-${crypto.randomUUID()}.${TYPES[file.type]}`;
    const { error } = await db().storage.from(CAR_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
    if (error) return failed(/bucket not found/i.test(error.message || "") ? "Photo storage isn't switched on yet: run supabase/migrations/20261128_host_panel.sql first." : "The photo didn't upload. Please try again.", /bucket not found/i.test(error.message || "") ? 409 : 500);
    const { data } = await db().storage.from(CAR_BUCKET).createSignedUrl(path, 3600);
    return NextResponse.json({ path, url: data?.signedUrl || null });
  } catch (err) {
    console.error("Admin doc photo error:", err);
    return failed();
  }
}
