"use client";
// Refer & earn, in the same look as the host panel's "Refer a host": a lavender panel with the
// reward, the invite link (copy, share, code) and the three steps; three figures (friends joined,
// bonuses ready to use, earned); the ₹200 bonuses (also in My coupons); and a classic table of the
// friends who joined (their bonus: ready → used). As soon as a friend joins with your link you get
// a ₹200 bonus for your next booking (2026-11-30; it used to wait for their first trip); friends
// get the ₹350 first-trip offer every new customer gets.
import { useState } from "react";
import { Check, Copy, Gift, UserRound, Users } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { copyText, day, Empty, Head, LoadError, rupees, SkeletonRows, useApi } from "../shared";
import { initialsOf } from "./host/hostShared";
import { CouponCard } from "./Coupons";
import { useSearchLink } from "./Trips";
import styles from "../dashboard.module.css";
import hs from "../host.module.css";

// A friend's bonus, in two steps: ready in My coupons → used on a booking
const STEPS = 2;
function bonusStage(f) {
  if (f.status !== "rewarded") return { at: 0, label: "Joined", next: "Your bonus is being added", note: "Being added", later: true };
  if (f.bonus?.used) return { at: 1, label: "Bonus used", next: `Used on ${f.bonus.usedOn?.bookingCode || "a booking"}`, note: "Used" };
  return { at: 0, label: "Bonus ready", next: "Use it on your next booking", note: f.rewardedAt ? `Added ${day(f.rewardedAt)}` : "Ready to use", link: true };
}

