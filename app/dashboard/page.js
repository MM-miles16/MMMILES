"use client";
// Customer dashboard, in the landing page's design (ui.homeType gives it the homepage's type sizes
// and laptop scale). Eleven sections in three groups:
//   Travel  — My trips, Payments, My coupons, Car reviews
//   Account — Profile, Documents (DigiLocker), Saved addresses
//   More    — Refer & earn, Updates, Host your car, Support
// Hosts also have the host view (Overview, Bookings, My cars, Earnings), and the MM Miles team (the
// admin or finance staff role, lib/staffRoles.js) the Admin view (Overview, Approvals, Transactions,
// Payouts, Cars, Hosts, Users, Referrals, Documents). Views are never mixed: with two views one
// "Switch to …" button (just above Log out, in the sidebar and in the phone menu) changes the whole
// menu; with three, a small Travel | Hosting | Admin switch does. Everyone starts in the user view; the last view is
// remembered on the device, and a host section in the URL (?tab=hosting …) opens the host view.
// /api/dashboard/host decides on the server who is a host (a verified host, a host with cars, or
// the host staff role); nobody else ever sees the button. "Host your car" is left out for hosts.
// Desktop: an app frame — sidebar (logo, sections, log out) and a top bar (greeting, date,
// chat, updates, home, you) beside the open section (My trips by default). The site header is
// hidden there (data-dashboard-shell).
// Phones/tablets (app-style): /dashboard is an account menu; each section opens full-screen with a
// back button. Sections are in the URL (?tab=…) so the tab bar, checkout and login link straight in.
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Bell,
  CalendarCheck,
  CarFront,
  ChevronRight,
  CreditCard,
  Gift,
  House,
  KeyRound,
  LayoutDashboard,
  CalendarOff,
  ClipboardCheck,
  FileText,
  LifeBuoy,
  Megaphone,
  MessageSquareWarning,
  LogOut,
  MapPin,
  ReceiptIndianRupee,
  Star,
  Store,
  Users,
  Ticket,
  TicketPercent,
  UserCog,
  UserRound,
  Wallet,
} from "lucide-react";
import { makeAuthenticatedRequest } from "../../lib/customSupabaseClient";
import BotIcon from "../components/sitewide/BotIcon";
import Loading from "../components/Loading";
import ui from "../components/landing/ui.module.css";
import { authHeaders, initials, readToken, SkeletonRows, useApi } from "./shared";
import Trips from "./sections/Trips";
import Payments from "./sections/Payments";
import Coupons from "./sections/Coupons";
import Reviews from "./sections/Reviews";
import Profile from "./sections/Profile";
import Documents from "./sections/Documents";
import Addresses from "./sections/Addresses";
import Referrals from "./sections/Referrals";
import { Host, Support, Updates } from "./sections/More";
import HostHome from "./sections/host/HostHome";
import HostBookings from "./sections/host/HostBookings";
import HostCars from "./sections/host/HostCars";
import HostPayouts from "./sections/host/HostPayouts";
import HostApprovals from "./sections/host/HostApprovals";
import HostComplaints from "./sections/host/HostComplaints";
import HostPauses from "./sections/host/HostPauses";
import { HostDocuments, HostProfile, HostReferrals, HostSupport, HostUpdates } from "./sections/host/HostAccount";
import { hostSums } from "./sections/host/hostShared";
import HostBell from "./sections/host/HostBell";
import AdminHome from "./sections/admin/AdminHome";
import AdminApprovals from "./sections/admin/AdminApprovals";
import AdminTransactions from "./sections/admin/AdminTransactions";
import AdminPayouts from "./sections/admin/AdminPayouts";
import AdminDocs from "./sections/admin/AdminDocs";
import AdminStaff from "./sections/admin/AdminStaff";
import { AdminCars, AdminHosts, AdminReferrals, AdminUsers } from "./sections/admin/AdminLists";
import styles from "./dashboard.module.css";
import hs from "./host.module.css";

