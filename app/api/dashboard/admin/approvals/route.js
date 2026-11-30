// /api/dashboard/admin/approvals — everything hosts send to the team, for admins.
//   GET → { cars: [...], requests: [...], complaints: [...], features }
//     cars        cars hosts added (host_car_submissions), with photo and paper links that expire
//     requests    host requests (cancel a booking, can't deliver, new address, maintenance, go live)
//     complaints  host complaints about a booking, with photo links
//   Anything about a booking carries booking.customer { name, phone, email, address } so the team
//   can call them or find them on the map, and booking.findCar: the site's search for the same city
//   and trip times (the card offers it only for a trip that hasn't started).
//   PATCH { type: "car" | "request" | "complaint", id, action, note } → { item }
//     car        action: "approve" | "changes" | "reject" | "review" (changes and reject need a note).
//                Approving needs the daily price (price, ₹500 to ₹50,000): the team sets it, never the
//                host (user, 2026-11-30). Approving puts the car on MM Miles, live, straight away
//                (lib/listCar.js); the host sees it under "On MM Miles" in their panel.
//     request    action: "approve" | "reject" (reject needs a note). Approving also does it:
//                  (go_live requests are no longer listed: hosts go live themselves)
//                  maintenance     the dates are blocked on the car (maintenance_logs "MAINTENANCE").
//                                  Hosts can't put booked dates into maintenance themselves, but the
//                                  team can (user, 2026-11-30): move or cancel those bookings first.
//                  change_address  the car's map pin moves (when the host sent one)
//                  cancel_booking  the booking is cancelled by the host (20% off their next payout);
//                                  the customer's refund is done from Razorpay
//                  no_delivery     nothing automatic: the team arranges the handover
//     complaint  action: "review" | "resolve" (resolve needs a reply)
import { NextResponse } from "next/server";
import { coverImage, db, failed, notSetUp } from "@/lib/dashboardServer";
import { submissionSummaries } from "@/lib/hostCars";
import { listCar } from "@/lib/listCar";
import { adminUser, carName, cityOf, optionalRows } from "@/lib/adminServer";
import { requestSummary } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

const COMPLAINT_BUCKET = "host-complaints";

async function people(hostIds, carIds, bookingIds) {
  const ids = (xs) => [...new Set(xs.filter(Boolean).map(String))];
  const [h, v, b] = await Promise.all([
    ids(hostIds).length ? db().from("hosts").select("id, full_name, phone").in("id", ids(hostIds)) : { data: [] },
    ids(carIds).length ? db().from("vehicles").select("id, make, model, registration_number, city, location_name, available_status, vehicle_images(image_url, is_primary)").in("id", ids(carIds)) : { data: [] },
    ids(bookingIds).length ? db().from("bookings").select("*").in("id", ids(bookingIds)) : { data: [] },
  ]);
  // the customers on those bookings, and the cars (for the city)
  const userIds = ids((b.data || []).map((x) => x.user_id));
  const { data: cust } = userIds.length ? await db().from("customers").select("user_id, first_name, last_name, phone, email, address").in("user_id", userIds) : { data: [] };
  const customers = new Map((cust || []).map((c) => [String(c.user_id), c]));
  const bookingCars = ids((b.data || []).map((x) => x.vehicle_id).filter((id) => !(v.data || []).some((c) => String(c.id) === String(id))));
  const { data: moreCars } = bookingCars.length ? await db().from("vehicles").select("id, city").in("id", bookingCars) : { data: [] };
  const cityOfCar = new Map([...(v.data || []), ...(moreCars || [])].map((c) => [String(c.id), cityOf(c.city) || c.city || null]));
  const findCar = (x) => {
    const city = cityOfCar.get(String(x.vehicle_id));
    if (!city || !x.pickup_datetime_raw || !x.return_datetime_raw) return null;
    return `/search?${new URLSearchParams({ city, pickupTime: x.pickup_datetime_raw, returnTime: x.return_datetime_raw })}`;
  };
  const customerOf = (x) => {
    const c = customers.get(String(x.user_id));
    if (!c) return null;
    return { name: `${c.first_name || ""} ${c.last_name || ""}`.trim() || "Customer", phone: c.phone || null, email: c.email || null, address: c.address || null };
  };
  return {
    host: new Map((h.data || []).map((x) => [String(x.id), { id: x.id, name: x.full_name || "Host", phone: x.phone || null }])),
    car: new Map((v.data || []).map((x) => [String(x.id), { id: x.id, name: carName(x), plate: x.registration_number || null, city: cityOf(x.city) || x.city || null, area: x.location_name || null, live: x.available_status === true, image: coverImage(x) }])),
    booking: new Map(
      (b.data || []).map((x) => [
        String(x.id),
        { id: x.id, code: x.booking_code || `#${x.id}`, start: x.start_time, end: x.end_time, total: Number(x.total_amount) || 0, status: x.status, delivery: x.handover === "delivery", customer: customerOf(x), findCar: findCar(x) },
      ]),
    ),
  };
}

