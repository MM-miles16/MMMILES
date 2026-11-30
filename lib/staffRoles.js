// Staff panels in the dashboard (server only). The numbers are kept here, never in the browser, and
// every panel API checks them on the server.
//   host     the Host panel (verified hosts get it anyway, see lib/hostServer.js)
//   admin    the Admin panel (lib/adminServer.js); 9945686287 is the admin (user, 2026-11-30)
//   finance  transactions and payouts in the Admin panel (a finance dashboard comes later)
//   manager  panel still to come
// Numbers are the 10-digit mobile number without +91.
const STAFF = {
  "9945686287": ["host", "admin", "finance", "manager"],
};

// "919945686287", "+91 99456 86287" or "9945686287" → "9945686287"
export const last10 = (phone) => String(phone || "").replace(/\D/g, "").slice(-10);

export function staffRoles(phone) {
  return STAFF[last10(phone)] || [];
}

export const hasRole = (phone, role) => staffRoles(phone).includes(role);

// The team, for the Admin panel's overview (admins only)
export const staffList = () => Object.entries(STAFF).map(([phone, roles]) => ({ phone, roles: [...roles] }));
