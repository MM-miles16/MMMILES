// /api/dashboard/admin/staff/roles — roles the admin creates and what each one opens (lib/staff.js).
//   POST   { name, sections }        creates a role
//   PATCH  { key, name?, sections? } changes a role (Manager and Finance too; Admin always opens everything)
//   DELETE { key }                   deletes a role the admin created (it's taken off everyone who had it)
// Every answer is the whole staff view, as GET /api/dashboard/admin/staff gives it. Managing the team
// (the Staff section) belongs to the Admin role only, so no other role can open it.
import { NextResponse } from "next/server";
import { db, failed, notSetUp } from "@/lib/dashboardServer";
import { adminUser } from "@/lib/adminServer";
import { BUILT_IN, SECTION_IDS, STAFF_SECTION, clearStaffCache, loadStaffTables } from "@/lib/staff";
import { GET as staffView } from "../route";

export const dynamic = "force-dynamic";

const NOT_READY = "Roles can't be changed yet: run supabase/migrations/20261130_staff.sql in Supabase first.";

const keyFor = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);

function cleanSections(list) {
  const ids = [...new Set((Array.isArray(list) ? list : []).map(String))].filter((s) => SECTION_IDS.includes(s) && s !== STAFF_SECTION);
  return ids.length ? SECTION_IDS.filter((s) => ids.includes(s)) : null;
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// a missing table → the "run the SQL first" answer; any other error is thrown to the catch below
function check(error) {
  if (!error) return null;
  if (notSetUp(error)) return failed(NOT_READY, 409);
  throw error;
}

export async function POST(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  const name = String(body?.name || "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return failed("Give the role a name.", 400);
  const key = keyFor(name);
  if (key.length < 2) return failed("Use letters or numbers in the role's name.", 400);
  const sections = cleanSections(body?.sections);
  if (!sections) return failed("Choose at least one section this role can open.", 400);
  try {
    const { roles } = await loadStaffTables();
    if (roles.some((r) => r.key === key || r.name.toLowerCase() === name.toLowerCase()) || BUILT_IN.some((b) => b.key === key)) return failed("There's already a role with this name.", 409);
    const { error } = await db().from("staff_roles").insert({ key, name, sections, built_in: false });
    if (error) {
      if (error.code === "23505") return failed("There's already a role with this name.", 409);
      return check(error);
    }
    clearStaffCache();
    return staffView(request);
  } catch (err) {
    console.error("Role add error:", err);
    return failed();
  }
}

export async function PATCH(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  const key = String(body?.key || "");
  if (!key) return failed("Something was missing. Please try again.", 400);
  if (key === "admin") return failed("The Admin role always opens every section.", 400);
  const change = {};
  if (body.name !== undefined) {
    const name = String(body.name || "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 40) return failed("Give the role a name.", 400);
    change.name = name;
  }
  if (body.sections !== undefined) {
    const sections = cleanSections(body.sections);
    if (!sections) return failed("Choose at least one section this role can open.", 400);
    change.sections = sections;
  }
  try {
    const { roles } = await loadStaffTables();
    const role = roles.find((r) => r.key === key);
    if (!role) return failed("This role doesn't exist any more.", 404);
    // Manager and Finance live in the table too (added by the migration); upsert covers a missing row
    const { error } = await db()
      .from("staff_roles")
      .upsert({ key, name: change.name || role.name, sections: change.sections || role.sections, built_in: role.builtIn === true }, { onConflict: "key" });
    if (error) return check(error);
    clearStaffCache();
    return staffView(request);
  } catch (err) {
    console.error("Role change error:", err);
    return failed();
  }
}

export async function DELETE(request) {
  const gate = await adminUser(request, STAFF_SECTION);
  if (gate.error) return gate.error;
  const body = await readBody(request);
  const key = String(body?.key || "");
  if (!key) return failed("Something was missing. Please try again.", 400);
  if (BUILT_IN.some((b) => b.key === key)) return failed("Admin, Manager and Finance can't be deleted.", 400);
  try {
    // take it off everyone who has it, then delete it
    const { data: holders, error: e1 } = await db().from("staff_members").select("id, roles").contains("roles", [key]);
    if (e1) return check(e1);
    for (const m of holders || []) {
      const { error } = await db().from("staff_members").update({ roles: (m.roles || []).filter((r) => r !== key), updated_at: new Date().toISOString() }).eq("id", m.id);
      if (error) throw error;
    }
    const { error } = await db().from("staff_roles").delete().eq("key", key).eq("built_in", false);
    if (error) return check(error);
    clearStaffCache();
    return staffView(request);
  } catch (err) {
    console.error("Role delete error:", err);
    return failed();
  }
}
