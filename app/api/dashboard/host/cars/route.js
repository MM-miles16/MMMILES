// /api/dashboard/host/cars — a host adds a car for the team to check, price and list.
//   POST  { ref, details, photos: [path], docPhotos: { rc?, insurance? } } → { submission }
//   PATCH { id, action: "withdraw" }                          → { submission }
//   PATCH { id, action: "update", details, photos, docPhotos } → { submission }  (sends it again)
// details: make, model, year, plate, fuel, transmission, seats, type, color, kmDriven?, city,
// area, address, rcNumber?, insuranceNumber?, insuranceValidUntil, availableFrom (the date the car
// can start, today to 90 days ahead), note?
// No price: an admin or manager sets the daily price when they approve the car (user, 2026-11-30).
// Photos are uploaded first (/api/dashboard/host/cars/photos) into <host id>/<ref>/; only those
// paths are accepted. The car isn't on the site until an admin or manager approves it.
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { CAR_BUCKET, CAR_CITIES, CAR_TYPES, FUELS, MAX_CAR_PHOTOS, MIN_CAR_PHOTOS, TRANSMISSIONS, isRef, normalizePlate, submissionSummaries } from "@/lib/hostCars";
import { hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const OPEN = ["submitted", "in_review", "changes_needed"];
const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const MIN_YEAR = 2020;

// The details as they'll be saved, or an error message
function readDetails(d = {}) {
  const year = Number(d.year);
  const seats = Number(d.seats);
  const plate = normalizePlate(d.plate);
  const out = {
    make: clean(d.make, 40),
    model: clean(d.model, 60),
    year,
    plate,
    fuel: FUELS.includes(d.fuel) ? d.fuel : null,
    transmission: TRANSMISSIONS.includes(d.transmission) ? d.transmission : null,
    seats,
    type: CAR_TYPES.includes(d.type) ? d.type : null,
    color: clean(d.color, 30),
    kmDriven: d.kmDriven === "" || d.kmDriven == null ? null : Math.round(Number(d.kmDriven)),
    city: CAR_CITIES.includes(d.city) ? d.city : null,
    area: clean(d.area, 60),
    address: clean(d.address, 300),
    rcNumber: clean(d.rcNumber, 40),
    insuranceNumber: clean(d.insuranceNumber, 60),
    insuranceValidUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(d.insuranceValidUntil || "")) ? d.insuranceValidUntil : null,
    availableFrom: /^\d{4}-\d{2}-\d{2}$/.test(String(d.availableFrom || "")) ? d.availableFrom : null,
    note: clean(d.note, 500),
  };
  // the exact spot, when the host used their live location
  const lat = Number(d.lat);
  const lng = Number(d.lng);
  if (d.lat !== "" && d.lat != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)) {
    out.lat = Math.round(lat * 1e6) / 1e6;
    out.lng = Math.round(lng * 1e6) / 1e6;
  }
  const thisYear = new Date().getFullYear();
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); // the Indian date
  if (!out.make || !out.model) return { error: "Enter the car's make and model." };
  // MM Miles takes cars from 2020 or newer (user, 2026-11-29)
  if (!(year >= MIN_YEAR && year <= thisYear + 1)) return { error: `We take cars from ${MIN_YEAR} or newer.` };
  if (!plate) return { error: "Enter the number plate, like TN 09 AB 1234." };
  if (!out.fuel || !out.transmission || !out.type) return { error: "Choose the fuel, gearbox and type of car." };
  if (!out.color) return { error: "Choose the car's colour." };
  if (!(seats >= 2 && seats <= 9)) return { error: "Enter how many seats the car has." };
  if (!out.city) return { error: "Choose the city." };
  if (out.address.length < 10) return { error: "Enter the full address where customers collect the car." };
  if (out.kmDriven !== null && !(out.kmDriven >= 0 && out.kmDriven < 1000000)) return { error: "Check the kilometres driven." };
  if (!out.insuranceValidUntil) return { error: "Enter the date the insurance is valid until." };
  if (out.insuranceValidUntil < today) return { error: "The insurance has expired. Renew it first." };
  const lastReady = new Date(Date.now() + 330 * 60000 + 90 * 864e5).toISOString().slice(0, 10);
  if (!out.availableFrom) return { error: "Choose the date the car can start from." };
  if (out.availableFrom < today || out.availableFrom > lastReady) return { error: "Choose a start date within the next 90 days." };
  return { details: out };
}

