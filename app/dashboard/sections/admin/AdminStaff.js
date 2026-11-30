"use client";
// Admin panel: Staff (the Admin role only). The owner (9945686287) on top, always the admin; below,
// the people the admin adds (managers, finance, other admins…) with their roles; then the roles and
// which sections each opens. The admin adds people, changes their roles, switches them off or
// removes them, and creates roles (Admin always opens everything; Staff is for admins only).
import { useState } from "react";
import { ShieldCheck, UserCog } from "lucide-react";
import { Empty, Head, Sheet, day } from "../../shared";
import { AdminLoad, DataTable, Person, Two, adminSend, phoneText, useAdminApi } from "./adminShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";
import ad from "../../admin.module.css";

const API = "/api/dashboard/admin/staff";

export default function AdminStaff({ staff, onBack }) {
  const api = useAdminApi(API, staff);
  const [person, setPerson] = useState(null); // {} to add, a person to edit
  const [role, setRole] = useState(null); // {} to create, a role to edit
  const d = api.data;
  const roleName = (k) => d?.roles.find((r) => r.key === k)?.name || k;
  const sectionName = (id) => d?.sections.find((s) => s.id === id)?.label || id;

  return (
    <section aria-labelledby="dash-title">
      <Head
        title="Staff"
        lead="Who can open the Admin panel, and what each role can see."
        onBack={onBack}
        backLabel="Admin"
        action={
          d && (
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setPerson({})} disabled={!d.ready}>
              Add staff
            </button>
          )
        }
      />
      <AdminLoad api={api} what="the team" />
      {d && (
        <>
          {!d.ready && (
            <div className={styles.notice} role="status">
              <span>Adding staff and roles starts once supabase/migrations/20261130_staff.sql is run in Supabase. Until then only the owner can open the Admin panel.</span>
            </div>
          )}

          <div className={ad.owner}>
            <span className={ad.ownerIcon} aria-hidden="true">
              <ShieldCheck size={20} strokeWidth={1.9} />
            </span>
            <span className={ad.ownerText}>
              <strong>{d.owner.name || "Owner"}</strong>
              <span>{phoneText(d.owner.phone)}</span>
            </span>
            <span className={ad.ownerRole}>
              <span className={`${styles.chip} ${styles.chipMuted}`}>Admin</span>
              <span>Owner. Always the admin, opens everything.</span>
            </span>
          </div>

          <h2 className={styles.subhead}>Team</h2>
          {d.staff.length === 0 ? (
            <Empty Icon={UserCog} title="No staff yet" text="Add a manager or someone from finance, and choose what they can open." />
          ) : (
            <DataTable
              caption="Team"
              rows={d.staff}
              rowKey={(p) => p.id}
              columns={[
                { key: "who", label: "Person", cell: (p) => <Person name={p.name} phone={p.phone} /> },
                {
                  key: "roles",
                  label: "Roles",
                  wide: true,
                  cell: (p) => (
                    <span className={ad.roleChips}>
                      {p.roles.map((k) => (
                        <span key={k} className={`${styles.chip} ${styles.chipMuted}`}>
                          {roleName(k)}
                        </span>
                      ))}
                    </span>
                  ),
                },
                { key: "added", label: "Added", cell: (p) => <Two main={p.addedAt ? day(p.addedAt) : ""} note={p.addedBy ? `By ${p.addedBy}` : null} /> },
                { key: "status", label: "Status", cell: (p) => <span className={`${styles.chip} ${p.active ? styles.chipPaid : styles.chipMuted}`}>{p.active ? "Active" : "Switched off"}</span> },
                {
                  key: "act",
                  label: "Edit",
                  act: true,
                  cell: (p) => (
                    <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setPerson(p)} disabled={!d.ready}>
                      Edit
                    </button>
                  ),
                },
              ]}
            />
          )}

          <div className={ad.rolesHead}>
            <h2 className={styles.subhead}>Roles</h2>
            <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setRole({})} disabled={!d.ready}>
              Create a role
            </button>
          </div>
          <ul className={ad.roleList}>
            {d.roles.map((r) => (
              <li key={r.key} className={ad.roleCard}>
                <div className={ad.roleTop}>
                  <span>
                    <strong>{r.name}</strong>
                    <span>
                      {r.key === "admin" ? "Built in. Opens everything." : r.builtIn ? "Built in" : "Made by the admin"} | {r.people} {r.people === 1 ? "person" : "people"}
                    </span>
                  </span>
                  {r.key !== "admin" && (
                    <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setRole(r)} disabled={!d.ready}>
                      Edit
                    </button>
                  )}
                </div>
                <span className={ad.roleChips}>
                  {r.sections.map((id) => (
                    <span key={id} className={ad.sectionTag}>
                      {sectionName(id)}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <PersonSheet person={person} data={d} sample={api.sample} onClose={() => setPerson(null)} onDone={(next) => {
          setPerson(null);
          api.replace(next);
        }}
      />
      <RoleSheet role={role} data={d} sample={api.sample} onClose={() => setRole(null)} onDone={(next) => {
          setRole(null);
          api.replace(next);
        }}
      />
    </section>
  );
}

/* ---------- add or edit a person ---------- */

function PersonSheet({ person, data, sample, onClose, onDone }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [roles, setRoles] = useState([]);
  const [active, setActive] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);
  const id = person ? person.id ?? "new" : null;
  if (id !== key) {
    setKey(id);
    setName(person?.name || "");
    setPhone(person?.phone || "");
    setRoles(person?.roles || []);
    setActive(person?.active !== false);
    setRemoving(false);
    setBusy(false);
    setError("");
  }
  if (!person || !data) return null;
  const adding = person.id == null;

  // the example data answers here; the server answers otherwise
  const local = (method, body) => {
    let staff = data.staff;
    if (method === "POST") staff = [...staff, { id: Date.now(), name: body.name, phone: body.phone, roles: body.roles, active: true, addedAt: new Date().toISOString(), addedBy: "You" }];
    if (method === "PATCH") staff = staff.map((p) => (p.id === body.id ? { ...p, ...body } : p));
    if (method === "DELETE") staff = staff.filter((p) => p.id !== body.id);
    return { ...data, staff, roles: data.roles.map((r) => ({ ...r, people: staff.filter((p) => p.roles.includes(r.key)).length })) };
  };
  const call = async (method, body) => {
    setBusy(true);
    setError("");
    try {
      onDone(sample ? local(method, body) : await adminSend(API, method, body));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const ten = phone.replace(/\D/g, "").slice(-10);
    if (name.trim().length < 2) return setError("Enter their name.");
    if (adding && !/^[6-9]\d{9}$/.test(ten)) return setError("Enter their 10-digit mobile number.");
    if (!roles.length) return setError("Choose at least one role.");
    call(adding ? "POST" : "PATCH", adding ? { name: name.trim(), phone: ten, roles } : { id: person.id, name: name.trim(), roles, active });
  };

  // any change clears the last message
  const toggle = (k) => {
    setError("");
    setRoles(roles.includes(k) ? roles.filter((x) => x !== k) : [...roles, k]);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={adding ? "Add staff" : `Edit ${person.name}`}
      lead={adding ? "They log in with this number as usual and see the Admin panel with what their roles open." : phoneText(person.phone)}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        removing ? (
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={() => setRemoving(false)}>
              Keep
            </button>
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} onClick={() => call("DELETE", { id: person.id })}>
              Remove {person.name}
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
              {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
              {adding ? "Add to the team" : "Save"}
            </button>
          </>
        )
      }
    >
      {removing ? (
        <p className={ad.confirm}>Remove {person.name} from the team? They can&apos;t open the Admin panel any more. Their own account stays.</p>
      ) : (
        <>
          <div className={styles.fieldRow}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Name</span>
              <input className={styles.input} value={name} maxLength={60} onChange={(e) => (setError(""), setName(e.target.value))} placeholder="Their name" autoComplete="off" />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Mobile number</span>
              <input className={styles.input} value={phone} inputMode="numeric" maxLength={14} onChange={(e) => (setError(""), setPhone(e.target.value))} placeholder="10-digit number" disabled={!adding} autoComplete="off" />
            </label>
          </div>
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>Roles</legend>
            <div className={hs.choiceRow}>
              {data.roles.map((r) => (
                <button key={r.key} type="button" aria-pressed={roles.includes(r.key)} className={`${hs.choice} ${roles.includes(r.key) ? hs.choiceOn : ""}`} onClick={() => toggle(r.key)}>
                  {r.name}
                </button>
              ))}
            </div>
          </fieldset>
          {!adding && (
            <>
              <label className={ad.check}>
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                <span>Can open the Admin panel (switch off to pause their access)</span>
              </label>
              <button type="button" className={ad.textBtn} onClick={() => setRemoving(true)}>
                Remove from the team
              </button>
            </>
          )}
        </>
      )}
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}

/* ---------- create or edit a role ---------- */

function RoleSheet({ role, data, sample, onClose, onDone }) {
  const [name, setName] = useState("");
  const [sections, setSections] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);
  const id = role ? role.key ?? "new" : null;
  if (id !== key) {
    setKey(id);
    setName(role?.name || "");
    setSections(role?.sections || ["admin"]);
    setDeleting(false);
    setBusy(false);
    setError("");
  }
  if (!role || !data) return null;
  const creating = role.key == null;
  const choices = data.sections.filter((s) => !s.adminOnly);

  const local = (method, body) => {
    let roles = data.roles;
    let staff = data.staff;
    if (method === "POST") roles = [...roles, { key: body.name.toLowerCase().replace(/[^a-z0-9]+/g, "_"), name: body.name, sections: body.sections, builtIn: false, people: 0 }];
    if (method === "PATCH") roles = roles.map((r) => (r.key === body.key ? { ...r, ...body } : r));
    if (method === "DELETE") {
      roles = roles.filter((r) => r.key !== body.key);
      staff = staff.map((p) => ({ ...p, roles: p.roles.filter((k) => k !== body.key) }));
    }
    return { ...data, roles, staff };
  };
  const call = async (method, body) => {
    setBusy(true);
    setError("");
    try {
      onDone(sample ? local(method, body) : await adminSend(`${API}/roles`, method, body));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Give the role a name.");
    if (!sections.length) return setError("Choose at least one section this role can open.");
    call(creating ? "POST" : "PATCH", creating ? { name: name.trim(), sections } : { key: role.key, name: name.trim(), sections });
  };
  const toggle = (s) => {
    setError("");
    setSections(sections.includes(s) ? sections.filter((x) => x !== s) : [...sections, s]);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={creating ? "Create a role" : `Edit ${role.name}`}
      lead="Choose the Admin panel sections people with this role can open. Staff stays with admins."
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        deleting ? (
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={() => setDeleting(false)}>
              Keep
            </button>
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} onClick={() => call("DELETE", { key: role.key })}>
              Delete {role.name}
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
              {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
              {creating ? "Create role" : "Save"}
            </button>
          </>
        )
      }
    >
      {deleting ? (
        <p className={ad.confirm}>
          Delete the {role.name} role? {role.people ? `It's taken off the ${role.people} ${role.people === 1 ? "person" : "people"} who have it.` : "Nobody has it."}
        </p>
      ) : (
        <>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Role name</span>
            <input className={styles.input} value={name} maxLength={40} onChange={(e) => (setError(""), setName(e.target.value))} placeholder="e.g. Operations" autoComplete="off" disabled={!creating && role.builtIn} />
          </label>
          <fieldset className={styles.field}>
            <legend className={styles.fieldLabel}>Can open</legend>
            <div className={hs.choiceRow}>
              {choices.map((s) => (
                <button key={s.id} type="button" aria-pressed={sections.includes(s.id)} className={`${hs.choice} ${sections.includes(s.id) ? hs.choiceOn : ""}`} onClick={() => toggle(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>
          {!creating && !role.builtIn && (
            <button type="button" className={ad.textBtn} onClick={() => setDeleting(true)}>
              Delete this role
            </button>
          )}
        </>
      )}
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}
