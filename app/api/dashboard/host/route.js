// /api/dashboard/host — what the Host panel needs on every screen, for the signed-in host only.
//   GET → { isHost: false }
//       | { isHost: true, host, shareRate, penaltyRate, codesReady, features, cars, bookings, blocks, requests, submissions }
// submissions: cars the host has added that the team hasn't listed yet (/api/dashboard/host/cars).
// A booking the host cancelled carries `deducted`: 20% of it comes off the next payout.
// Customer details: the name always; the phone and delivery address only from 2 hours before
// pickup until the trip is completed (lib/hostServer.js contactOpen). Handover codes are never sent
// here: the customer tells the host, who enters it (/api/dashboard/host/trip-code).
// features: which sections work yet (supabase/migrations/20261128_host_panel.sql).
import { NextResponse } from "next/server";
import { currentUser, db, failed, unauthorized } from "@/lib/dashboardServer";
import { offersDelivery } from "@/lib/delivery";
import { submissionSummaries } from "@/lib/hostCars";
import {
  CANCEL_PENALTY,
  CAR_COLUMNS,
  CONTACT_BEFORE_MS,
  HIDDEN_FROM_HOST,
  HOST_SHARE,
  blockSummary,
  cancelledBy,
  carRental,
  carSummary,
  codesReady,
  contactOpen,
  hostAccess,
  hostFeatures,
  hostPenalty,
  hostShare,
  hostStage,
  isPaid,
  nextCode,
  nowFace,
  penaltyFor,
  requestSummary,
} from "@/lib/hostServer";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();

  try {
    const { host, cars, deliverySetup, allowed } = await hostAccess(user, CAR_COLUMNS);
    if (!allowed) return NextResponse.json({ isHost: false });

    const carIds = cars.map((c) => c.id);
    const summaries = new Map(cars.map((c) => [c.id, carSummary(c)]));
    const features = await hostFeatures();

    // Bookings on the host's cars (or marked with the host)
    let rows = [];
    if (host) {
      let q = db().from("bookings").select("*").order("start_time", { ascending: false }).limit(500);
      q = carIds.length ? q.or(`host_id.eq.${host.id},vehicle_id.in.(${carIds.join(",")})`) : q.eq("host_id", host.id);
      const { data, error } = await q;
      if (error) throw error;
      rows = (data || []).filter((b) => isPaid(b) || b.status === "cancelled");
    }

    // Customers' names (and, around the trip, phone and address)
    const userIds = [...new Set(rows.map((b) => b.user_id).filter(Boolean))];
    const renters = new Map();
    if (userIds.length) {
      const { data } = await db().from("customers").select("user_id, first_name, last_name, phone, address").in("user_id", userIds);
      for (const c of data || []) renters.set(c.user_id, c);
    }

    // Cars that aren't the host's own row any more (e.g. moved) still need a name and photo
    const missing = [...new Set(rows.map((b) => b.vehicle_id).filter((id) => id && !summaries.has(id)))];
    if (missing.length) {
      const { data } = await db().from("vehicles").select(CAR_COLUMNS).in("id", missing);
      for (const v of data || []) summaries.set(v.id, carSummary(v));
    }

    const now = nowFace();
    const bookings = rows.map((b) => {
      const status = hostStage(b, now);
      const open = contactOpen(b, status, now);
      const r = renters.get(b.user_id);
      const car = summaries.get(b.vehicle_id);
      const delivery = b.handover === "delivery";
      return {
        id: b.id,
        code: b.booking_code || `#${b.id}`,
        carId: b.vehicle_id,
        car: car?.name || "Your car",
        image: car?.image || null,
        plate: car?.plate || null,
        renter: {
          name: `${r?.first_name || ""} ${r?.last_name || ""}`.trim() || "MM Miles customer",
          phone: open ? r?.phone || null : null,
        },
        // when the phone and address show (upcoming bookings only)
        contactFrom: status === "upcoming" ? new Date(new Date(b.start_time).getTime() - CONTACT_BEFORE_MS).toISOString() : null,
        start: b.start_time,
        end: b.end_time,
        hours: Number(b.hours) || 0,
        status,
        cancelledBy: status === "cancelled" ? cancelledBy(b) : null,
        handover: delivery ? "delivery" : "pickup",
        deliverTo: delivery && open ? r?.address || null : null,
        docCheck: b.doc_check === "digilocker" ? "digilocker" : b.doc_check === "host" ? "host" : null,
        total: Number(b.total_amount) || 0,
        penalty: penaltyFor(b),
        deducted: hostPenalty(b),
        rental: carRental(b),
        share: status === "cancelled" ? 0 : hostShare(b),
        createdAt: b.created_at,
        startedAt: b.trip_started_at || null,
        endedAt: b.trip_ended_at || null,
        next: nextCode(b, now),
      };
    });

    // The cars' pauses from now on: personal use and maintenance (the host's own, or maintenance the
    // team entered for them). Offline bookings are for the managers only and never sent. Past ones
    // are in /api/dashboard/host/blocks (the Pauses section's history).
    let blocks = [];
    if (carIds.length) {
      const { data } = await db()
        .from("maintenance_logs")
        .select("id, vehicle_id, start_time, end_time, reason")
        .in("vehicle_id", carIds)
        .neq("reason", HIDDEN_FROM_HOST)
        .gt("end_time", new Date(now).toISOString())
        .order("start_time");
      blocks = (data || []).map(blockSummary);
    }

    // Home delivery per car: the car's own switch, or the host's choice for a car that hasn't been
    // set. null when vehicles.home_delivery isn't there yet (the switch then stays hidden).
    let carDelivery = null;
    if (carIds.length) {
      const { data, error } = await db().from("vehicles").select("id, home_delivery").in("id", carIds);
      if (!error) carDelivery = new Map((data || []).map((v) => [v.id, v.home_delivery]));
    }

    // The host's approval requests (newest first)
    let requests = [];
    if (features.requests && host) {
      const { data, error } = await db().from("host_requests").select("*").eq("host_id", String(host.id)).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      requests = (data || []).map(requestSummary);
    }

    // Cars the host added from the panel (waiting for the team, or answered)
    let submissions = [];
    if (features.cars && host) {
      const { data, error } = await db().from("host_car_submissions").select("id, ref, status, registration_number, details, photos, doc_photos, team_note, vehicle_id, created_at, updated_at").eq("host_id", String(host.id)).neq("status", "withdrawn").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      submissions = await submissionSummaries(data || []);
    }

    return NextResponse.json({
      isHost: true,
      host: {
        name: host?.full_name || "",
        email: host?.email || "",
        phone: host?.phone || user.phone_number || "",
        verified: host?.verified === true,
        since: host?.created_at || null,
        homeDelivery: host?.home_delivery === true,
        // where payouts go (hosts.upi_id; upiReady: false until the column exists)
        upiId: host?.upi_id || "",
        upiReady: Boolean(host && "upi_id" in host),
        deliverySetup: deliverySetup || !host,
      },
      shareRate: HOST_SHARE,
      penaltyRate: CANCEL_PENALTY,
      // the handover-code columns exist (checked on any booking row; true with no bookings yet)
      codesReady: rows.length ? codesReady(rows[0]) : true,
      features,
      cars: cars.map((c) => ({
        ...summaries.get(c.id),
        homeDelivery: carDelivery ? offersDelivery(carDelivery.get(c.id), host?.home_delivery) : false,
        deliveryReady: Boolean(carDelivery),
      })),
      bookings,
      blocks,
      requests,
      submissions,
    });
  } catch (err) {
    console.error("Host panel error:", err);
    return failed();
  }
}
