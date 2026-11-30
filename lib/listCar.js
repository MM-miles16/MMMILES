// Put an approved car on MM Miles (server only). When an admin or manager approves a car a host
// added (host_car_submissions), it goes live straight away (user, 2026-11-30):
//   - a vehicles row with the host's details and the daily price the team set, live, code
//     HOST<host id>-<NNN> like every other car (vehicle_code);
//   - its photos copied from the private "host-cars" bucket into the public "car-images" bucket as
//     <code>-main.webp, -side, -rear, -front, -interior, then -6, -7… (vehicle_images rows, the first
//     is the cover);
//   - its RC and insurance kept in vehicle_documents (when that table exists);
//   - if the host chose a later start date, the car can't be booked before it (a maintenance_logs
//     block "NOT YET READY" from now until that date).
// If anything fails half way, what was made is removed again and the error is thrown.
import { db, notSetUp } from "./dashboardServer";
import { CAR_BUCKET } from "./hostCars";

const PUBLIC_BUCKET = "car-images";
const PHOTO_NAMES = ["main", "side", "rear", "front", "interior"];
const CITY_PIN = { Chennai: [13.0827, 80.2707], Bengaluru: [12.9716, 77.5946] };

const extOf = (path) => (String(path).match(/\.(webp|jpe?g|png)$/i)?.[1] || "webp").toLowerCase().replace("jpeg", "jpg");
const TYPE = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

// The next free code for the host: HOST05-001, HOST05-002…
async function nextCode(hostId) {
  const prefix = `HOST${String(hostId).padStart(2, "0")}-`;
  const { data } = await db().from("vehicles").select("vehicle_code").like("vehicle_code", `${prefix}%`);
  const used = (data || []).map((v) => Number(String(v.vehicle_code).slice(prefix.length)) || 0);
  return `${prefix}${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
}

// row: the host_car_submissions row; price: the daily price; who: the admin or manager
export async function listCar(row, price, who) {
  const d = row.details || {};
  const code = await nextCode(row.host_id);
  const [lat, lng] = Number.isFinite(d.lat) && Number.isFinite(d.lng) ? [d.lat, d.lng] : CITY_PIN[d.city] || [null, null];
  const now = new Date().toISOString();

  const { data: car, error } = await db()
    .from("vehicles")
    .insert({
      host_id: Number(row.host_id) || row.host_id,
      vehicle_code: code,
      make: d.make,
      model: d.model,
      model_year: Number(d.year) || null,
      color: d.color || null,
      registration_number: row.registration_number,
      city: d.city,
      location_name: d.address || [d.area, d.city].filter(Boolean).join(", "),
      latitude: lat,
      longitude: lng,
      vehicle_type: d.type || null,
      fuel_type: d.fuel || null,
      transmission_type: d.transmission || null,
      seating_capacity: Number(d.seats) || null,
      base_daily_rate: price,
      description: `${d.year || ""} ${d.make || ""} ${d.model || ""}, ${[d.fuel, d.transmission].filter(Boolean).join(", ").toLowerCase()}, ${d.seats || 5} seats.`.replace(/\s+/g, " ").trim(),
      available_status: true,
      current_status: "available",
      buffer_hours: 4,
      next_available: d.availableFrom ? `${d.availableFrom}T00:00:00` : null,
      verification_status: "approved",
      reviewed_at: now,
      reviewed_by: who,
      last_status_change: now,
    })
    .select("id, vehicle_code")
    .single();
  if (error) throw error;

  const uploaded = [];
  try {
    // photos: private → public, then their rows (the first is the cover)
    const photos = row.photos || [];
    const images = [];
    for (let i = 0; i < photos.length; i++) {
      const { data: file, error: dl } = await db().storage.from(CAR_BUCKET).download(photos[i]);
      if (dl) throw dl;
      const ext = extOf(photos[i]);
      const name = `${code}-${PHOTO_NAMES[i] || i + 1}.${ext}`;
      const { error: up } = await db().storage.from(PUBLIC_BUCKET).upload(name, Buffer.from(await file.arrayBuffer()), { contentType: TYPE[ext], upsert: true });
      if (up) throw up;
      uploaded.push(name);
      images.push({ vehicle_id: car.id, image_url: name, is_primary: i === 0 });
    }
    if (images.length) {
      const { error: ie } = await db().from("vehicle_images").insert(images);
      if (ie) throw ie;
    }

    // RC and insurance (skipped quietly until the host panel migration adds the table)
    const docs = row.doc_photos || {};
    const papers = [
      docs.rc ? { vehicle_id: String(car.id), kind: "rc", number: row.registration_number, verified: true, photo: docs.rc } : null,
      docs.insurance ? { vehicle_id: String(car.id), kind: "insurance", number: d.insuranceNumber || null, valid_until: d.insuranceValidUntil || null, verified: true, photo: docs.insurance } : null,
    ].filter(Boolean);
    if (papers.length) {
      const { error: pe } = await db().from("vehicle_documents").upsert(papers, { onConflict: "vehicle_id,kind" });
      if (pe && !notSetUp(pe)) throw pe;
    }

    // not bookable before the host's start date
    const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    if (d.availableFrom && d.availableFrom > today) {
      const start = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
      const { error: be } = await db().from("maintenance_logs").insert({ vehicle_id: car.id, start_time: `${start}:00.000Z`, end_time: `${d.availableFrom}T00:00:00.000Z`, reason: "NOT YET READY" });
      if (be) throw be;
    }
    return { id: car.id, code: car.vehicle_code };
  } catch (err) {
    // undo: the half-made car and its photos
    await db().from("vehicle_images").delete().eq("vehicle_id", car.id);
    await db().from("maintenance_logs").delete().eq("vehicle_id", car.id);
    await db().from("vehicle_documents").delete().eq("vehicle_id", String(car.id));
    await db().from("vehicles").delete().eq("id", car.id);
    if (uploaded.length) await db().storage.from(PUBLIC_BUCKET).remove(uploaded);
    throw err;
  }
}
