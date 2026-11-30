// Cars a host adds from the Host panel (server only). The host sends the details, photos and papers;
// an admin or manager checks them, sets the price and lists the car (host_car_submissions,
// supabase/migrations/20261128_host_panel.sql). Photos and papers live in the private "host-cars"
// bucket under <host id>/<submission ref>/ and are only shown through links that expire.
import { db } from "./dashboardServer";

export const CAR_BUCKET = "host-cars";
export const MAX_CAR_PHOTOS = 8;
export const MIN_CAR_PHOTOS = 3;

export const FUELS = ["Petrol", "Diesel", "CNG", "Electric"];
export const TRANSMISSIONS = ["Manual", "Automatic"];
export const CAR_TYPES = ["Hatchback", "Sedan", "Compact SUV", "SUV", "MUV"];
export const CAR_CITIES = ["Chennai", "Bengaluru"];

// "tn 09 ab-1234" → "TN09AB1234"; null unless it looks like an Indian number plate (or BH series)
export function normalizePlate(value) {
  const s = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(s) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(s)) return s;
  return null;
}

// "TN09AB1234" → "TN 09 AB 1234"
export function prettyPlate(plate) {
  const m = String(plate || "").match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/);
  return m ? [m[1], m[2].padStart(2, "0"), m[3], m[4]].filter(Boolean).join(" ") : plate;
}

export const isRef = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || ""));

// What the panel shows for each submission, with photo links that work for an hour
export async function submissionSummaries(rows) {
  const paths = [...new Set(rows.flatMap((r) => [...(r.photos || []), ...Object.values(r.doc_photos || {})]).filter(Boolean))];
  const links = new Map();
  if (paths.length) {
    const { data } = await db().storage.from(CAR_BUCKET).createSignedUrls(paths, 3600);
    for (const x of data || []) if (x.signedUrl) links.set(x.path, x.signedUrl);
  }
  return rows.map((r) => {
    const d = r.details || {};
    return {
      id: r.id,
      ref: r.ref,
      status: r.status,
      plate: prettyPlate(r.registration_number),
      name: `${d.make || ""} ${d.model || ""}`.trim() || "Your car",
      details: d,
      photos: (r.photos || []).map((path) => ({ path, url: links.get(path) || null })),
      docPhotos: Object.fromEntries(Object.entries(r.doc_photos || {}).map(([k, path]) => [k, { path, url: links.get(path) || null }])),
      teamNote: r.team_note || null,
      vehicleId: r.vehicle_id || null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}
