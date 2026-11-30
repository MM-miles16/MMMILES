// Matching live cars (the fleet API's shape: name, type, fuel, transmission, seats) to the SEO
// pages' car types (/cities/{city}/{type}) and models (/rent/{model}/{city}). Plain data, safe in
// client components.

// "Maruti Suzuki Fronx" → "maruti-fronx", "Toyota Innova Crysta" → "innova-crysta" (lib/cars slugs)
export function carModelSlug(name = "") {
  return String(name)
    .toLowerCase()
    .replace(/maruti suzu?ki/, "maruti")
    .replace(/toyota innova/, "innova")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// Which cars belong to each car-type page ("cheap" = every car, cheapest first)
export const TYPE_MATCH = {
  suv: (v) => /suv/i.test(v.type || ""),
  sedan: (v) => /sedan/i.test(v.type || ""),
  hatchback: (v) => /hatch/i.test(v.type || ""),
  luxury: (v) => /luxury/i.test(v.type || ""),
  automatic: (v) => /auto/i.test(v.transmission || ""),
  electric: (v) => /electric/i.test(v.fuel || ""),
  "7-seater": (v) => Number(v.seats) >= 7,
  cheap: () => true,
};

// How each type reads in a sentence: "Self-drive hatchbacks in Bangalore"
export const TYPE_PLURAL = {
  suv: "SUVs",
  sedan: "sedans",
  hatchback: "hatchbacks",
  luxury: "luxury cars",
  automatic: "automatic cars",
  cheap: "budget cars",
  electric: "electric cars",
  "7-seater": "7-seater cars",
};

// …and in a question: "How much does a hatchback cost per day in Bangalore?"
export const TYPE_SINGULAR = {
  suv: "an SUV",
  sedan: "a sedan",
  hatchback: "a hatchback",
  luxury: "a luxury car",
  automatic: "an automatic car",
  cheap: "a budget car",
  electric: "an electric car",
  "7-seater": "a 7-seater car",
};

// The cars a page should list: the type's or model's cars, or null when it has none here
export function matchFleet(vehicles, filter) {
  if (!filter) return vehicles;
  if (filter.kind === "type") {
    const match = TYPE_MATCH[filter.slug];
    if (!match) return vehicles;
    const list = vehicles.filter(match);
    if (filter.slug === "cheap") list.sort((a, b) => (a.pricePerDay || 0) - (b.pricePerDay || 0));
    return list.length ? list : null;
  }
  if (filter.kind === "model") {
    const list = vehicles.filter((v) => carModelSlug(v.name) === filter.slug);
    return list.length ? list : null;
  }
  return vehicles;
}
