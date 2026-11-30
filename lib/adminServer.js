// Admin panel helpers (server only). Who may open what: the owner (9945686287) everything; staff the
// admin added, the sections their roles open (lib/staff.js). Every admin API checks this on the
// server, never in the browser.
// Money rules are the host panel's (lib/hostServer.js): the host gets 80% of the car rental, a
// booking the host cancelled costs them 20% of it, host referral bonuses are ₹500.
import { currentUser, db, failed, notSetUp, unauthorized } from "./dashboardServer";
import { staffAccess } from "./staff";
import { hostPenalty, hostShare, hostStage, isPaid, nowFace } from "./hostServer";

// The signed-in person, if their roles open this section (a section id from lib/staff.js)
// → { user, roles, sections, owner, who } or { error: NextResponse }
export async function adminUser(request, section) {
  const user = currentUser(request);
  if (!user) return { error: unauthorized() };
  const phone = user.phone_number || user.phone;
  const access = await staffAccess(phone);
  if (!access.sections.includes(section)) return { error: failed("Only the MM Miles team can open this.", 403) };
  const ten = String(phone || "").replace(/\D/g, "").slice(-10);
  return { user, ...access, who: access.name || (ten ? `+91 ${ten.slice(0, 5)} ${ten.slice(5)}` : "the team") };
}

/* ---------- cities ---------- */

export const CITIES = ["Chennai", "Bengaluru"];

// "Anna Nagar, Chennai" → "Chennai"; "Bangalore" → "Bengaluru"; anything else → null. Cars and
// addresses sometimes carry only the area ("Tambaram"), so the common areas of both cities count too.
const CHENNAI_AREAS =
  /tambaram|velachery|porur|anna nagar|adyar|guindy|\bomr\b|\becr\b|chromepet|pallavaram|sholinganallur|vadapalani|t\.? ?nagar|nungambakkam|egmore|mylapore|ambattur|avadi|perungudi|thoraipakkam|medavakkam|kelambakkam|siruseri|perambur|kodambakkam|ashok nagar|k\.?k\.? nagar|saidapet|alandur|perungalathur|vandalur|poonamallee|madipakkam|navalur|besant nagar|thiruvanmiyur|kilpauk|royapettah|teynampet|mogappair|koyambedu/;
const BENGALURU_AREAS =
  /koramangala|indiranagar|whitefield|\bhsr\b|jayanagar|electronic city|marathahalli|hebbal|yelahanka|\bbtm\b|j\.?p\.? nagar|bellandur|sarjapur|malleshwaram|rajajinagar|banashankari|basavanagudi|hennur|kr puram|banaswadi|domlur|ulsoor|frazer town|bannerghatta|kengeri|yeshwanthpur|devanahalli|mahadevapura|kalyan nagar|hsr layout/;
export function cityOf(text) {
  const s = String(text || "").toLowerCase();
  if (/chennai|madras/.test(s)) return "Chennai";
  if (/bengaluru|bangalore|\bblr\b/.test(s)) return "Bengaluru";
  if (/coimbatore/.test(s)) return "Coimbatore";
  if (CHENNAI_AREAS.test(s)) return "Chennai";
  if (BENGALURU_AREAS.test(s)) return "Bengaluru";
  return null;
}

/* ---------- reading whole tables ---------- */

// Every row of a query, a page at a time (the API returns at most 1000 rows per request).
// make() must build a fresh query each time.
export async function allRows(make, { page = 1000, max = 50000 } = {}) {
  const out = [];
  for (let from = 0; from < max; from += page) {
    const { data, error } = await make().range(from, from + page - 1);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < page) break;
  }
  return out;
}

// The same for a table that may not exist yet: null until its migration runs
export async function optionalRows(make) {
  try {
    return await allRows(make);
  } catch (err) {
    if (notSetUp(err)) return null;
    throw err;
  }
}

// Cars (with photos), hosts and bookings that count (paid, or cancelled)
export async function loadCore() {
  const [vehicles, hosts, bookings] = await Promise.all([
    allRows(() => db().from("vehicles").select("*, vehicle_images(image_url, is_primary)").order("id")),
    allRows(() => db().from("hosts").select("*").order("id")),
    allRows(() => db().from("bookings").select("*").order("id")),
  ]);
  return { vehicles, hosts, bookings: bookings.filter((b) => isPaid(b) || b.status === "cancelled") };
}

// Customers' names and addresses, and the login accounts (users)
export async function loadPeople() {
  const [users, customers] = await Promise.all([
    allRows(() => db().from("users").select("*").order("id")),
    allRows(() => db().from("customers").select("user_id, first_name, last_name, phone, email, address").order("user_id")),
  ]);
  return { users, customers };
}

/* ---------- money ---------- */

// One booking: what the customer paid, the GST in it, the host's 80% of the rental, and what MM
// Miles keeps (the rest: commission, convenience fee, insurance)
export function money(b) {
  const collected = Number(b.total_amount) || 0;
  const gst = Number(b.gst) || 0;
  const host = hostShare(b);
  return { collected, gst, host, mm: Math.max(0, collected - gst - host) };
}

// Booking times are stored at face value (the Indian clock time), so the day is the first 10
// characters and "now" is nowFace()
export const faceDay = (iso) => String(iso || "").slice(0, 10);
export const faceMs = (iso) => new Date(iso).getTime() || 0;
export { hostPenalty, hostShare, hostStage, isPaid, nowFace };

/* ---------- small helpers ---------- */

export const fullName = (c) => `${c?.first_name || ""} ${c?.last_name || ""}`.trim();
export const carName = (v) => `${v?.make || ""} ${v?.model || ""}`.trim() || "Car";

// The host a booking belongs to: its own host_id, or its car's
export function bookingHost(b, carsById) {
  return String(b.host_id || carsById.get(String(b.vehicle_id))?.host_id || "");
}

// Where a customer is: their address, else the city of the car they booked last
export function userCity(customer, theirBookings, carsById) {
  const fromAddress = cityOf(customer?.address);
  if (fromAddress) return fromAddress;
  const last = [...(theirBookings || [])].sort((a, b) => String(b.start_time).localeCompare(String(a.start_time)))[0];
  return last ? cityOf(carsById.get(String(last.vehicle_id))?.city) : null;
}

export const groupBy = (rows, key) => {
  const m = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
};
