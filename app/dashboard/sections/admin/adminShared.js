"use client";
// Pieces every Admin panel section uses: loading its API (or the example data with ?sample=1 in
// development), sending changes, and the classic building blocks in the host-panel look: figure
// tiles, filter segments, a search box and a hairline table that stacks into blocks on phones.
import { useEffect, useState } from "react";
import { CarFront, ChevronLeft, ChevronRight, Search as SearchIcon, UserRound } from "lucide-react";
import { Sheet, SkeletonRows, authHeaders, day, rupees, useApi } from "../../shared";
import { NumberPlate, initialsOf } from "../host/hostShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";
import ad from "../../admin.module.css";

// The admin's API, or the example data when the panel runs on samples (staff.samples)
export function useAdminApi(path, staff) {
  const sample = staff?.samples || null;
  const live = useApi(sample ? null : path);
  const [local, setLocal] = useState(() => (sample ? (sample[path] ?? null) : null));
  if (!sample) return live;
  return { status: "ready", data: local, reload: () => {}, replace: setLocal, sample: true };
}

// POST/PATCH/PUT with the login token; throws with the server's message
export async function adminSend(url, method, body) {
  const res = await fetch(url, { method, headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error || "Something went wrong. Please try again.");
  return json;
}

export const money = rupees;
export const count = (n) => Number(n || 0).toLocaleString("en-IN");

// "919876543210" → "+91 98765 43210"
export function phoneText(p) {
  const ten = String(p || "").replace(/\D/g, "").slice(-10);
  return ten.length === 10 ? `+91 ${ten.slice(0, 5)} ${ten.slice(5)}` : p || "";
}

export function dayText(iso) {
  return iso ? day(iso) : "";
}

/* ---------- loading ---------- */

export function AdminLoad({ api, what }) {
  if (api.status === "loading") return <SkeletonRows count={3} height={110} />;
  if (api.status === "error")
    return (
      <div className={styles.notice} role="alert">
        <span>We couldn&apos;t load {what} right now.</span>
        <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={api.reload}>
          Try again
        </button>
      </div>
    );
  return null;
}

/* ---------- figures ---------- */

// [{ value, label, note, hot }]
export function Tiles({ items, cols = items.length }) {
  return (
    <div className={`${styles.tiles} ${ad[`tiles${cols}`] || ""}`}>
      {items.map((t) => (
        <div key={t.label} className={`${styles.tile} ${t.hot ? styles.tileHot : ""}`}>
          <span className={styles.tileValue}>{t.value}</span>
          <span className={styles.tileLabel}>{t.label}</span>
          {t.note && <span className={ad.tileNote}>{t.note}</span>}
        </div>
      ))}
    </div>
  );
}

/* ---------- filters ---------- */

// [{ key, label, count }]
export function Segment({ label, options, value, onChange }) {
  return (
    <div className={`${styles.segment} ${ad.segment}`} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="tab" aria-selected={value === o.key} className={`${styles.segBtn} ${value === o.key ? styles.segActive : ""}`} onClick={() => onChange(o.key)}>
          {o.label}
          {o.count != null && <span className={styles.segCount}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }) {
  return (
    <label className={ad.search}>
      <SearchIcon size={16} strokeWidth={2} aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

// A row of filters above a list: segments on the left, search on the right
export function Bar({ children }) {
  return <div className={ad.bar}>{children}</div>;
}

export const CITY_OPTIONS = (counts = {}) => [
  { key: "all", label: "All", count: counts.all },
  { key: "Chennai", label: "Chennai", count: counts.Chennai },
  { key: "Bengaluru", label: "Bengaluru", count: counts.Bengaluru },
];

export const matches = (q, ...fields) => {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const digits = s.replace(/\D/g, "");
  return fields.some((f) => {
    const t = String(f || "").toLowerCase();
    return t.includes(s) || (digits.length >= 3 && t.replace(/\D/g, "").includes(digits));
  });
};

/* ---------- cells ---------- */

export function Person({ name, phone, sub }) {
  const known = name && name !== "Customer" && name !== "A friend";
  return (
    <span className={ad.person}>
      <span className={ad.avatar} aria-hidden="true">
        {known ? initialsOf(name) : <UserRound size={16} strokeWidth={1.9} />}
      </span>
      <span className={ad.personText}>
        <strong>{name || "No name yet"}</strong>
        {phone && <span>{phoneText(phone)}</span>}
        {sub && <span>{sub}</span>}
      </span>
    </span>
  );
}

export function CarCell({ car, sub }) {
  return (
    <span className={ad.car}>
      <span className={ad.thumb}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {car.image ? <img src={car.image} alt="" /> : <CarFront size={18} strokeWidth={1.8} aria-hidden="true" />}
      </span>
      <span className={ad.carText}>
        <strong>{car.name}</strong>
        {car.plate ? <NumberPlate plate={car.plate} className={hs.realPlateSm} /> : sub ? <span>{sub}</span> : null}
      </span>
    </span>
  );
}

// Two lines in a cell: a main value and a small note under it
export function Two({ main, note, muted }) {
  return (
    <span className={ad.two}>
      <strong className={muted ? ad.mutedValue : ""}>{main}</strong>
      {note && <span>{note}</span>}
    </span>
  );
}

/* ---------- a classic table ---------- */

// columns: [{ key, label, cell(row), right, wide (full width on phones), act (buttons) }]
// step: show this many rows, and "View more" adds that many again (limit: a "Show all" toggle instead)
// On computers: a hairline table. On phones: each row is a block; the first column across the top,
// then the others two by two with their labels.
export function DataTable({ caption, columns, rows, rowKey, limit = 0, more, step = 0 }) {
  const [all, setAll] = useState(false);
  const [count, setCount] = useState(step);
  const shown = step ? rows.slice(0, count) : limit && !all ? rows.slice(0, limit) : rows;
  return (
    <>
      <div className={`${hs.sched} ${ad.tableWrap}`}>
        <table className={`${hs.schedTable} ${ad.table}`}>
          <caption className={styles.srOnly}>{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={c.right ? ad.right : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={rowKey ? rowKey(r) : i}>
                {columns.map((c, n) => (
                  <td key={c.key} className={[n === 0 ? ad.first : "", c.right ? ad.right : "", c.wide ? ad.wide : "", c.act ? ad.act : ""].filter(Boolean).join(" ") || undefined}>
                    {n > 0 && c.label && !c.act && <span className={hs.schedLabel}>{c.label}</span>}
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {step > 0 && rows.length > count && (
        <button type="button" className={ad.showAll} onClick={() => setCount(count + step)}>
          View more
        </button>
      )}
      {!step && limit > 0 && rows.length > limit && (
        <button type="button" className={ad.showAll} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : more || `Show all ${rows.length}`}
        </button>
      )}
    </>
  );
}

/* ---------- a panel (card with a title row) ---------- */

export function Panel({ title, action, children, className = "" }) {
  return (
    <section className={`${ad.panel} ${className}`}>
      <div className={ad.panelHead}>
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Text-only link button (Open …)
export function LinkBtn({ children, onClick }) {
  return (
    <button type="button" className={hs.upLink} onClick={onClick}>
      {children}
    </button>
  );
}

/* ---------- photos open in a pop-up, not a new tab ---------- */

// openPhoto(urls, index, title) from anywhere in the admin panel; <PhotoViewer /> (once per section)
// shows it, with arrows (and the ← → keys) when there are several.
export const openPhoto = (urls, index = 0, title = "Photo") => window.dispatchEvent(new CustomEvent("admin-photo", { detail: { urls: [].concat(urls).filter(Boolean), index, title } }));

export function PhotoViewer() {
  const [shown, setShown] = useState(null); // { urls, index, title }
  useEffect(() => {
    const on = (e) => setShown(e.detail);
    window.addEventListener("admin-photo", on);
    return () => window.removeEventListener("admin-photo", on);
  }, []);
  const many = shown?.urls.length > 1;
  const move = (step) => setShown((v) => ({ ...v, index: (v.index + step + v.urls.length) % v.urls.length }));
  useEffect(() => {
    if (!many) return;
    const key = (e) => (e.key === "ArrowRight" ? move(1) : e.key === "ArrowLeft" ? move(-1) : null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [many]);
  if (!shown) return null;
  return (
    <Sheet open onClose={() => setShown(null)} title={shown.title} lead={many ? `${shown.index + 1} of ${shown.urls.length}` : null} wide className={ad.viewer}>
      <div className={ad.viewerFrame}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shown.urls[shown.index]} alt={shown.title} />
        {many && (
          <>
            <button type="button" className={`${ad.viewerArrow} ${ad.viewerPrev}`} onClick={() => move(-1)} aria-label="Previous photo">
              <ChevronLeft size={20} strokeWidth={2.2} />
            </button>
            <button type="button" className={`${ad.viewerArrow} ${ad.viewerNext}`} onClick={() => move(1)} aria-label="Next photo">
              <ChevronRight size={20} strokeWidth={2.2} />
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
