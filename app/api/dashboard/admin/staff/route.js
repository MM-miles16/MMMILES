// /api/dashboard/admin/staff — the MM Miles team, managed by admins (lib/staff.js).
//   GET    → { ready, owner: { phone, name }, staff: [{ id, name, phone, roles, active, addedAt, addedBy }],
//              roles: [{ key, name, sections, builtIn, people }], sections: [{ id, label }] }
//   POST   { name, phone, roles }         adds a person
//   PATCH  { id, name?, roles?, active? }  changes their name or roles, or switches them off / on
//   DELETE { id }                         removes them
// The owner (9945686287) is always the admin and isn't listed among the staff, so it can't be changed
// or removed. Roles are managed at /api/dashboard/admin/staff/roles.
import { NextResponse } from "next/server";
import { db, failed, notSetUp } from "@/lib/dashboardServer";
import { adminUser, fullName } from "@/lib/adminServer";
import { OWNER, SECTIONS, STAFF_SECTION, clearStaffCache, loadStaffTables } from "@/lib/staff";
import { last10 } from "@/lib/staffRoles";

export const dynamic = "force-dynamic";

const NOT_READY = "Adding staff isn't switched on yet: run supabase/migrations/20261130_staff.sql in Supabase first.";

async function view() {
  const { ready, roles, members } = await loadStaffTables();
  const { data: owner } = await db().from("customers").select("first_name, last_name, phone").or(`phone.eq.${OWNER},phone.eq.91${OWNER},phone.eq.+91${OWNER}`).limit(1);
  return {
    ready,
    owner: { phone: OWNER, name: fullName(owner?.[0]) || null },
    staff: members.map((m) => ({ id: m.id, name: m.name, phone: last10(m.phone), roles: m.roles || [], active: m.active !== false, addedAt: m.created_at, addedBy: m.added_by || null })),
    roles: roles.map((r) => ({ ...r, people: members.filter((m) => (m.roles || []).includes(r.key)).length })),
    sections: SECTIONS.map((s) => ({ ...s, adminOnly: s.id === STAFF_SECTION })),
  };
}

export async function GET(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  try {
    return NextResponse.json(await view());
  } catch (err) {
    console.error("Staff list error:", err);
    return failed();
  }
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Name and roles from a request, checked against the roles that exist
async function cleanFields(body, { partial = false } = {}) {
  const out = {};
  if (!partial || body.name !== undefined) {
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 60) return { error: "Enter their name." };
    out.name = name;
  }
  if (!partial || body.roles !== undefined) {
    const { roles } = await loadStaffTables();
    const keys = [...new Set((Array.isArray(body.roles) ? body.roles : []).map(String))];
    if (!keys.length) return { error: "Choose at least one role." };
    if (keys.some((k) => !roles.some((r) => r.key === k))) return { error: "That role doesn't exist any more. Please choose again." };
    out.roles = keys;
  }
  if (partial && body.active !== undefined) out.active = body.active === true;
  return { fields: out };
}

export async function POST(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  if (!body) return failed("Something was missing. Please try again.", 400);
  const phone = last10(body.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) return failed("Enter their 10-digit mobile number.", 400);
  if (phone === OWNER) return failed("This number is the owner and is always the admin.", 400);
  try {
    const { fields, error } = await cleanFields(body);
    if (error) return failed(error, 400);
    const { error: e } = await db().from("staff_members").insert({ phone, ...fields, added_by: gate.who });
    if (e) {
      if (notSetUp(e)) return failed(NOT_READY, 409);
      if (e.code === "23505") return failed("This number is already on the team.", 409);
      throw e;
    }
    clearStaffCache();
    return NextResponse.json(await view());
  } catch (err) {
    console.error("Staff add error:", err);
    return failed();
  }
}

export async function PATCH(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  if (!body?.id) return failed("Something was missing. Please try again.", 400);
  try {
    const { fields, error } = await cleanFields(body, { partial: true });
    if (error) return failed(error, 400);
    const { data, error: e } = await db().from("staff_members").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", body.id).select("id");
    if (e) {
      if (notSetUp(e)) return failed(NOT_READY, 409);
      throw e;
    }
    if (!data?.length) return failed("This person isn't on the team any more.", 404);
    clearStaffCache();
    return NextResponse.json(await view());
  } catch (err) {
    console.error("Staff change error:", err);
    return failed();
  }
}

export async function DELETE(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  if (!body?.id) return failed("Something was missing. Please try again.", 400);
  try {
    const { error: e } = await db().from("staff_members").delete().eq("id", body.id);
    if (e) {
      if (notSetUp(e)) return failed(NOT_READY, 409);
      throw e;
    }
    clearStaffCache();
    return NextResponse.json(await view());
  } catch (err) {
    console.error("Staff remove error:", err);
    return failed();
  }
}
