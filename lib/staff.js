// The MM Miles team and what each person can open in the Admin panel (server only).
//   Owner   9945686287 is always the admin (user, 2026-11-30): every section, can't be removed.
//   Staff   people the admin adds (staff_members), each with one or more roles.
//   Roles   a role is a name and the Admin sections it opens (staff_roles). Built in: Admin (all),
//           Manager, Finance; the admin can create more and change what they open. Staff (managing
//           the team) is for the Admin role only.
// Tables: supabase/migrations/20261130_staff.sql. Until it runs, only the owner (and the numbers in
// lib/staffRoles.js) have the panel. Read with a 30-second cache; every change clears it.
import { db, notSetUp } from "./dashboardServer";
import { last10, staffRoles } from "./staffRoles";

export const OWNER = "9945686287";

// Every Admin panel section, in menu order (ids match app/dashboard/page.js)
export const SECTIONS = [
  { id: "admin", label: "Overview" },
  { id: "admin-approvals", label: "Approvals" },
  { id: "admin-transactions", label: "Transactions" },
  { id: "admin-payouts", label: "Payouts" },
  { id: "admin-cars", label: "Cars" },
  { id: "admin-hosts", label: "Hosts" },
  { id: "admin-users", label: "Users" },
  { id: "admin-referrals", label: "Referrals" },
  { id: "admin-docs", label: "Documents" },
  { id: "admin-staff", label: "Staff" },
];
export const SECTION_IDS = SECTIONS.map((s) => s.id);
export const STAFF_SECTION = "admin-staff"; // the Admin role only

export const BUILT_IN = [
  { key: "admin", name: "Admin", sections: SECTION_IDS, builtIn: true },
  { key: "manager", name: "Manager", sections: ["admin", "admin-approvals", "admin-cars", "admin-hosts", "admin-users", "admin-referrals", "admin-docs"], builtIn: true },
  { key: "finance", name: "Finance", sections: ["admin", "admin-transactions", "admin-payouts"], builtIn: true },
];

let cache = null; // { at, ready, roles, members }
export const clearStaffCache = () => {
  cache = null;
};

// → { ready, roles: [{ key, name, sections, builtIn }], members: [staff_members rows] }
export async function loadStaffTables() {
  if (cache && Date.now() - cache.at < 30000) return cache;
  const [r, m] = await Promise.all([db().from("staff_roles").select("*").order("created_at"), db().from("staff_members").select("*").order("created_at")]);
  if (r.error || m.error) {
    const err = r.error || m.error;
    if (!notSetUp(err)) throw err;
    cache = { at: Date.now(), ready: false, roles: BUILT_IN, members: [] };
    return cache;
  }
  const fromDb = new Map((r.data || []).map((x) => [x.key, { key: x.key, name: x.name, sections: (x.sections || []).filter((s) => SECTION_IDS.includes(s)), builtIn: x.built_in === true }]));
  // built-in roles always exist; the Admin role always opens everything
  const roles = [
    ...BUILT_IN.map((b) => (b.key === "admin" ? b : { ...b, ...(fromDb.get(b.key) || {}), builtIn: true })),
    ...[...fromDb.values()].filter((x) => !BUILT_IN.some((b) => b.key === x.key)).map((x) => ({ ...x, sections: x.sections.filter((s) => s !== STAFF_SECTION) })),
  ];
  cache = { at: Date.now(), ready: true, roles, members: m.data || [] };
  return cache;
}

// What a phone number can open → { roles, sections, owner, name }
export async function staffAccess(phone) {
  const p = last10(phone);
  if (!p) return { roles: [], sections: [], owner: false, name: null };
  if (p === OWNER) return { roles: ["admin"], sections: SECTION_IDS, owner: true, name: null };
  const { roles, members } = await loadStaffTables();
  const member = members.find((m) => m.active !== false && last10(m.phone) === p);
  // numbers kept in lib/staffRoles.js still count (their staff roles only)
  const keys = [...new Set([...(member?.roles || []), ...staffRoles(p).filter((r) => r !== "host")])];
  const sections = new Set();
  for (const k of keys) for (const s of roles.find((r) => r.key === k)?.sections || []) sections.add(s);
  return { roles: keys, sections: SECTION_IDS.filter((s) => sections.has(s)), owner: false, name: member?.name || null };
}
