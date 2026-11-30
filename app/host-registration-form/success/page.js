"use client";
// Host registration done, in the same card as the steps (every step ticked, the envelope picture on
// the left): a short welcome, what happens next as a small timeline, and the host panel. Only for a
// host who has just registered (otherwise back to the right step); Back from here always goes Home,
// never into a finished DigiLocker step.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CarFront, LayoutDashboard, Wallet } from "lucide-react";
import RegShell from "../RegShell";
import styles from "../reg.module.css";

const NEXT = [
  { Icon: LayoutDashboard, title: "Open the host panel", text: "Your cars, bookings and payouts in one place." },
  { Icon: CarFront, title: "List your car", text: "Add it with photos and the dates it's free." },
  { Icon: Wallet, title: "Go live and start earning", text: "Bookings come in, payouts within 7 days." },
];

export default function RegistrationSuccess() {
  const router = useRouter();
  const [hostName, setHostName] = useState("");
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const sendBackToHome = () => window.location.replace("/");
    const checkRegistration = async () => {
      try {
        const response = await fetch("/api/host/kyc");
        const status = await response.json();
        if (!response.ok || !status.verified) {
          router.replace("/host-registration-form/verify-profile");
          return;
        }
        if (!status.hostRegistered) {
          router.replace("/host-registration-form/confirmation");
          return;
        }
        setChecking(false);
      } catch {
        router.replace("/host-registration");
      }
    };
    checkRegistration();
    window.history.pushState({ hostRegistrationComplete: true }, "", window.location.href);
    window.addEventListener("popstate", sendBackToHome);
    setHostName((sessionStorage.getItem("registered_host_name") || "").trim().split(" ")[0]);
    return () => window.removeEventListener("popstate", sendBackToHome);
  }, [router]);

  if (checking) return null;

  return (
    <RegShell
      step={4}
      titleId="done-title"
      title={hostName ? `You're a host now, ${hostName}!` : "You're a host now!"}
      lead="Your host account is ready. List your car in the host panel and start earning with MM Miles."
    >
      <div className={styles.next}>
        <h2 className={styles.blockTitle}>What happens next</h2>
        <ol className={styles.nextList}>
          {NEXT.map(({ Icon, title, text }) => (
            <li key={title}>
              <span className={styles.nextIcon} aria-hidden="true">
                <Icon size={20} strokeWidth={1.8} />
              </span>
              <span className={styles.nextCopy}>
                <strong>{title}</strong>
                <span>{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className={styles.doneActions}>
        <a href="/dashboard?tab=hosting" className={styles.primary}>
          Open host panel
        </a>
        <button type="button" className={styles.secondary} onClick={() => window.location.replace("/")}>
          Back to home
        </button>
      </div>
    </RegShell>
  );
}
