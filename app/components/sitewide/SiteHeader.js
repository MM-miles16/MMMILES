"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BadgePercent, ChevronRight, Info, KeyRound, LogIn, LogOut, Menu, MessageCircle, X } from "lucide-react";
import { getSession, useSession } from "./useSession";
import BotIcon from "./BotIcon";
import LogoMotion from "./LogoMotion";
import styles from "./SiteHeader.module.css";

// Desktop: on the right, just before "Chat with us"
const PRIMARY_LINKS = [
  { href: "/about", label: "About us" },
  { href: "/host-registration", label: "Become a host" },
  { href: "/#offers", label: "Offers" },
];

// Phones and tablets: the menu holds just these, plus "Chat with us" (login sits beside the menu button)
const MENU_LINKS = [
  { href: "/about", label: "About us", Icon: Info },
  { href: "/host-registration", label: "Become a host", Icon: KeyRound },
  { href: "/#offers", label: "Offers", Icon: BadgePercent },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const isLoggedIn = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation and on Escape; lock page scroll while open
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    document.body.classList.add("menu-open"); // hides the floating chat bubble behind the drawer
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      document.body.classList.remove("menu-open");
    };
  }, [menuOpen]);

  // Wait for the session check, so a slow answer can't send a logged-in visitor to the login page
  const goToAccount = async () => {
    setMenuOpen(false);
    router.push((await getSession()) ? "/dashboard" : "/login");
  };

  // Same steps as the dashboard's logout; leave account pages, stay anywhere else
  const logout = async () => {
    setMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user_profile");
    window.dispatchEvent(new Event("auth-change"));
    if (["/dashboard", "/profile", "/checkout"].some((p) => pathname.startsWith(p))) router.push("/");
  };

  // Opens the site chat (ChatSupport listens for this event). From the desktop header the window
  // drops down under the button; from the phone menu it opens in its usual place.
  const openChat = (from) => {
    setMenuOpen(false);
    window.dispatchEvent(new CustomEvent("open-chat", { detail: { from } }));
  };

  const isActive = (href) => !href.includes("#") && pathname.startsWith(href);
  const onDashboard = pathname.startsWith("/dashboard");

  // Lets the floating chat bubble step aside on the desktop dashboard (its top bar has the chat button)
  useEffect(() => {
    document.body.classList.toggle("on-dashboard", onDashboard);
    return () => document.body.classList.remove("on-dashboard");
  }, [onDashboard]);

  // Phones and tablets: chat lives in this bar, so the floating bubble steps aside wherever the
  // bar is shown (pages without this header keep the bubble)
  useEffect(() => {
    document.body.classList.add("header-chat");
    return () => document.body.classList.remove("header-chat");
  }, []);

  return (
    <header id="global-header" data-mm className={`${styles.header} ${scrolled || menuOpen ? styles.scrolled : ""}`}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo} aria-label="MM Miles home">
          <LogoMotion />
        </Link>

        {/* Dashboard: desktop hides this header (the dashboard has its own sidebar with the logo and a
            top bar with chat and Home); phones and tablets show just the logo (the tab bar has Home) */}
        {!onDashboard && (
          <nav className={styles.nav} aria-label="Main">
            {PRIMARY_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={`${styles.navLink} ${isActive(l.href) ? styles.navLinkActive : ""}`}>
                {l.label}
              </Link>
            ))}
          </nav>
        )}

        <div className={styles.actions}>
          {/* Phones and tablets: chat in the bar, left of the menu button (alone on the right on the
              dashboard, which has no menu button) */}
          <button type="button" className={`${styles.iconBtn} ${styles.chatIconBtn}`} onClick={() => openChat("bar")} aria-label="Chat with us">
            <BotIcon size={28} />
          </button>
          {onDashboard ? null : (
            <>
              <button type="button" className={styles.chatBtn} onClick={() => openChat("header")}>
                <BotIcon size={22} />
                Chat with us
              </button>
              <button type="button" className={styles.accountBtn} onClick={goToAccount}>
                {isLoggedIn ? "My account" : "Log in"}
              </button>
              <button
                type="button"
                className={`${styles.iconBtn} ${styles.menuBtn}`}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                onClick={() => setMenuOpen((o) => !o)}
              >
                {menuOpen ? <X size={20} strokeWidth={2} /> : <Menu size={20} strokeWidth={2} />}
              </button>
            </>
          )}
        </div>
      </div>

      {!onDashboard && (
      <>
      <div id="mobile-menu" className={`${styles.sheet} ${menuOpen ? styles.sheetOpen : ""}`} aria-hidden={!menuOpen}>
        <p className={styles.sheetCaption} style={{ "--i": 0 }}>
          Menu
        </p>
        <nav className={styles.sheetNav} aria-label="Mobile">
          {MENU_LINKS.map(({ href, label, Icon }, i) => (
            <Link
              key={href}
              href={href}
              className={styles.sheetLink}
              style={{ "--i": i + 1 }}
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
            >
              <span className={styles.sheetIcon}>
                <Icon size={16} strokeWidth={2} aria-hidden="true" />
              </span>
              {label}
              <ChevronRight size={16} className={styles.sheetChevron} aria-hidden="true" />
            </Link>
          ))}
          <button
            type="button"
            className={styles.sheetLink}
            style={{ "--i": MENU_LINKS.length + 1 }}
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => openChat("menu")}
          >
            <span className={styles.sheetIcon}>
              <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
            </span>
            Chat with us
            <ChevronRight size={16} className={styles.sheetChevron} aria-hidden="true" />
          </button>
        </nav>

        <div className={styles.sheetFoot} style={{ "--i": MENU_LINKS.length + 2 }}>
          {isLoggedIn ? (
            <>
              <button type="button" className={styles.sheetAuth} tabIndex={menuOpen ? 0 : -1} onClick={logout}>
                <LogOut size={16} strokeWidth={2} aria-hidden="true" /> Log out
              </button>
              <p className={styles.sheetNote}>You&apos;ll need an OTP to log in again.</p>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`${styles.sheetAuth} ${styles.sheetAuthPrimary}`}
                tabIndex={menuOpen ? 0 : -1}
                onClick={goToAccount}
              >
                <LogIn size={16} strokeWidth={2} aria-hidden="true" /> Log in
              </button>
              <p className={styles.sheetNote}>We&apos;ll send an OTP to your phone.</p>
            </>
          )}
        </div>
      </div>
      <div className={`${styles.backdrop} ${menuOpen ? styles.backdropOpen : ""}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      </>
      )}
    </header>
  );
}
