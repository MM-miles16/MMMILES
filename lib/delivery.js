// Home delivery, per car (user, 2026-11-29: "give home delivery option for every car, because
// sometimes a host can't deliver one car").
// vehicles.home_delivery is the car's own switch: true delivers, false is pickup only. A car that
// hasn't been set (null, or the column isn't there yet) follows the host's choice from the
// registration form (hosts.home_delivery). Used by the car page, create-order and the Host panel.
export function offersDelivery(carValue, hostValue) {
  if (carValue === true || carValue === false) return carValue;
  return hostValue === true;
}
