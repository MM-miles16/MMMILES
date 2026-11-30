// /api/dashboard/host/cars/delivery — the host switches home delivery on or off for one car.
//   PATCH { carId, on: boolean } → { carId, homeDelivery }
// Saved on the car (vehicles.home_delivery); the car page and checkout then offer delivery for this
// car only when it's on (lib/delivery.js). A car that isn't live is locked until it goes live. Until supabase/migrations/20261119_home_delivery.sql is
// applied, it answers { setup: true }.
import { NextResponse } from "next/server";
import { currentUser, db, failed, notSetUp, setUpLater, unauthorized } from "@/lib/dashboardServer";
import { hostAccess } from "@/lib/hostServer";

export const dynamic = "force-dynamic";

export async function PATCH(request) {
  const user = currentUser(request);
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  if (typeof body.on !== "boolean" || body.carId == null) return failed("Please choose on or off.", 400);

  try {
    const { host, cars, allowed } = await hostAccess(user, "id, available_status");
    if (!allowed || !host) return failed("Only hosts can do this.", 403);
    const car = cars.find((c) => String(c.id) === String(body.carId));
    if (!car) return failed("Choose one of your cars.", 400);
    if (car.available_status !== true) return failed("This car isn't live. Ask to go live first.", 409);

    const { error } = await db().from("vehicles").update({ home_delivery: body.on }).eq("id", car.id).eq("host_id", host.id);
    if (error) {
      if (notSetUp(error) || /home_delivery/.test(error.message || "")) return setUpLater();
      throw error;
    }
    return NextResponse.json({ carId: car.id, homeDelivery: body.on });
  } catch (err) {
    console.error("Host car delivery error:", err);
    return failed();
  }
}
