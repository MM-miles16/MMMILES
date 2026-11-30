"use client";
// The bell in the top bar, in the host view: notifications from the MM Miles host team
// (/api/dashboard/host/updates, pinned first). A small count shows how many are new on this
// device; opening the panel (or Updates) marks them read. Each one opens Updates; "See all
// updates" too. The panel drops down under the bell and closes on Esc or a click outside.
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Lightbulb, Megaphone, Pin, TriangleAlert } from "lucide-react";
import { day } from "../../shared";
import { useHostApi } from "./hostShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const SEEN_KEY = "mm_host_seen_updates";
const TONE = { important: TriangleAlert, tip: Lightbulb, info: Megaphone };

// Which updates this device has seen (a convenience; nothing depends on it)
function readSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]").map(String));
  } catch {
    return new Set();
  }
}
export function markUpdatesSeen(ids) {
  try {
    const seen = readSeen();
    ids.forEach((id) => seen.add(String(id)));
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-200)));
  } catch {}
  window.dispatchEvent(new Event("host-updates-seen"));
}

export default function HostBell({ data, open: openSection, active, onUnread }) {
  const api = useHostApi("/api/dashboard/host/updates", data);
  const list = api.data?.updates || [];
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => new Set());
  const [freshIds, setFreshIds] = useState(() => new Set()); // new when the panel opened
  const wrapRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const sync = () => setSeen(readSeen());
    sync();
    window.addEventListener("host-updates-seen", sync);
    return () => window.removeEventListener("host-updates-seen", sync);
  }, []);

  const unread = list.filter((u) => !seen.has(String(u.id))).length;
  useEffect(() => {
    onUnread?.(unread);
  }, [unread, onUnread]);

  const close = useCallback(() => setOpen(false), []);

  // Open: remember which were new, then mark them read
  const toggle = () => {
    if (open) return close();
    setFreshIds(new Set(list.filter((u) => !seen.has(String(u.id))).map((u) => String(u.id))));
    setOpen(true);
    if (list.length) markUpdatesSeen(list.map((u) => u.id));
  };

  // Esc and clicks outside close it; focus moves into the panel
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close();
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    const t = setTimeout(() => panelRef.current?.focus({ preventScroll: true }), 30);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, close]);

  const goUpdates = () => {
    close();
    openSection("host-updates");
  };

  return (
    <span className={hs.bellWrap} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.topIcon} ${open || active ? styles.topIconOn : ""}`}
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}
        aria-expanded={open}
        aria-controls="host-notifications"
        data-tip={open ? undefined : "Notifications"}
      >
        <Bell size={18} strokeWidth={2} aria-hidden="true" />
        {unread > 0 && (
          <span className={hs.bellCount} aria-hidden="true">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div id="host-notifications" className={hs.bellPanel} role="dialog" aria-label="Notifications" tabIndex={-1} ref={panelRef}>
          <div className={hs.bellHead}>
            <p className={hs.bellTitle}>Notifications</p>
            {freshIds.size > 0 && <span className={hs.bellSub}>{freshIds.size} new</span>}
          </div>

          {api.status === "loading" && <p className={hs.bellEmpty}>Loading…</p>}
          {api.status === "error" && <p className={hs.bellEmpty}>Couldn&apos;t load notifications.</p>}
          {api.data && list.length === 0 && <p className={hs.bellEmpty}>You&apos;re all caught up.</p>}

          {list.length > 0 && (
            <ul className={hs.bellList}>
              {list.map((u) => {
                const Icon = TONE[u.tone] || Megaphone;
                const isNew = freshIds.has(String(u.id));
                return (
                  <li key={u.id}>
                    <button type="button" className={`${hs.bellItem} ${isNew ? hs.bellNew : ""}`} onClick={goUpdates}>
                      <Icon size={16} strokeWidth={2} className={`${hs.bellIcon} ${u.tone === "important" ? hs.bellIconWarn : ""}`} aria-hidden="true" />
                      <span className={hs.bellText}>
                        <strong>{u.title}</strong>
                        <span className={hs.bellBody}>{u.body}</span>
                      </span>
                      <span className={hs.bellMeta}>
                        {u.pinned ? <Pin size={13} strokeWidth={2.2} aria-label="Pinned" /> : u.date ? day(u.date) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <button type="button" className={hs.bellFoot} onClick={goUpdates}>
            See all updates
          </button>
        </div>
      )}
    </span>
  );
}