async function complaintLinks(rows) {
  const paths = [...new Set(rows.flatMap((r) => r.photos || []))];
  const links = new Map();
  if (paths.length) {
    const { data } = await db().storage.from(COMPLAINT_BUCKET).createSignedUrls(paths, 3600);
    for (const x of data || []) if (x.signedUrl) links.set(x.path, x.signedUrl);
  }
  return links;
}

async function load() {
  const [cars, requests, complaints] = await Promise.all([
    optionalRows(() => db().from("host_car_submissions").select("*").neq("status", "withdrawn").order("created_at", { ascending: false })),
    // go-live requests aren't the team's any more: hosts put cars live themselves (2026-11-30)
    optionalRows(() => db().from("host_requests").select("*").neq("status", "withdrawn").neq("kind", "go_live").order("created_at", { ascending: false })),
    optionalRows(() => db().from("host_complaints").select("*").order("created_at", { ascending: false })),
  ]);
  const p = await people(
    [...(cars || []), ...(requests || []), ...(complaints || [])].map((r) => r.host_id),
    [...(requests || []), ...(complaints || [])].map((r) => r.vehicle_id),
    [...(requests || []), ...(complaints || [])].map((r) => r.booking_id),
  );
  const subs = await submissionSummaries(cars || []);
  const links = await complaintLinks(complaints || []);
  return {
    features: { cars: cars !== null, requests: requests !== null, complaints: complaints !== null },
    cars: subs.map((s, i) => ({ ...s, host: p.host.get(String(cars[i].host_id)) || null })),
    requests: (requests || []).map((r) => ({
      ...requestSummary(r),
      host: p.host.get(String(r.host_id)) || null,
      car: p.car.get(String(r.vehicle_id)) || null,
      booking: p.booking.get(String(r.booking_id)) || null,
    })),
    complaints: (complaints || []).map((c) => ({
      id: c.id,
      category: c.category,
      details: c.details,
      status: c.status,
      teamNote: c.team_note || null,
      createdAt: c.created_at,
      photos: (c.photos || []).map((x) => links.get(x)).filter(Boolean),
      host: p.host.get(String(c.host_id)) || null,
      car: p.car.get(String(c.vehicle_id)) || null,
      booking: p.booking.get(String(c.booking_id)) || null,
    })),
  };
}

export async function GET(request) {
  const gate = await adminUser(request, "admin-approvals");
  if (gate.error) return gate.error;
  try {
    return NextResponse.json(await load());
  } catch (err) {
    console.error("Admin approvals error:", err);
    return failed();
  }
}

const clean = (s, max = 600) => String(s || "").trim().slice(0, max);