export default function Referrals({ onBack, go }) {
  const api = useApi("/api/dashboard/referrals");
  const toSearch = useSearchLink();
  const [copied, setCopied] = useState(false);
  const d = api.data || {};
  const reward = rupees(d.reward || 200);
  const friendOffer = rupees(d.friendOffer || 350);
  const bonuses = d.bonuses || [];
  const stats = d.stats || {};
  const friends = d.friends || [];
  const readyCount = bonuses.filter((b) => !b.used).length;
  // The link shows whenever there's a code. Before the referral tables exist the server still sends
  // the person's own code (their number's last 4 digits + 4 characters unique to them), which
  // becomes their stored code later, so a link shared now keeps working.
  const ready = (api.status === "ready" || api.status === "setup") && d.code;
  const notOn = (api.status === "ready" || api.status === "setup") && !d.code;
  const tracking = api.status === "ready" || api.status === "setup";
  const message = d.link ? `Rent a self-drive car with MM Miles. New customers get ${friendOffer} off their first trip. Sign up with my link: ${d.link}` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(d.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      copyText(d.link, "Link copied");
    }
  };
  // The phone's share sheet where there is one; WhatsApp otherwise
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "MM Miles", text: message });
        return;
      } catch {
        /* closed: fall back to WhatsApp */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  return (
    <section aria-labelledby="dash-title">
      <Head title="Refer & earn" lead={`Invite friends to MM Miles and get ${reward} off your next booking for each one.`} onBack={onBack} />

      <div className={hs.refHero}>
        <div className={hs.refCopy}>
          <p className={hs.refTitle}>
            {reward} <span>for every friend you bring</span>
          </p>
          <p className={hs.refLead}>
            As soon as a friend joins with your link, {reward} off your next booking is added to My coupons. They get {friendOffer} off their first trip.
          </p>
          {ready && (
            <>
              <div className={hs.refLink}>
                <span className={hs.refUrl}>{d.link}</span>
                <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={copy}>
                  {copied ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <div className={hs.refButtons}>
                <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={share}>
                  <FaWhatsapp size={17} aria-hidden="true" />
                  Share link
                </button>
                <span className={hs.refCode}>
                  Code <strong>{d.code}</strong>
                </span>
              </div>
            </>
          )}
          {notOn && (
            <>
              <div className={`${hs.refLink} ${hs.refLinkOff}`}>
                <span className={hs.refUrl}>Your invite link isn&apos;t switched on yet.</span>
                <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} disabled>
                  <Copy size={15} strokeWidth={2} aria-hidden="true" />
                  Copy
                </button>
              </div>
              <div className={hs.refButtons}>
                <button type="button" className={`${styles.btn} ${styles.btnDark}`} disabled>
                  <FaWhatsapp size={17} aria-hidden="true" />
                  Share link
                </button>
              </div>
            </>
          )}
        </div>
        <ol className={hs.refSteps}>
          <li>
            <strong>Share your link</strong>
            <span>With friends who haven&apos;t used MM Miles yet.</span>
          </li>
          <li>
            <strong>They join with your link</strong>
            <span>And get {friendOffer} off their first trip.</span>
          </li>
          <li>
            <strong>You get {reward} straight away</strong>
            <span>Off your next booking, in My coupons.</span>
          </li>
        </ol>
      </div>

      {api.status === "loading" && <SkeletonRows count={2} height={90} />}
      {api.status === "error" && <LoadError onRetry={api.reload} />}

      {tracking && (
        <>
          {d.invitedBy?.status === "joined" && (
            <div className={`${styles.banner} ${styles.bannerInfo} ${styles.bannerGap}`} role="status">
              <Gift size={20} strokeWidth={2} aria-hidden="true" />
              <span>You joined with a friend&apos;s invite. Your {friendOffer} first-trip offer is applied automatically at checkout.</span>
            </div>
          )}

          <div className={`${styles.tiles} ${hs.tiles3}`}>
            <div className={styles.tile}>
              <span className={styles.tileValue}>{stats.joined ?? friends.length}</span>
              <span className={styles.tileLabel}>Friends joined</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileValue}>{rupees(readyCount * (d.reward || 200))}</span>
              <span className={styles.tileLabel}>Ready to use</span>
            </div>
            <div className={`${styles.tile} ${styles.tileHot}`}>
              <span className={styles.tileValue}>{rupees(stats.earned ?? 0)}</span>
              <span className={styles.tileLabel}>Earned</span>
            </div>
          </div>

          {bonuses.length > 0 && (
            <>
              <h2 className={styles.subhead}>Your referral bonuses</h2>
              <div className={styles.cards}>
                {bonuses.map((b) => (
                  <CouponCard
                    key={b.code}
                    c={{ code: b.code, type: "flat", value: b.value, personal: true, text: "Referral bonus for your next booking. Single use.", meta: b.earnedAt ? `Earned ${day(b.earnedAt)}` : "Referral bonus" }}
                    used={b.used ? b.usedOn || { bookingCode: "a booking" } : null}
                    onUse={toSearch}
                  />
                ))}
              </div>
            </>
          )}

          <h2 className={styles.subhead}>Friends you invited</h2>
          {friends.length === 0 ? (
            <Empty Icon={Users} title="No one yet" text={`Friends who join with your link show up here, with your ${reward} for each one.`} />
          ) : (
            // A classic table: who, their bonus (ready → used), what to do with it, the amount
            <div className={hs.sched}>
              <table className={`${hs.schedTable} ${hs.rfTable}`}>
                <caption className={styles.srOnly}>Friends you invited</caption>
                <thead>
                  <tr>
                    <th scope="col">Friend</th>
                    <th scope="col">Your bonus</th>
                    <th scope="col">What happens next</th>
                    <th scope="col" className={hs.rfRight}>
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {friends.map((f, i) => {
                    const stage = bonusStage(f);
                    const at = stage.at;
                    return (
                      <tr key={`${f.name}-${f.joinedAt || i}`}>
                        <td className={hs.rfHost}>
                          <span className={hs.rfWho}>
                            <span className={hs.rfAvatar} aria-hidden="true">
                              {/* "A friend" = no name on file: a plain person, not "AF" */}
                              {f.name && f.name !== "A friend" ? initialsOf(f.name) : <UserRound size={17} strokeWidth={1.9} />}
                            </span>
                            <span className={hs.rfName}>
                              <strong>{f.name}</strong>
                              <span>{f.joinedAt ? `Joined ${day(f.joinedAt)}` : "Joined"}</span>
                            </span>
                          </span>
                        </td>
                        <td className={hs.rfProgress}>
                          <span className={hs.rfStage}>
                            <strong>{stage.label}</strong>
                            <span>
                              Step {at + 1} of {STEPS}
                            </span>
                          </span>
                          {/* ready = first part dark; used = both; still being added = none */}
                          <span className={hs.rfBar} style={{ gridTemplateColumns: `repeat(${STEPS}, minmax(0, 1fr))` }} aria-hidden="true">
                            {Array.from({ length: STEPS }, (_, n) => (
                              <span key={n} className={!stage.later && n <= at ? hs.rfBarOn : ""} />
                            ))}
                          </span>
                        </td>
                        <td className={hs.rfNext}>
                          <span className={hs.schedLabel}>Next</span>
                          {stage.link && go ? (
                            <button type="button" className={hs.upLink} onClick={() => go("coupons")}>
                              {stage.next}
                            </button>
                          ) : (
                            stage.next
                          )}
                        </td>
                        <td className={hs.rfBonus}>
                          <strong className={stage.later ? hs.rfLater : ""}>{reward}</strong>
                          <span>{stage.note}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <p className={styles.fine}>
            Each bonus is a single-use coupon for one future booking, and it works alongside the free hour you get on every trip after your first. A friend counts once, on their first login through your link, and your bonus is added straight away.
          </p>
        </>
      )}
    </section>
  );
}
