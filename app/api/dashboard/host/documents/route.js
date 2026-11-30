// /api/dashboard/host/documents — the host's own documents (verified on DigiLocker at
// registration) and each car's papers (number plate, RC, insurance, PUC…), read-only. The team adds
// and updates car papers; personal ID numbers are only ever sent masked.
//   GET → { person: { name, idName, verifiedAt, aadhaar, pan, licence } | null,
//           cars: [{ id, name, plate, image, docs: [{ kind, number, validUntil, verified, state }] }],
//           carDocsReady }
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, unauthorized } from "@/lib/dashboardServer";
import { CAR_COLUMNS, carSummary, hostAccess, nowFace, phoneVariants } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const real = (v) => typeof v === "string" && v.length > 3 && v !== "VERIFIED_PAN" && v !== "VERIFIED_DL";
const digits = (v) => String(v || "").replace(/\D/g, "");
const aadhaarMask = (v) => (digits(v).length >= 4 ? `XXXX XXXX ${digits(v).slice(-4)}` : null);
const panMask = (v) => (real(v) ? `XXXXXX${String(v).slice(-4).toUpperCase()}` : null);
const licenceMask = (v) => {
  const s = String(v || "").replace(/[\s-]/g, "").toUpperCase();
  return real(v) && s.length > 8 ? `${s.slice(0, 4)}${"X".repeat(s.length - 8)}${s.slice(-4)}` : null;
};

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  try {
    const { host, cars, allowed } = await hostAccess(user, CAR_COLUMNS);
    if (!allowed) return failed("Only hosts can see this.", 403);

    const { data: kycRows } = await db()
      .from("host_kyc_verifications")
      .select("declared_name, aadhaar_name, masked_aadhaar, pan_number, driving_licence, verified_at")
      .in("phone", phoneVariants(user.phone_number || user.phone))
      .limit(1);
    const kyc = kycRows?.[0] || null;

    let docs = [];
    let carDocsReady = true;
    if (cars.length) {
      const { data, error } = await db().from("vehicle_documents").select("*").in("vehicle_id", cars.map((c) => String(c.id)));
      if (error) {
        if (!notSetUp(error)) throw error;
        carDocsReady = false;
      }
      docs = data || [];
    }

    const today = new Date(nowFace()).toISOString().slice(0, 10);
    const soon = new Date(nowFace() + 30 * 864e5).toISOString().slice(0, 10);
    const state = (until) => (!until ? null : until < today ? "expired" : until <= soon ? "expiring" : "valid");

    return NextResponse.json({
      person: kyc
        ? {
            name: kyc.declared_name || host?.full_name || "",
            idName: kyc.aadhaar_name || null,
            verifiedAt: kyc.verified_at || null,
            aadhaar: aadhaarMask(kyc.masked_aadhaar),
            pan: panMask(kyc.pan_number),
            licence: licenceMask(kyc.driving_licence),
          }
        : null,
      carDocsReady,
      cars: cars.map((c) => {
        const s = carSummary(c);
        const mine = docs.filter((d) => String(d.vehicle_id) === String(c.id));
        return {
          id: s.id,
          name: s.name,
          plate: s.plate,
          image: s.image,
          docs: mine.map((d) => ({ kind: d.kind, number: d.number || null, validUntil: d.valid_until || null, verified: d.verified === true, state: state(d.valid_until) })),
        };
      }),
    });
  } catch (err) {
    console.error("Host documents error:", err);
    return failed();
  }
}