// Only photos this host uploaded for this car, and that are really there
async function readPhotos(host, ref, photos, docPhotos) {
  const folder = `${host.id}/${ref}`;
  const mine = (p) => typeof p === "string" && p.startsWith(`${folder}/`) && !p.includes("..");
  const list = [...new Set((Array.isArray(photos) ? photos : []).filter(mine))].slice(0, MAX_CAR_PHOTOS);
  const docs = {};
  for (const k of ["rc", "insurance"]) if (mine(docPhotos?.[k])) docs[k] = docPhotos[k];
  const { data: files, error } = await db().storage.from(CAR_BUCKET).list(folder, { limit: 50 });
  if (error) throw error;
  const there = new Set((files || []).map((f) => `${folder}/${f.name}`));
  return { photos: list.filter((p) => there.has(p)), docs: Object.fromEntries(Object.entries(docs).filter(([, p]) => there.has(p))) };
}

// Is this number plate already on MM Miles, or already waiting with the team?
async function plateTaken(plate, exceptId) {
  const tail = plate.slice(-4);
  const [cars, open] = await Promise.all([
    db().from("vehicles").select("registration_number").ilike("registration_number", `%${tail}%`).limit(50),
    db().from("host_car_submissions").select("id, registration_number").eq("registration_number", plate).in("status", OPEN),
  ]);
  if (cars.error) throw cars.error;
  if (open.error) throw open.error;
  if ((cars.data || []).some((v) => normalizePlate(v.registration_number) === plate)) return "This car is already on MM Miles.";
  if ((open.data || []).some((s) => String(s.id) !== String(exceptId))) return "This car is already waiting for the team to check.";
  return null;
}

export async function POST(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (!isRef(body.ref)) return failed("Please try again.", 400);
  const { details, error: invalid } = readDetails(body.details);
  if (invalid) return failed(invalid, 400);

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can add cars.", 403);

    const { photos, docs } = await readPhotos(host, body.ref, body.photos, body.docPhotos);
    if (photos.length < MIN_CAR_PHOTOS) return failed(`Add at least ${MIN_CAR_PHOTOS} photos of the car.`, 400);
    if (!docs.rc || !docs.insurance) return failed("Add a photo of the RC and of the insurance.", 400);
    const taken = await plateTaken(details.plate, null);
    if (taken) return failed(taken, 409);

    const { plate, ...rest } = details;
    const { data, error } = await db()
      .from("host_car_submissions")
      .insert({ host_id: String(host.id), ref: body.ref, registration_number: plate, details: rest, photos, doc_photos: docs })
      .select("*")
      .single();
    if (error) {
      if (notSetUp(error)) return setUpLater();
      if (error.code === "23505") return failed("This car has already been sent.", 409);
      throw error;
    }
    const [submission] = await submissionSummaries([data]);
    return NextResponse.json({ submission });
  } catch (err) {
    console.error("Host add car error:", err);
    return failed();
  }
}

export async function PATCH(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (body.id == null || !["withdraw", "update"].includes(body.action)) return failed("Please try again.", 400);

  try {
    const { host, allowed } = await hostAccess(user);
    if (!allowed || !host) return failed("Only hosts can do this.", 403);
    const { data: row, error: findError } = await db().from("host_car_submissions").select("*").eq("id", body.id).eq("host_id", String(host.id)).maybeSingle();
    if (findError) return notSetUp(findError) ? setUpLater() : failed();
    if (!row) return failed("We couldn't find this car.", 404);

    let change;
    if (body.action === "withdraw") {
      if (!["submitted", "changes_needed"].includes(row.status)) return failed("The team is already checking this car. Call the host helpline to stop it.", 409);
      change = { status: "withdrawn" };
    } else {
      if (!["submitted", "changes_needed"].includes(row.status)) return failed("This car can't be changed now.", 409);
      const { details, error: invalid } = readDetails(body.details);
      if (invalid) return failed(invalid, 400);
      const { photos, docs } = await readPhotos(host, row.ref, body.photos, body.docPhotos);
      if (photos.length < MIN_CAR_PHOTOS) return failed(`Add at least ${MIN_CAR_PHOTOS} photos of the car.`, 400);
      if (!docs.rc || !docs.insurance) return failed("Add a photo of the RC and of the insurance.", 400);
      const taken = await plateTaken(details.plate, row.id);
      if (taken) return failed(taken, 409);
      const { plate, ...rest } = details;
      change = { status: "submitted", registration_number: plate, details: rest, photos, doc_photos: docs };
    }

    const { data, error } = await db()
      .from("host_car_submissions")
      .update({ ...change, updated_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", row.status)
      .select("*");
    if (error) throw error;
    if (!data?.length) return failed("This car was just updated. Please refresh.", 409);
    const [submission] = await submissionSummaries(data);
    return NextResponse.json({ submission });
  } catch (err) {
    console.error("Host car update error:", err);
    return failed();
  }
}
