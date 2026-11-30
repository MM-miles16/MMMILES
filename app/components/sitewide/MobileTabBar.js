"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, CalendarCheck, CarFront, ClipboardCheck, House, LayoutDashboard, LogIn, ReceiptIndianRupee, Search, Ticket, UserRound, Wallet } from "lucide-react";
import { searchPageUrl } from "@/lib/searchDefaults";
import { getSession, useSession } from "./useSession";
import styles from "./MobileTabBar.module.css";

// Flows where a bottom bar would get in the way (booking/payment, auth, host registration; the car
// page has its own price + Book bar)
const HIDDEN_ON = ["/car/", "/checkout", "/payment", "/payment-confirmed", "/booking-success", "/login", "/otp", "/host-registration", "/comingsoon"];

const TEXT_INPUT = 'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([readonly]), textarea, select';

// App-style bottom navigation, phones only (CSS hides it on larger screens)
export default function MobileTabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const loggedIn = useSession();
  const [dashboardTab, setDashboardTab] = useState(null);
  const [typing, setTyping] = useState(false);
  const [hostView, setHostView] = useState(false);
  const [adminView, setAdminView] = useState(null); // the admin tabs to show, while the Admin view is open
  const hidden = HIDDEN_ON.some((p) => pathname.startsWith(p));

  // The dashboard marks <body data-host-view> while the host panel is open, and
  // <body data-admin-view="admin,admin-approvals,…"> (the sections for the tab bar) while the Admin
  // view is: show those tabs then
  useEffect(() => {
    const read = () => {
      setHostView(document.body.hasAttribute("data-host-view"));
      setAdminView(document.body.getAttribute("data-admin-view"));
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.body, { attributes: true, attributeFilter: ["data-host-view", "data-admin-view"] });
    return () => watch.disconnect();
  }, []);

  // Which dashboard tab is open — read from the URL directly (useSearchParams would
  // force every static page to client-render)
  useEffect(() => {
    setDashboardTab(new URLSearchParams(window.location.search).get("tab"));
  }, [pathname]);

  // The dashboard switches sections without a page change; it tells us which one is open
  useEffect(() => {
    const onTab = (e) => setDashboardTab(e.detail);
    window.addEventListener("dashboard-tab", onTab);
    return () => window.removeEventListener("dashboard-tab", onTab);
  }, []);

  // Lets the chat bubble move up above the bar
  useEffect(() => {
    document.body.classList.toggle("has-tabbar", !hidden);
    return () => document.body.classList.remove("has-tabbar");
  }, [hidden]);

  // Slide away while the on-screen keyboard is up, so it never covers a field
  useEffect(() => {
    const onFocusIn = (e) => setTyping(e.target.matches?.(TEXT_INPUT) ?? false);
    const onFocusOut = () => setTyping(false);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  if (hidden) return null;

  // "profile" opens the account menu (/dashboard); other keys open that dashboard section
  const accountPath = (tab) => (tab === "profile" ? "/dashboard" : `/dashboard?tab=${tab}`);
  const accountHref = (tab) => (loggedIn ? accountPath(tab) : `/login?redirect=${encodeURIComponent(accountPath(tab))}`);
  const onDashboard = pathname.startsWith("/dashboard");
  const hostBar = onDashboard && hostView;
  const adminBar = onDashboard && adminView ? adminView : null;

  // In the host panel: its three main sections, then "View as user" (back to the travel side)
  const hostItems = [
    { key: "host-bookings", label: "Bookings", href: accountPath("host-bookings"), Icon: CalendarCheck, active: dashboardTab === "host-bookings" },
    { key: "host-cars", label: "Cars", href: accountPath("host-cars"), Icon: CarFront, active: dashboardTab === "host-cars" },
    { key: "host-payouts", label: "Payouts", href: accountPath("host-payouts"), Icon: Wallet, active: dashboardTab === "host-payouts" },
    { key: "as-user", label: "View as user", Icon: ArrowLeftRight, active: false },
  ];

  // In the Admin view: up to three sections the person can open, then "View as user"
  const ADMIN_TAB = {
    admin: ["Overview", LayoutDashboard],
    "admin-approvals": ["Approvals", ClipboardCheck],
    "admin-payouts": ["Payouts", Wallet],
    "admin-transactions": ["Money in", ReceiptIndianRupee],
    "admin-cars": ["Cars", CarFront],
    "admin-hosts": ["Hosts", UserRound],
  };
  const adminItems = [
    ...String(adminBar || "")
      .split(",")
      .filter((id) => ADMIN_TAB[id])
      .map((id) => ({ key: id, label: ADMIN_TAB[id][0], href: accountPath(id), Icon: ADMIN_TAB[id][1], active: dashboardTab === id })),
    { key: "as-user", label: "View as user", Icon: ArrowLeftRight, active: false },
  ];

  const items = [
    { key: "home", label: "Home", href: "/", Icon: House, active: pathname === "/" },
    { key: "search", label: "Search", href: "/search", Icon: Search, active: pathname.startsWith("/search") },
    { key: "orders", label: "My trips", href: accountHref("orders"), Icon: Ticket, active: onDashboard && dashboardTab === "orders" },
    // Logged out: the last tab is "Login"; once logged in it becomes "Profile"
    loggedIn
      ? { key: "profile", label: "Profile", href: accountHref("profile"), Icon: UserRound, active: onDashboard && dashboardTab !== "orders" }
      : { key: "profile", label: "Login", href: accountHref("profile"), Icon: LogIn, active: false },
  ];

  const tabList = adminBar ? adminItems : hostBar ? hostItems : items;

  const onTap = (key) => async (e) => {
    // Host and admin tabs: open that section in place (the dashboard follows the URL)
    if (key.startsWith("host-") || key === "admin" || key.startsWith("admin-")) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setDashboardTab(key);
      router.push(accountPath(key));
      return;
    }
    // My trips / Profile: log in first. Wait for the session check so a slow answer can't skip login.
    if (key === "orders" || key === "profile") {
      e.preventDefault();
      setDashboardTab(key === "profile" ? null : key);
      const target = accountPath(key);
      router.push((await getSession()) ? target : `/login?redirect=${encodeURIComponent(target)}`);
      return;
    }
    // Search: open the search page with the visitor's current city, area and dates (or the
    // default search: Chennai, T Nagar, tomorrow), read at tap time since the search bar can change them
    if (key === "search") {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      router.push(searchPageUrl());
    }
  };

  return (
    <>
      <div className={styles.spacer} aria-hidden="true" />
      <nav data-mm className={`${styles.bar} ${typing ? styles.away : ""}`} style={{ "--tabs": tabList.length }} aria-label={adminBar ? "Admin navigation" : hostBar ? "Hosting navigation" : "Quick navigation"}>
        {tabList.map(({ key, label, href, Icon, active }) =>
          key === "as-user" ? (
            <button
              key={key}
              type="button"
              className={`${styles.item} ${styles.itemButton}`}
              onClick={() => {
                setDashboardTab(null);
                window.dispatchEvent(new CustomEvent("dashboard-view-switch", { detail: "travel" }));
              }}
            >
              <Icon size={20} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ) : (
            <Link
              key={key}
              href={href}
              className={`${styles.item} ${active ? styles.active : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={onTap(key)}
            >
              <Icon size={20} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ),
        )}
      </nav>
    </>
  );
}
