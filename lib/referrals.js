// Referral programme (2026-11-17; reward on join since 2026-11-30): the person who invites gets a
// ₹200 bonus for their next booking as soon as the friend joins with their link (the friend's first
// login). The friend gets the ₹350 first-trip offer every new
// customer gets (lib/offers.js). A person's code is "MM" + the last 4 digits of their phone + 4
// characters unique to them (2026-11-30; random only if that one is ever taken); the bonus is a
// personal, single-use coupon.
import crypto from "crypto";

export const REFERRAL_REWARD = 200;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I

export function randomCode(length) {
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const isReferralCode = (code) => /^[A-Z0-9]{6,12}$/.test(String(code || "").toUpperCase());

// A person's own code, the same every time: "MM" + the last 4 digits of their phone + 4 characters
// from their user id (8 when there's no phone), e.g. MM3210K7QX. It can be shown and shared before
// the referral tables exist, and becomes their stored code once they do. Only the last 4 digits:
// the whole number would be in every link they share.
export function personalCode(userId, phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  const tail = digits.length >= 4 ? digits.slice(-4) : "";
  const hash = crypto.createHash("sha256").update(`mm-referral:${userId}`).digest();
  const unique = Array.from(hash.subarray(0, tail ? 4 : 8), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `MM${tail}${unique}`;
}

// The user's own invite code, stored on first use (their personal code unless it's taken)
export async function ensureReferralCode(db, userId, phone) {
  const existing = await db.from("referral_codes").select("code").eq("user_id", userId).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.code;
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = attempt === 0 ? personalCode(userId, phone) : `MM${randomCode(6)}`;
    const inserted = await db.from("referral_codes").insert({ user_id: userId, code }).select("code").single();
    if (!inserted.error) return inserted.data.code;
    if (inserted.error.code !== "23505") throw inserted.error; // not a duplicate
    const again = await db.from("referral_codes").select("code").eq("user_id", userId).maybeSingle();
    if (again.data) return again.data.code; // created by a parallel request
  }
  throw new Error("Could not create a referral code");
}

// A personal code shared before its owner's code was stored: find the owner among the users whose
// phone ends in those 4 digits, and store the code for them
async function ownerOfPersonalCode(db, code) {
  const m = /^MM(\d{4})[A-Z2-9]{4}$/.exec(code);
  if (!m) return null;
  const { data: users } = await db.from("users").select("id, phone").like("phone", `%${m[1]}`).limit(1000);
  const owner = (users || []).find((u) => personalCode(u.id, u.phone) === code);
  if (!owner) return null;
  await db.from("referral_codes").insert({ user_id: owner.id, code });
  return { user_id: owner.id };
}

// Called at a first login: link the new user to whoever invited them (never fails the login)
export async function recordReferral(db, code, newUserId) {
  if (!isReferralCode(code) || !newUserId) return;
  const wanted = String(code).toUpperCase();
  let { data: owner } = await db.from("referral_codes").select("user_id").eq("code", wanted).maybeSingle();
  if (!owner?.user_id) owner = await ownerOfPersonalCode(db, wanted);
  if (!owner?.user_id || owner.user_id === newUserId) return;
  const { data: row, error } = await db.from("referrals").insert({ referrer_id: owner.user_id, referred_id: newUserId }).select("id, referrer_id, referred_id").single();
  if (error) {
    if (error.code !== "23505") console.error("Referral not recorded:", error.message);
    return;
  }
  // The inviter's ₹200 straight away (if the coupon can't be made now, it's retried when either of
  // them next opens their dashboard)
  await rewardReferral(db, row);
}

// The discount_type a flat (₹) coupon uses in this database, copied from an existing one
async function flatDiscountType(db) {
  const { data } = await db.from("coupons").select("discount_type").neq("discount_type", "percentage").limit(1);
  return data?.[0]?.discount_type || "fixed";
}

// Give the inviter their ₹200 for one referral: claim it (joined → rewarded) first so it can only
// happen once, then create the coupon; if the coupon can't be created, hand the claim back so the
// next try can have it.
async function rewardReferral(db, r, cache = {}) {
  const now = new Date().toISOString();
  const { data: claimed } = await db.from("referrals").update({ status: "rewarded", rewarded_at: now }).eq("id", r.id).eq("status", "joined").select("id");
  if (!claimed?.length) return false; // already given (or another request got there first)

  cache.discountType ??= await flatDiscountType(db);
  const bonus = {
    code: `MMREF${randomCode(6)}`,
    description: `Referral bonus: ₹${REFERRAL_REWARD} off your next booking`,
    discount_type: cache.discountType,
    discount_value: REFERRAL_REWARD,
    min_amount: 0,
    is_active: true,
    valid_from: now,
    usage_limit: 1,
    used_count: 0,
    is_single_use: true,
    assigned_user_id: r.referrer_id,
    show_in_dashboard: false,
  };
  const { error: couponError } = await db.from("coupons").insert([bonus]);
  if (couponError) {
    console.error("Referral bonus coupon not created:", couponError.message);
    await db.from("referrals").update({ status: "joined", rewarded_at: null }).eq("id", r.id); // retried later
    return false;
  }
  await db.from("referrals").update({ referrer_coupon: bonus.code }).eq("id", r.id);
  return true;
}

// Any referral still waiting for its ₹200 (the coupon couldn't be made at sign-up, or the friend
// joined before the reward moved to sign-up): give it now. Called when either person opens their
// dashboard; safe on every visit.
export async function settleReferrals(db, userId) {
  const { data: open, error } = await db
    .from("referrals")
    .select("id, referrer_id, referred_id")
    .eq("status", "joined")
    .or(`referrer_id.eq.${userId},referred_id.eq.${userId}`);
  if (error) throw error;
  const cache = {};
  for (const r of open || []) await rewardReferral(db, r, cache);
}

// The inviter's bonuses from their referral rows ({ referrer_coupon, rewarded_at }), newest first,
// with whether each has been used on a paid booking
export async function listBonuses(db, userId, rows) {
  const earned = rows.filter((r) => r.referrer_coupon).sort((a, b) => String(b.rewarded_at).localeCompare(String(a.rewarded_at)));
  if (!earned.length) return [];
  const { data: used } = await db
    .from("bookings")
    .select("id, booking_code, applied_coupon, created_at")
    .eq("user_id", userId)
    .in("status", ["confirmed", "completed"])
    .in("applied_coupon", earned.map((r) => r.referrer_coupon));
  const usedOn = new Map((used || []).map((b) => [b.applied_coupon, { bookingCode: b.booking_code || `#${b.id}`, date: b.created_at }]));
  return earned.map((r) => ({
    code: r.referrer_coupon,
    value: REFERRAL_REWARD,
    earnedAt: r.rewarded_at,
    used: usedOn.has(r.referrer_coupon),
    usedOn: usedOn.get(r.referrer_coupon) || null,
  }));
}