export async function PATCH(request) {
  const gate = await adminUser(request, "admin-approvals");
  if (gate.error) return gate.error;
  let body;
  try {
    body = await request.json();
  } catch {
    return failed("Something was missing. Please try again.", 400);
  }
  const { type, id, action } = body || {};
  const note = clean(body?.note);
  const now = new Date().toISOString();

  try {
    if (type === "car") {
      const next = { approve: "approved", changes: "changes_needed", reject: "rejected", review: "in_review" }[action];
      if (!next) return failed("Choose what to do with this car.", 400);
      if ((action === "changes" || action === "reject") && !note) return failed("Tell the host what to change, or why.", 400);
      const price = Math.round(Number(body?.price));
      if (action === "approve" && !(price >= 500 && price <= 50000)) return failed("Set the daily price, between ₹500 and ₹50,000.", 400);
      const { data: row } = await db().from("host_car_submissions").select("*").eq("id", id).maybeSingle();
      if (!row) return failed("This car isn't there any more.", 404);
      if (!["submitted", "in_review", "changes_needed"].includes(row.status)) return failed("This car has already been answered.", 409);
      const change = { status: next, team_note: note || null, updated_at: now };
      if (action === "approve") {
        let listed;
        try {
          listed = await listCar(row, price, gate.who);
        } catch (err) {
          console.error("Listing the approved car failed:", err);
          return failed(`The car couldn't be put on the site (${err.message || "please try again"}). Nothing was changed.`, 500);
        }
        change.details = { ...(row.details || {}), dailyRate: price, pricedBy: gate.who };
        change.vehicle_id = String(listed.id);
      }
      const { error } = await db().from("host_car_submissions").update(change).eq("id", id).eq("status", row.status);
      if (error) throw error;
    } else if (type === "request") {
      if (!["approve", "reject"].includes(action)) return failed("Choose approve or refuse.", 400);
      if (action === "reject" && !note) return failed("Tell the host why.", 400);
      const { data: r } = await db().from("host_requests").select("*").eq("id", id).maybeSingle();
      if (!r) return failed("This request isn't there any more.", 404);
      if (r.status !== "pending") return failed("This request has already been answered.", 409);
      if (action === "approve") {
        const done = await carryOut(r, now);
        if (done.error) return failed(done.error, 409);
      }
      const { error } = await db()
        .from("host_requests")
        .update({ status: action === "approve" ? "approved" : "rejected", team_note: note || null, decided_at: now })
        .eq("id", id)
        .eq("status", "pending");
      if (error) throw error;
    } else if (type === "complaint") {
      const next = { review: "in_review", resolve: "resolved" }[action];
      if (!next) return failed("Choose what to do with this complaint.", 400);
      if (action === "resolve" && !note) return failed("Write the reply the host will see.", 400);
      const change = { status: next, updated_at: now, ...(note ? { team_note: note } : {}) };
      const { error } = await db().from("host_complaints").update(change).eq("id", id);
      if (error) throw error;
    } else {
      return failed("Something was missing. Please try again.", 400);
    }
    const all = await load();
    const list = type === "car" ? all.cars : type === "request" ? all.requests : all.complaints;
    return NextResponse.json({ item: list.find((x) => String(x.id) === String(id)) || null });
  } catch (err) {
    if (notSetUp(err)) return failed("This isn't switched on yet: the host panel database update hasn't been applied.", 409);
    console.error("Admin approval error:", err);
    return failed();
  }
}

// What approving a request does, besides marking it approved
async function carryOut(r, now) {
  const d = r.details || {};
  if (r.kind === "go_live" && r.vehicle_id) {
    const { error } = await db().from("vehicles").update({ available_status: true }).eq("id", r.vehicle_id);
    if (error) throw error;
  }
  if (r.kind === "maintenance" && r.vehicle_id && d.start && d.end) {
    const { error } = await db().from("maintenance_logs").insert({ vehicle_id: r.vehicle_id, start_time: d.start, end_time: d.end, reason: "MAINTENANCE" });
    if (error) throw error;
  }
  if (r.kind === "change_address" && r.vehicle_id && Number.isFinite(d.lat) && Number.isFinite(d.lng)) {
    const { error } = await db().from("vehicles").update({ latitude: d.lat, longitude: d.lng }).eq("id", r.vehicle_id);
    if (error && !notSetUp(error)) throw error;
  }
  if (r.kind === "cancel_booking" && r.booking_id) {
    const { data: b } = await db().from("bookings").select("id, status").eq("id", r.booking_id).maybeSingle();
    if (!b) return { error: "This booking isn't there any more." };
    if (b.status !== "cancelled") {
      let { error } = await db().from("bookings").update({ status: "cancelled", cancelled_by: "host", cancelled_at: now }).eq("id", r.booking_id);
      // before the host panel migration there's no cancelled_by: cancel it all the same
      if (error && notSetUp(error)) ({ error } = await db().from("bookings").update({ status: "cancelled" }).eq("id", r.booking_id));
      if (error) throw error;
    }
  }
  return {};
}