const GROUPS = [
  {
    title: "Travel",
    items: [
      { id: "orders", label: "My trips", Icon: Ticket },
      { id: "payments", label: "Payments", Icon: CreditCard },
      { id: "coupons", label: "My coupons", Icon: TicketPercent },
      { id: "reviews", label: "Car reviews", Icon: Star },
    ],
  },
  {
    title: "Account",
    items: [
      { id: "profile", label: "Profile", Icon: UserRound },
      { id: "documents", label: "Documents", Icon: BadgeCheck },
      { id: "addresses", label: "Saved addresses", Icon: MapPin },
    ],
  },
  {
    title: "More",
    items: [
      { id: "referrals", label: "Refer & earn", Icon: Gift },
      { id: "announcement", label: "Updates", Icon: Bell },
      { id: "host", label: "Host your car", Icon: KeyRound },
      { id: "support", label: "Support", Icon: LifeBuoy },
    ],
  },
];
const TAB_IDS = GROUPS.flatMap((g) => g.items.map((i) => i.id));

// The host view, for hosts only. Every section always shows (the user wants the full panel). Until
// supabase/migrations/20261128_host_panel.sql is applied, the sections that need it show their empty
// state and anything sent there says it isn't switched on yet.
const HOST_GROUPS_ALL = [
  {
    title: "Hosting",
    items: [
      { id: "hosting", label: "Overview", Icon: LayoutDashboard },
      { id: "host-bookings", label: "Bookings", Icon: CalendarCheck },
      { id: "host-cars", label: "My cars", Icon: CarFront },
      { id: "host-payouts", label: "Payouts", Icon: Wallet },
    ],
  },
  {
    title: "Requests and help",
    items: [
      { id: "host-approvals", label: "Approvals", Icon: ClipboardCheck },
      { id: "host-pauses", label: "Pauses", Icon: CalendarOff },
      { id: "host-complaints", label: "Complaints", Icon: MessageSquareWarning },
      { id: "host-support", label: "Support", Icon: LifeBuoy },
    ],
  },
  {
    title: "Your account",
    items: [
      { id: "host-profile", label: "Host profile", Icon: UserRound },
      { id: "host-documents", label: "Documents", Icon: FileText },
      { id: "host-referrals", label: "Refer a host", Icon: Gift },
      { id: "host-updates", label: "Updates", Icon: Megaphone },
    ],
  },
];
const HOST_IDS = HOST_GROUPS_ALL.flatMap((g) => g.items.map((i) => i.id));
const HOST_ALIASES = { "host-earnings": "host-payouts" }; // older links
// A host's user view: "Host your car" isn't needed (the switch takes them to their cars)
const TRAVEL_GROUPS_FOR_HOST = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.id !== "host") }));

// The Admin view, for the MM Miles team (2026-11-30). Which sections a person sees comes from their
// roles (/api/dashboard/staff, lib/staff.js); every admin API checks it again on the server.
const ADMIN_GROUPS_ALL = [
  {
    title: "Admin",
    items: [
      { id: "admin", label: "Overview", Icon: LayoutDashboard },
      { id: "admin-approvals", label: "Approvals", Icon: ClipboardCheck },
      { id: "admin-transactions", label: "Transactions", Icon: ReceiptIndianRupee },
      { id: "admin-payouts", label: "Payouts", Icon: Wallet },
    ],
  },
  {
    title: "Fleet and people",
    items: [
      { id: "admin-cars", label: "Cars", Icon: CarFront },
      { id: "admin-hosts", label: "Hosts", Icon: Store },
      { id: "admin-users", label: "Users", Icon: Users },
    ],
  },
  {
    title: "Records",
    items: [
      { id: "admin-referrals", label: "Referrals", Icon: Gift },
      { id: "admin-docs", label: "Documents", Icon: FileText },
      { id: "admin-staff", label: "Staff", Icon: UserCog },
    ],
  },
];
const ADMIN_IDS = ADMIN_GROUPS_ALL.flatMap((g) => g.items.map((i) => i.id));
const mayOpen = (id, sections) => sections.includes(id);
const adminGroups = (sections) => ADMIN_GROUPS_ALL.map((g) => ({ ...g, items: g.items.filter((i) => mayOpen(i.id, sections)) })).filter((g) => g.items.length);
// The phone tab bar's admin tabs: the first three of these the person can open
const ADMIN_TABS = ["admin", "admin-approvals", "admin-payouts", "admin-transactions", "admin-cars", "admin-hosts"];

