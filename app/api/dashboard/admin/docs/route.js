// /api/dashboard/admin/docs — car papers and host ID checks, for admins.
//   GET → { carDocsReady, cars: [{ id, name, plate, city, image, host, docs: { rc|insurance|puc|permit|fitness:
//                                   { number, validUntil, verified, state } } }],
//           hosts: [{ id, name, phone, kyc: { idName, verifiedAt, aadhaar, pan, licence } | null }] }
//   PUT { carId, kind, number, validUntil, verified, photo } → { doc }   adds or updates one car paper.
//       photo: a path from POST /api/dashboard/admin/docs/photo; a paper needs a photo (a new one, or
//       the one it already has). Each paper's photo comes back as a link that works for an hour.
// state: "valid" | "expiring" (within 30 days) | "expired" | null (no date). Host ID numbers are only
// ever sent masked (as in the Host panel); they were checked on DigiLocker at host registration.
import { NextResponse } from "next/server";
import { db, failed, notSetUp } from "@/lib/dashboardServer";
import { carSummary, phoneVariants } from "@/lib/hostServer";
import { adminUser, allRows, cityOf, groupBy, loadCore, nowFace, optionalRows } from "@/lib/adminServer";
import { CAR_BUCKET } from "@/lib/hostCars";
import { last10 } from "@/lib/staffRoles";

export const dynamic = "force-dynamic";

const KINDS = ["rc", "insurance", "puc", "permit", "fitness"];
const real = (v) => typeof v === "string" && v.length > 3 && v !== "VERIFIED_PAN" && v !== "VERIFIED_DL";
const digits = (v) => String(v || "").replace(/\D/g, "");
const aadhaarMask = (v) => (digits(v).length >= 4 ? `XXXX XXXX ${digits(v).slice(-4)}` : null);
const panMask = (v) => (real(v) ? `XXXXXX${String(v).slice(-4).toUpperCase()}` : null);
const licenceMask = (v) => {
  const s = String(v || "").replace(/[\s-]/g, "").toUpperCase();
  return real(v) && s.length > 8 ? `${s.slice(0, 4)}${"X".repeat(s.length - 8)}${s.slice(-4)}` : null;
};

function stateOf(until) {
  if (!until) return null;
  const today = new Date(nowFace()).toISOString().slice(0, 10);
  const soon = new Date(nowFace() + 30 * 864e5).toISOString().slice(0, 10);
  return until < today ? "expired" : until <= soon ? "expiring" : "valid";
}

const docOut = (d, links = new Map()) => ({ number: d.number || null, validUntil: d.valid_until || null, verified: d.verified === true, state: stateOf(d.valid_until), photo: d.photo ? links.get(d.photo) || null : null });

// Links that work for an hour, for paper photos in the private bucket
async function photoLinks(paths) {
  const links = new Map();
  const list = [...new Set(paths.filter(Boolean))];
  if (!list.length) return links;
  const { data } = await db().storage.from(CAR_BUCKET).createSignedUrls(list, 3600);
  for (const x of data || []) if (x.signedUrl) links.set(x.path, x.signedUrl);
  return links;
}

export async function GET(request) {
  const gate = await adminUser(request, "admin-docs");
  if (gate.error) return gate.error;

  try {
    const [{ vehicles, hosts }, docs, kyc] = await Promise.all([
      loadCore(),
      optionalRows(() => db().from("vehicle_documents").select("*").order("id")),
      allRows(() => db().from("host_kyc_verifications").select("phone, declared_name, aadhaar_name, masked_aadhaar, pan_number, driving_licence, verified_at").order("verified_at")).catch((err) => {
        if (notSetUp(err)) return [];
        throw err;
      }),
    ]);
    const hostsById = new Map(hosts.map((h) => [String(h.id), h]));
    const docsByCar = groupBy(docs || [], (d) => String(d.vehicle_id));
    const links = await photoLinks((docs || []).map((d) => d.photo));
    const kycByPhone = new Map();
    for (const k of kyc) kycByPhone.set(last10(k.phone), k); // the latest check wins

    const cars = vehicles.map((v) => {
      const s = carSummary(v);
      const h = hostsById.get(String(v.host_id));
      const mine = docsByCar.get(String(v.id)) || [];
      return {
        id: s.id,
        name: s.name,
        plate: s.plate,
        city: cityOf(v.city) || v.city || null,
        image: s.image,
        live: s.live,
        host: h ? { id: h.id, name: h.full_name || "Host" } : null,
        docs: Object.fromEntries(KINDS.map((k) => [k, mine.find((d) => d.kind === k) ? docOut(mine.find((d) => d.kind === k), links) : null])),
      };
    });

    const hostList = hosts.map((h) => {
      const k = phoneVariants(h.phone).map(last10).map((p) => kycByPhone.get(p)).find(Boolean);
      return {
        id: h.id,
        name: h.full_name || "Host",
        phone: h.phone || null,
        verified: h.verified === true,
        kyc: k ? { idName: k.aadhaar_name || k.declared_name || null, verifiedAt: k.verified_at || null, aadhaar: aadhaarMask(k.masked_aadhaar), pan: panMask(k.pan_number), licence: licenceMask(k.driving_licence) } : null,
      };
    });

    return NextResponse.json({ carDocsReady: docs !== null, cars, hosts: hostList });
  } catch (err) {
    console.error("Admin docs error:", err);
    return failed();
  }
}

export async function PUT(request) {
  const gate = await adminUser(request, "admin-docs");
  if (gate.error) return gate.error;
  let body;
  try {
    body = await request.json();
  } catch {
    return failed("Something was missing. Please try again.", 400);
  }
  const carId = String(body?.carId ?? "");
  const kind = String(body?.kind || "");
  const number = String(body?.number || "").trim().toUpperCase().slice(0, 40) || null;
  const validUntil = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.validUntil || "")) ? body.validUntil : null;
  if (!carId || !KINDS.includes(kind)) return failed("Choose the car and the paper.", 400);
  if (!number && !validUntil) return failed("Enter the number or the valid-until date.", 400);
  const photo = body?.photo ? String(body.photo) : null;
  if (photo && !photo.startsWith(`docs/${carId.replace(/[^0-9a-zA-Z-]/g, "")}/${kind}-`)) return failed("Please add the photo again.", 400);

  try {
    // a paper needs a photo: the new one, or the one it already has
    const { data: before, error: readError } = await db().from("vehicle_documents").select("photo").eq("vehicle_id", carId).eq("kind", kind).maybeSingle();
    if (readError && notSetUp(readError)) return failed("Car papers aren't switched on yet: the host panel database update hasn't been applied.", 409);
    if (!photo && !before?.photo) return failed("Add a photo of the paper.", 400);
    const { data, error } = await db()
      .from("vehicle_documents")
      .upsert({ vehicle_id: carId, kind, number, valid_until: validUntil, verified: body?.verified === true, photo: photo || before.photo, updated_at: new Date().toISOString() }, { onConflict: "vehicle_id,kind" })
      .select("*")
      .single();
    if (error) {
      if (notSetUp(error)) return failed("Car papers aren't switched on yet: the host panel database update hasn't been applied.", 409);
      throw error;
    }
    return NextResponse.json({ doc: { kind, ...docOut(data, await photoLinks([data.photo])) } });
  } catch (err) {
    console.error("Admin doc save error:", err);
    return failed();
  }
}