// Which view a section belongs to ("host" = Host your car, which opens My cars for a host)
const viewOf = (id) => (ADMIN_IDS.includes(id) ? "admin" : HOST_IDS.includes(id) || id === "host" ? "host" : "travel");
const VIEW_NAME = { travel: "Travel", host: "Hosting", admin: "Admin" };

// The last view, remembered on this device only (a convenience; the server decides who's a host)
const VIEW_KEY = "mm_dashboard_view";
function rememberedView() {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === "host" || v === "admin" ? v : "travel";
  } catch {
    return "travel";
  }
}
function rememberView(v) {
  try {
    localStorage.setItem(VIEW_KEY, v);
  } catch {}
}

// Phones and tablets get the app-style account menu
function useCompact() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return compact;
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const compact = useCompact();
  const [authReady, setAuthReady] = useState(false);
  const [active, setActive] = useState(null);
  const [tripFilter, setTripFilter] = useState("all");
  const [hostFilter, setHostFilter] = useState("upcoming");
  const [adminTab, setAdminTab] = useState(null); // which list Approvals opens on
  const [callback, setCallback] = useState(null); // DigiLocker result (?status=…&error=…)
  const [trips, setTrips] = useState({ status: "loading", list: [] });
  const [profile, setProfile] = useState({ status: "loading", data: null, phone: "" });
  const [hosting, setHosting] = useState({ status: "loading", data: null }); // the Host panel
  const [view, setView] = useState("travel"); // "travel" | "host" (hosts) | "admin" (the team)
  const [staff, setStaff] = useState({ status: "loading", roles: [], sections: [], owner: false, samples: null }); // what the person can open in the Admin view
  const [hostUnread, setHostUnread] = useState(0); // new host notifications (the bell)

  useEffect(() => {
    setView(rememberedView());
  }, []);

  // Logged-in only
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/session");
        const data = res.ok ? await res.json() : null;
        if (data?.authenticated) setAuthReady(true);
        else router.push("/login?redirect=/dashboard");
      } catch {
        router.push("/login?redirect=/dashboard");
      }
    })();
  }, [router]);

  // ?tab=… opens that section; no tab = account menu (phones) or My trips (desktop)
  useEffect(() => {
    const tab = searchParams.get("tab");
    const id = HOST_ALIASES[tab] || tab;
    setActive(TAB_IDS.includes(id) || HOST_IDS.includes(id) || ADMIN_IDS.includes(id) ? id : null);
    const status = searchParams.get("status");
    if (tab === "documents" && (status === "success" || status === "failed")) {
      setCallback({ status, error: searchParams.get("error") });
    }
  }, [searchParams]);

  const loadTrips = useCallback(async () => {
    setTrips((t) => ({ ...t, status: "loading" }));
    // Development only: ?sample=1 shows example trips (sampleTrips.js) instead of real bookings
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("sample") === "1") {
      const { sampleTrips } = await import("./sampleTrips");
      setTrips({ status: "ready", list: sampleTrips() });
      return;
    }
    try {
      const res = await fetch("/api/dashboard/bookings", { headers: authHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = await res.json();
      setTrips({ status: "ready", list: Array.isArray(list) ? list : [] });
    } catch (err) {
      console.error("Error fetching trips:", err);
      setTrips({ status: "error", list: [] });
    }
  }, []);

  const loadProfile = useCallback(async () => {
    const me = readToken();
    if (!me?.sub) {
      setProfile({ status: "error", data: null, phone: "" });
      return;
    }
    try {
      const rows = await makeAuthenticatedRequest("GET", `customers?user_id=eq.${me.sub}&select=*`);
      const row = rows?.[0] || null;
      setProfile({ status: "ready", data: row, phone: row?.phone || me.phone_number || "" });
    } catch (err) {
      console.error("Error fetching profile:", err);
      setProfile({ status: "error", data: null, phone: me.phone_number || "" });
    }
  }, []);

  // Host panel data ({ isHost: false } for everyone who isn't a host)
  const loadHosting = useCallback(async () => {
    // Development only: ?sample=1 shows an example host (sampleHost.js) instead
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("sample") === "1") {
      const { sampleHost } = await import("./sampleHost");
      setHosting({ status: "ready", data: sampleHost() });
      return;
    }
    try {
      const res = await fetch("/api/dashboard/host", { headers: authHeaders(), cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setHosting({ status: "ready", data: await res.json() });
    } catch (err) {
      console.error("Error fetching hosting:", err);
      setHosting({ status: "error", data: null });
    }
  }, []);

  // Staff roles (the Admin view). Development only: ?sample=1 shows the Admin panel on example data.
  const loadStaff = useCallback(async () => {
    if (process.env.NODE_ENV === "development" && new URLSearchParams(window.location.search).get("sample") === "1") {
      const { sampleAdmin } = await import("./sampleAdmin");
      setStaff({ status: "ready", roles: ["admin"], sections: ADMIN_IDS, owner: true, samples: sampleAdmin() });
      return;
    }
    try {
      const res = await fetch("/api/dashboard/staff", { headers: authHeaders(), cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const sections = Array.isArray(json?.sections) ? json.sections.filter((id) => ADMIN_IDS.includes(id)) : [];
      setStaff({ status: "ready", roles: Array.isArray(json?.roles) ? json.roles : [], sections, owner: json?.owner === true, samples: null });
    } catch (err) {
      console.error("Error fetching staff roles:", err);
      setStaff({ status: "ready", roles: [], sections: [], owner: false, samples: null });
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    loadTrips();
    loadProfile();
    loadHosting();
    loadStaff();
  }, [authReady, loadTrips, loadProfile, loadHosting, loadStaff]);

  // Verification status for the menu, sidebar and profile (null until known / not set up yet)
  const kycApi = useApi(authReady ? "/api/dashboard/kyc" : null);
  const kyc = kycApi.status === "ready" ? kycApi.data : null;

  // Open a section (or the menu with null); keep the URL and the phone tab bar in step
  const go = (id, filter) => {
    setActive(id);
    if (filter) (id === "host-bookings" ? setHostFilter : id === "admin-approvals" ? setAdminTab : setTripFilter)(filter);
    const url = id ? `/dashboard?tab=${id}` : "/dashboard";
    if (compact) router.push(url);
    else router.replace(url, { scroll: false });
    window.dispatchEvent(new CustomEvent("dashboard-tab", { detail: id }));
    window.scrollTo({ top: 0 });
  };
  const toMenu = compact ? () => go(null) : undefined;

  const clearCallback = () => {
    setCallback(null);
    router.replace("/dashboard?tab=documents", { scroll: false });
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_profile");
    window.dispatchEvent(new Event("auth-change"));
    window.location.href = "/login";
  };

  const isHost = hosting.status === "ready" && hosting.data?.isHost === true;
  const hostData = isHost ? hosting.data : null;
  const sums = useMemo(() => (hostData ? hostSums(hostData) : null), [hostData]);
  const canAdmin = staff.sections.length > 0;
  const firstAdmin = ADMIN_IDS.find((id) => staff.sections.includes(id)) || "admin"; // where the Admin view opens
  // The open view: the section in the URL decides; with none, the remembered one (a view the person
  // can't have falls back to travel)
  const wanted = active ? viewOf(active) : view;
  const mode = wanted === "admin" ? (canAdmin ? "admin" : "travel") : wanted === "host" ? (isHost ? "host" : "travel") : "travel";
  const groups = mode === "admin" ? adminGroups(staff.sections) : mode === "host" ? HOST_GROUPS_ALL : isHost ? TRAVEL_GROUPS_FOR_HOST : GROUPS;

  // Opening a section of another view (a link, the tab bar) moves to that view and remembers it
  useEffect(() => {
    if (!active) return;
    const v = viewOf(active);
    if ((v === "host" && !isHost) || (v === "admin" && !canAdmin)) return;
    setView(v);
    rememberView(v);
  }, [active, isHost, canAdmin]);

  // In the host and admin views status chips are plain grey; on <body> so pop-ups (portalled
  // there) match. The phone tab bar watches the same attributes to show the host or admin tabs.
  useEffect(() => {
    if (mode !== "host") return;
    document.body.setAttribute("data-host-view", "");
    return () => document.body.removeAttribute("data-host-view");
  }, [mode]);
  const adminBar = ADMIN_TABS.filter((id) => staff.sections.includes(id)).slice(0, 3).join(",");
  useEffect(() => {
    if (mode !== "admin") return;
    document.body.setAttribute("data-admin-view", adminBar);
    return () => document.body.removeAttribute("data-admin-view");
  }, [mode, adminBar]);

  const openView = (next) => {
    setView(next);
    rememberView(next);
    go(compact ? null : next === "host" ? "hosting" : next === "admin" ? firstAdmin : "orders");
  };

  // The phone tab bar's "View as user" asks for the travel view (always the latest openView)
  const openViewRef = useRef(openView);
  openViewRef.current = openView;
  useEffect(() => {
    const onAsk = (e) => openViewRef.current(["host", "admin"].includes(e.detail) ? e.detail : "travel");
    window.addEventListener("dashboard-view-switch", onAsk);
    return () => window.removeEventListener("dashboard-view-switch", onAsk);
  }, []);

  // After a code is entered: show the new state straight away, then refresh from the server
  const patchHosting = (fn) => setHosting((h) => (h.data ? { ...h, data: fn(h.data) } : h));
  const onCodeDone = (id, status) => {
    patchHosting((d) => ({ ...d, bookings: d.bookings.map((b) => (b.id === id ? { ...b, status, next: status === "onTrip" ? "return" : null } : b)) }));
    if (!hostData?.sample) loadHosting();
  };
  const onBlocksChange = (blocks) => patchHosting((d) => ({ ...d, blocks }));
  const onCarChange = (carId, patch) => patchHosting((d) => ({ ...d, cars: d.cars.map((c) => (String(c.id) === String(carId) ? { ...c, ...patch } : c)) }));
  const onRequest = (request) => patchHosting((d) => ({ ...d, requests: [request, ...(d.requests || [])] }));
  const onRequestsChange = (requests) => patchHosting((d) => ({ ...d, requests }));
  const onSubmissionsChange = (submissions) => patchHosting((d) => ({ ...d, submissions }));
  const onUpiChange = (upiId) => patchHosting((d) => ({ ...d, host: { ...d.host, upiId } }));

  const counts = useMemo(() => {
    const c = { all: trips.list.length, upcoming: 0, completed: 0, cancelled: 0 };
    for (const t of trips.list) if (c[t.status] !== undefined) c[t.status]++;
    return c;
  }, [trips.list]);

  if (!authReady) {
    return (
      <div className={styles.boot} aria-busy="true" data-dashboard-shell>
        <Loading fullScreen size={48} label="Loading your dashboard" />
      </div>
    );
  }

  const first = profile.data?.first_name?.trim();
  const name = `${profile.data?.first_name || ""} ${profile.data?.last_name || ""}`.trim();
  // Desktop with no section chosen: the first section of the open view (if the remembered view is
  // the host view, wait for the host check so it doesn't jump). A host section for someone who
  // isn't a host: the default.
  const hostPending = hosting.status === "loading";
  const staffPending = staff.status === "loading";
  let shown = active;
  if (shown && HOST_IDS.includes(shown) && !isHost && !hostPending) shown = null;
  if (shown && ADMIN_IDS.includes(shown) && !mayOpen(shown, staff.sections) && !staffPending) shown = null;
  if (shown === "host" && isHost) shown = "host-cars";
  if (!shown && !compact)
    shown = (hostPending && view === "host") || (staffPending && view === "admin") ? "pending" : mode === "admin" ? firstAdmin : mode === "host" ? "hosting" : "orders";

  // The switch between the two views (hosts only): one short line; a small number badge when there
  // are pickups or returns today
  const today = sums?.today || 0;
  const todayText = `${today} handover${today > 1 ? "s" : ""} today`;
  const views = ["travel", ...(isHost ? ["host"] : []), ...(canAdmin ? ["admin"] : [])];
  let viewSwitch = null;
  if (views.length === 2) {
    // one button to the other view
    const other = views.find((v) => v !== mode);
    viewSwitch = (
      <button
        type="button"
        className={`${hs.viewSwitch} ${other === "travel" ? hs.viewSwitchBack : ""}`}
        onClick={() => openView(other)}
        aria-label={other === "host" && today ? `Switch to hosting, ${todayText}` : undefined}
      >
        {other === "travel" ? "Switch to travelling" : other === "host" ? "Switch to hosting" : "Switch to admin"}
        {other === "host" && today > 0 && (
          <span className={hs.viewSwitchDue} title={todayText}>
            {today}
          </span>
        )}
      </button>
    );
  } else if (views.length === 3) {
    // Travel | Hosting | Admin
    viewSwitch = (
      <div className={hs.viewSeg} role="group" aria-label="Choose a view">
        {views.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={mode === v}
            className={`${hs.viewSegBtn} ${mode === v ? hs.viewSegOn : ""}`}
            onClick={() => mode !== v && openView(v)}
            aria-label={v === "host" && today && mode !== "host" ? `Hosting, ${todayText}` : undefined}
          >
            {VIEW_NAME[v]}
            {v === "host" && mode !== "host" && today > 0 && (
              <span className={hs.viewSwitchDue} title={todayText}>
                {today}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  }

  // Small live hints next to menu items
  const pendingRequests = (hostData?.requests || []).filter((r) => r.status === "pending").length;
  const hint = (id) => {
    if (id === "orders") return counts.upcoming ? `${counts.upcoming} upcoming` : null;
    if (id === "documents" && kyc) return kyc.licence?.verified ? "Verified" : "Verify now";
    if (id === "referrals") return "Earn ₹200";
    if (id === "hosting" && sums?.today) return `${sums.today} handover${sums.today > 1 ? "s" : ""} today`;
    if (id === "host-bookings" && sums?.active) return `${sums.active} upcoming`;
    if (id === "host-cars" && hostData?.submissions?.some((x) => x.status === "changes_needed")) return "Changes needed";
    if (id === "host-cars" && hostData?.cars.length) return `${sums.live} live`;
    if (id === "host-payouts" && hostData && !hostData.host.upiId) return "Add UPI ID";
    if (id === "host-approvals" && pendingRequests) return `${pendingRequests} waiting`;
    if (id === "host-pauses" && hostData?.blocks?.length) return `${hostData.blocks.length} upcoming`;
    if (id === "host-referrals") return "Earn ₹500";
    if (id === "host-updates" && hostUnread) return `${hostUnread} new`;
    return null;
  };

  const me = (
    <div className={styles.me}>
      <span className={styles.avatar} aria-hidden="true">
        {initials(profile.data?.first_name, profile.data?.last_name) || <UserRound size={22} strokeWidth={2} />}
      </span>
      <span className={styles.meText}>
        <span className={styles.hello}>{first ? `Hi, ${first}` : "Welcome back"}</span>
        <span className={styles.mePhone}>{profile.phone || " "}</span>
      </span>
      {kyc && (
        <button type="button" className={`${styles.meBadge} ${kyc.licence?.verified ? styles.meBadgeOk : ""}`} onClick={() => go("documents")}>
          <BadgeCheck size={14} strokeWidth={2.2} aria-hidden="true" />
          {kyc.licence?.verified ? "Verified" : "Verify"}
        </button>
      )}
    </div>
  );

  let section = null;
  if (shown === "pending" || (HOST_IDS.includes(shown) && hostPending) || (ADMIN_IDS.includes(shown) && staffPending)) section = <SkeletonRows count={3} height={120} />;
  else if (shown === "admin") section = <AdminHome staff={staff} onBack={toMenu} go={go} />;
  else if (shown === "admin-approvals") section = <AdminApprovals staff={staff} onBack={toMenu} startTab={adminTab} />;
  else if (shown === "admin-transactions") section = <AdminTransactions staff={staff} onBack={toMenu} />;
  else if (shown === "admin-payouts") section = <AdminPayouts staff={staff} onBack={toMenu} />;
  else if (shown === "admin-cars") section = <AdminCars staff={staff} onBack={toMenu} />;
  else if (shown === "admin-hosts") section = <AdminHosts staff={staff} onBack={toMenu} />;
  else if (shown === "admin-users") section = <AdminUsers staff={staff} onBack={toMenu} />;
  else if (shown === "admin-referrals") section = <AdminReferrals staff={staff} onBack={toMenu} />;
  else if (shown === "admin-docs") section = <AdminDocs staff={staff} onBack={toMenu} />;
  else if (shown === "admin-staff") section = <AdminStaff staff={staff} onBack={toMenu} />;
  else if (shown === "hosting" && hostData) section = <HostHome data={hostData} sums={sums} onBack={toMenu} go={go} onCodeDone={onCodeDone} />;
  else if (shown === "host-bookings" && hostData)
    section = <HostBookings data={hostData} filter={hostFilter} setFilter={setHostFilter} onBack={toMenu} onCodeDone={onCodeDone} onRequest={onRequest} />;
  else if (shown === "host-cars" && hostData) section = (
      <HostCars data={hostData} onBack={toMenu} onBlocksChange={onBlocksChange} onCarChange={onCarChange} onRequest={onRequest} onSubmissionsChange={onSubmissionsChange} />
    );
  else if (shown === "host-payouts" && hostData) section = <HostPayouts data={hostData} onBack={toMenu} onUpiChange={onUpiChange} />;
  else if (shown === "host-approvals" && hostData) section = <HostApprovals data={hostData} onBack={toMenu} onRequest={onRequest} onRequestsChange={onRequestsChange} />;
  else if (shown === "host-pauses" && hostData) section = <HostPauses data={hostData} onBack={toMenu} onBlocksChange={onBlocksChange} onRequest={onRequest} />;
  else if (shown === "host-complaints" && hostData) section = <HostComplaints data={hostData} onBack={toMenu} />;
  else if (shown === "host-support" && hostData) section = <HostSupport data={hostData} onBack={toMenu} go={go} />;
  else if (shown === "host-profile" && hostData) section = <HostProfile data={hostData} sums={sums} onBack={toMenu} go={go} onUpiChange={onUpiChange} />;
  else if (shown === "host-documents" && hostData) section = <HostDocuments data={hostData} onBack={toMenu} />;
  else if (shown === "host-referrals" && hostData) section = <HostReferrals data={hostData} onBack={toMenu} />;
  else if (shown === "host-updates" && hostData) section = <HostUpdates data={hostData} onBack={toMenu} go={go} />;
  else if (shown === "orders") section = <Trips trips={trips} counts={counts} filter={tripFilter} setFilter={setTripFilter} reload={loadTrips} onBack={toMenu} onRate={() => go("reviews")} />;
  else if (shown === "payments") section = <Payments trips={trips} onBack={toMenu} />;
  else if (shown === "coupons") section = <Coupons onBack={toMenu} go={go} />;
  else if (shown === "reviews") section = <Reviews onBack={toMenu} />;
  else if (shown === "profile")
    section = <Profile profile={profile} name={name} counts={counts} tripsReady={trips.status === "ready"} kyc={kyc} onBack={toMenu} go={go} onRetry={loadProfile} onSaved={loadProfile} />;
  else if (shown === "documents") section = <Documents onBack={toMenu} callback={callback} onClearCallback={clearCallback} />;
  else if (shown === "addresses") section = <Addresses onBack={toMenu} profile={profile} onProfileSaved={loadProfile} />;
  else if (shown === "referrals") section = <Referrals onBack={toMenu} go={go} />;
  else if (shown === "announcement") section = <Updates onBack={toMenu} />;
  else if (shown === "host") section = <Host onBack={toMenu} />;
  else if (shown === "support") section = <Support onBack={toMenu} />;

  const hour = new Date().getHours();
  const greeting = `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}${first ? `, ${first}` : ""}`;
  const dateLine = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className={`${ui.homeType} ${styles.page}`} data-mm data-dashboard-shell>
      <div className={styles.shell}>
      {/* ── Desktop sidebar: logo, sections, you, log out ── */}
      <aside className={styles.side}>
        <Link href="/" className={styles.sideLogo} aria-label="MM Miles home">
          <Image src="/brand/logo-midnight.webp" alt="MM Miles" width={116} height={30} priority />
        </Link>
        <nav className={styles.nav} aria-label={mode === "admin" ? "Admin sections" : mode === "host" ? "Hosting sections" : "Dashboard sections"}>
          {groups.map((g) => (
            <div key={g.title} className={styles.navGroup}>
              <span className={styles.navGroupTitle}>{g.title}</span>
              {g.items.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`${styles.navItem} ${shown === id ? styles.navActive : ""}`}
                  aria-current={shown === id ? "page" : undefined}
                  onClick={() => go(id)}
                >
                  <span className={styles.navIcon} aria-hidden="true">
                    <Icon size={16} strokeWidth={2} />
                  </span>
                  <span>{label}</span>
                  {id === "orders" && counts.upcoming > 0 && <span className={styles.navCount}>{counts.upcoming}</span>}
                  {id === "host-bookings" && sums?.active > 0 && <span className={styles.navCount}>{sums.active}</span>}
                  {id === "host-approvals" && pendingRequests > 0 && <span className={styles.navCount}>{pendingRequests}</span>}
                  {id === "documents" && kyc && !kyc.licence?.verified && <span className={styles.navFlag}>Verify</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className={styles.sideUser}>
          {viewSwitch && <div className={hs.sideSwitch}>{viewSwitch}</div>}
          <button type="button" className={styles.sideLogout} onClick={logout} title="You'll need an OTP to log in again">
            <LogOut size={18} strokeWidth={2} aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <main className={styles.main}>
        {/* ── Desktop top bar: greeting and date; chat, updates, home and you ── */}
        <div className={styles.topbar}>
          <div className={styles.topText}>
            <p className={styles.topHello}>
              {greeting}
              {mode === "host" && <span className={hs.modeLabel}>Hosting</span>}
              {mode === "admin" && <span className={hs.modeLabel}>Admin</span>}
            </p>
            <p className={styles.topDate}>{dateLine}</p>
          </div>
          <div className={styles.topActions}>
            <button type="button" className={styles.topChat} data-chat-anchor onClick={() => window.dispatchEvent(new Event("open-chat"))}>
              <BotIcon size={22} />
              Chat with us
            </button>
            {mode === "admin" ? null : mode === "host" && hostData ? (
              <HostBell data={hostData} open={go} active={shown === "host-updates"} onUnread={setHostUnread} />
            ) : (
              <button
                type="button"
                className={`${styles.topIcon} ${shown === "announcement" ? styles.topIconOn : ""}`}
                onClick={() => go("announcement")}
                aria-label="Updates"
                data-tip="Updates"
              >
                <Bell size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <Link href="/" className={styles.topIcon} aria-label="Back to the home page" data-tip="Home">
              <House size={18} strokeWidth={2} aria-hidden="true" />
            </Link>
            <button type="button" className={`${styles.topUser} ${shown === "profile" ? styles.topUserOn : ""}`} onClick={() => go("profile")}>
              <span className={styles.topAvatar} aria-hidden="true">
                <UserRound size={18} strokeWidth={2} />
              </span>
              <span className={styles.topUserText}>Profile</span>
            </button>
          </div>
        </div>
        {shown === null ? (
          /* ── Phones/tablets: the account menu ── */
          <div className={styles.view} key="menu">
            <h1 id="dash-title" className={styles.srOnly}>
              {mode === "admin" ? "Admin" : mode === "host" ? "Hosting" : "Your account"}
            </h1>
            {me}
            {mode === "travel" && kyc && !kyc.licence?.verified && (
              <button type="button" className={styles.menuCta} onClick={() => go("documents")}>
                <span className={styles.nudgeIcon} aria-hidden="true">
                  <BadgeCheck size={20} strokeWidth={2} />
                </span>
                <span className={styles.nudgeText}>
                  <strong>Verify your driving licence</strong>
                  <span>Needed to book. Takes a minute with DigiLocker.</span>
                </span>
                <ChevronRight className={styles.chev} size={18} aria-hidden="true" />
              </button>
            )}
            {groups.map((g) => (
              <div key={g.title} className={styles.menuGroup}>
                <h2 className={styles.subhead}>{g.title}</h2>
                <div className={styles.group}>
                  {g.items.map(({ id, label, Icon }) => (
                    <button key={id} type="button" className={`${styles.row} ${styles.rowLink}`} onClick={() => go(id)}>
                      <span className={styles.rowIcon} aria-hidden="true">
                        <Icon size={18} strokeWidth={2} />
                      </span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{label}</span>
                      </span>
                      {hint(id) && <span className={styles.rowHint}>{hint(id)}</span>}
                      <ChevronRight className={styles.chev} size={18} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {viewSwitch && <div className={hs.menuSwitch}>{viewSwitch}</div>}
            <button type="button" className={styles.logoutRow} onClick={logout}>
              <LogOut size={18} strokeWidth={2} aria-hidden="true" />
              Log out
            </button>
            <p className={styles.logoutNote}>You&apos;ll need an OTP to log in again.</p>
          </div>
        ) : (
          <div key={shown} className={styles.view}>
            {section}
          </div>
        )}
      </main>
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  );
}
