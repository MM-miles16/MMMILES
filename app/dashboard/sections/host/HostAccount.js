"use client";
// Host panel, account side:
//   HostProfile    who the host is (from their verified registration), host since, numbers,
//                  their cars' pickup addresses
//   HostDocuments  their own ID documents (verified on DigiLocker, masked) and each car's papers
//                  (number plate, RC, insurance, PUC…) — read-only, the team keeps them up to date
//   HostReferrals  "Refer a host": invite link, how it works, the hosts who joined and the ₹500 bonus
//   HostUpdates    announcements from the team (pinned first)
//   HostSupport    chat, host helpline, email, and shortcuts to Approvals and Complaints
import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  CalendarClock,
  CarFront,
  Check,
  ClipboardCheck,
  Copy,
  FileBadge,
  FileText,
  Fingerprint,
  Gift,
  IdCard,
  Lightbulb,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessageSquareWarning,
  Phone,
  Pin,
  ShieldCheck,
  TriangleAlert,
  Users,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { Card, day, Empty, Head, rupees, SkeletonRows } from "../../shared";
import { HOST_HELPLINE, helplineText, initialsOf, useHostApi } from "./hostShared";
import { UpiSheet } from "./HostAddCar";
import { UpiCard } from "./HostPayouts";
import { markUpdatesSeen } from "./HostBell";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const SUPPORT_EMAIL = "support@mmmiles.com";

function LoadState({ api, what }) {
  if (api.status === "loading") return <SkeletonRows count={2} height={110} />;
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

/* ---------- Host profile ---------- */

export function HostProfile({ data, sums, onBack, go, onUpiChange }) {
  const [upiOpen, setUpiOpen] = useState(false);
  const h = data.host;
  const name = h.name || "Host";
  const phone = String(h.phone || "").replace(/\D/g, "").slice(-10);
  const hostCancels = data.bookings.filter((b) => b.status === "cancelled" && b.cancelledBy === "host").length;
  const since = h.since ? new Date(h.since).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : null;
  const places = [...new Set(data.cars.map((c) => [c.area, c.city].filter(Boolean).join(", ")).filter(Boolean))];

  return (
    <section aria-labelledby="dash-title">
      <Head title="Host profile" lead="Your hosting account with MM Miles." onBack={onBack} backLabel="Hosting" />

      <div className={hs.profile}>
        <span className={hs.profileAvatar} aria-hidden="true">
          {initialsOf(name) || "H"}
        </span>
        <div className={hs.profileText}>
          <p className={hs.profileName}>
            {name}
            {h.verified && (
              <span className={`${styles.chip} ${styles.chipPaid}`}>
                <BadgeCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                Verified host
              </span>
            )}
          </p>
          <p className={hs.profileMeta}>
            {phone && <span>+91 {phone.slice(0, 5)} {phone.slice(5)}</span>}
            {h.email && <span>{h.email}</span>}
            {since && <span>Hosting since {since}</span>}
          </p>
        </div>
      </div>

      <div className={`${styles.tiles} ${hs.tiles4}`}>
        <div className={styles.tile}>
          <span className={styles.tileValue}>{data.cars.length}</span>
          <span className={styles.tileLabel}>Cars on MM Miles</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileValue}>{sums.completed}</span>
          <span className={styles.tileLabel}>Trips completed</span>
        </div>
        <div className={styles.tile}>
          <span className={styles.tileValue}>{rupees(sums.earned)}</span>
          <span className={styles.tileLabel}>Earned so far</span>
        </div>
        <div className={`${styles.tile} ${hostCancels ? "" : styles.tileHot}`}>
          <span className={styles.tileValue}>{hostCancels}</span>
          <span className={styles.tileLabel}>{hostCancels === 1 ? "Booking you cancelled" : "Bookings you cancelled"}</span>
        </div>
      </div>

      <UpiCard upiId={data.host.upiId} onEdit={() => setUpiOpen(true)} />

      <h2 className={styles.subhead}>Account</h2>
      <div className={styles.cards}>
        <Card Icon={FileText} title="Documents" onClick={() => go("host-documents")} meta="Read-only">
          Your verified ID and your cars&apos; papers.
        </Card>
        {places.length > 0 && (
          <Card Icon={MapPin} title={places.length > 1 ? "Pickup areas" : "Pickup area"} meta="Change it from My cars">
            {places.join(" · ")}
          </Card>
        )}
        <Card Icon={Lock} title="Name and number" meta="To change them, call the host helpline">
          These come from your verified registration, so they can&apos;t be edited here.
        </Card>
      </div>
      {hostCancels > 0 && (
        <p className={hs.note}>
          You&apos;ve cancelled {hostCancels} booking{hostCancels > 1 ? "s" : ""}. Hosts who keep every booking get more push from our team.
        </p>
      )}
      <UpiSheet
        open={upiOpen}
        current={data.host.upiId}
        sample={data.sample}
        onClose={() => setUpiOpen(false)}
        onDone={(upiId) => {
          setUpiOpen(false);
          onUpiChange(upiId);
        }}
      />
    </section>
  );
}

/* ---------- Documents ---------- */

const CAR_DOCS = [
  { kind: "rc", label: "Registration (RC)" },
  { kind: "insurance", label: "Insurance" },
  { kind: "puc", label: "Pollution (PUC)" },
];
const DOC_STATE = {
  valid: { label: "Valid", cls: "chipPaid" },
  expiring: { label: "Expires soon", cls: "chipPending" },
  expired: { label: "Expired", cls: "chipCancelled" },
};

export function HostDocuments({ data, onBack }) {
  const api = useHostApi("/api/dashboard/host/documents", data);
  const d = api.data;
  const person = d?.person;
  const ids = person
    ? [
        { key: "aadhaar", title: "Aadhaar", Icon: Fingerprint, number: person.aadhaar, tone: styles.idDocAa },
        { key: "pan", title: "PAN", Icon: IdCard, number: person.pan, tone: styles.idDocAa },
        { key: "licence", title: "Driving licence", Icon: FileBadge, number: person.licence, tone: styles.idDocDl },
      ].filter((x) => x.number)
    : [];

  return (
    <section aria-labelledby="dash-title">
      <Head title="Documents" lead="Your verified ID and your cars' papers. They can't be edited here: the team keeps them up to date." onBack={onBack} backLabel="Hosting" />
      <LoadState api={api} what="your documents" />

      {d && (
        <>
          <h2 className={`${styles.subhead} ${styles.subheadFirst}`}>Your documents</h2>
          {ids.length ? (
            <div className={styles.idDocs}>
              {ids.map(({ key, title, Icon, number, tone }) => (
                <article key={key} className={`${styles.idDoc} ${tone}`} aria-label={`${title}, verified`}>
                  <div className={styles.idDocTop}>
                    <span className={styles.idDocIcon} aria-hidden="true">
                      <Icon size={20} strokeWidth={1.9} />
                    </span>
                    <span className={styles.idDocKind}>
                      <span className={styles.idDocTitle}>{title}</span>
                      <span className={styles.idDocSub}>Verified with DigiLocker</span>
                    </span>
                    <span className={styles.idDocChip}>
                      <BadgeCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                      Verified
                    </span>
                  </div>
                  <dl className={styles.idDocFacts}>
                    <div>
                      <dt>Number</dt>
                      <dd className={styles.idDocNumber}>{number}</dd>
                    </div>
                    <div>
                      <dt>Name on record</dt>
                      <dd>{person.idName || person.name || "As on DigiLocker"}</dd>
                    </div>
                  </dl>
                  <div className={styles.idDocFoot}>
                    <Lock size={13} strokeWidth={2.2} aria-hidden="true" />
                    <span>Can&apos;t be edited</span>
                    {person.verifiedAt && <span className={styles.idDocDate}>{day(person.verifiedAt)}</span>}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className={hs.quiet}>Your ID shows here after you verify with DigiLocker at host registration. Need help? Call the host helpline on {helplineText}.</p>
          )}

          <h2 className={styles.subhead}>Car papers</h2>
          {d.cars.length === 0 ? (
            <p className={hs.quiet}>Your cars&apos; papers show here once a car is listed.</p>
          ) : (
            <div className={hs.carDocs}>
              {d.cars.map((c) => (
                <article key={c.id} className={hs.carDoc}>
                  <div className={hs.carDocHead}>
                    <CarFront size={20} strokeWidth={1.9} aria-hidden="true" />
                    <h3>{c.name}</h3>
                    {c.plate && (
                      <span className={styles.plate} aria-label={`Number plate ${c.plate}`}>
                        <span className={styles.plateBand} aria-hidden="true">
                          <span className={styles.holo} />
                          IND
                        </span>
                        <span className={styles.plateText}>{c.plate}</span>
                      </span>
                    )}
                  </div>
                  <ul className={hs.docRows}>
                    {CAR_DOCS.map(({ kind, label }) => {
                      const doc = c.docs.find((x) => x.kind === kind);
                      const st = doc?.state ? DOC_STATE[doc.state] : null;
                      return (
                        <li key={kind}>
                          <span className={hs.docLabel}>{label}</span>
                          <span className={hs.docValue}>
                            {doc ? (
                              <>
                                {doc.number || (kind === "rc" ? c.plate : "On file")}
                                {doc.validUntil && <span>Valid until {day(doc.validUntil)}</span>}
                              </>
                            ) : (
                              <span className={hs.docMissing}>Not on file yet</span>
                            )}
                          </span>
                          {st ? <span className={`${styles.chip} ${styles[st.cls]}`}>{st.label}</span> : doc?.verified ? <span className={`${styles.chip} ${styles.chipPaid}`}>Checked</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                  {c.docs.some((x) => x.state === "expired" || x.state === "expiring") && (
                    <p className={hs.requestWarn}>
                      <TriangleAlert size={14} strokeWidth={2.2} aria-hidden="true" /> Renew it and send the new copy to the host helpline.
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
          <p className={hs.note}>The team adds your car&apos;s papers after checking the originals. Something wrong or out of date? Call the host helpline on {helplineText}.</p>
        </>
      )}
    </section>
  );
}

/* ---------- Refer a host ---------- */

// Where an invited host is, and in plain words what happens next
const STAGES = [
  { key: "joined", label: "Joined", next: () => "Waiting for them to list their car" },
  { key: "listed", label: "Car listed", next: () => "Waiting for their car's first trip" },
  { key: "earned", label: "First trip done", next: (bonus) => `₹${bonus} comes in your next payout` },
  { key: "paid", label: "Paid to you", next: () => "All done" },
];

export function HostReferrals({ data, onBack }) {
  const api = useHostApi("/api/dashboard/host/referrals", data);
  const [copied, setCopied] = useState(false);
  const r = api.data;
  const bonus = r?.bonus || 500;
  const invited = r?.referrals || [];
  const link = r?.code && typeof window !== "undefined" ? `${window.location.origin}/host-registration?ref=${r.code}` : "";
  const message = `I host my car on MM Miles and earn from it. Join with my link and list yours: ${link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied("failed");
      setTimeout(() => setCopied(false), 2500);
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Host your car on MM Miles", text: message });
        return;
      } catch {
        /* closed: fall back to WhatsApp */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  return (
    <section aria-labelledby="dash-title">
      <Head title="Refer a host" lead={`Invite car owners to host with MM Miles. Earn ₹${bonus} for each one whose car finishes its first trip.`} onBack={onBack} backLabel="Hosting" />
      <LoadState api={api} what="your referrals" />

      {r && (
        <>
          <div className={hs.refHero}>
            <div className={hs.refCopy}>
              <p className={hs.refTitle}>
                ₹{bonus} <span>for every host you bring</span>
              </p>
              <p className={hs.refLead}>It&apos;s added to your next payout once their car completes its first trip.</p>
              {r.code ? (
                <>
                  <div className={hs.refLink}>
                    <span className={hs.refUrl}>{link || "…"}</span>
                    <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={copy} disabled={!link}>
                      {copied === true ? <Check size={15} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={15} strokeWidth={2} aria-hidden="true" />}
                      {copied === true ? "Copied" : copied === "failed" ? "Copy it by hand" : "Copy"}
                    </button>
                  </div>
                  <div className={hs.refButtons}>
                    <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={share} disabled={!link}>
                      <FaWhatsapp size={17} aria-hidden="true" />
                      Share link
                    </button>
                    <span className={hs.refCode}>
                      Code <strong>{r.code}</strong>
                    </span>
                  </div>
                </>
              ) : (
                <div className={hs.refButtons}>
                  <a href={`tel:+91${HOST_HELPLINE}`} className={`${styles.btn} ${styles.btnDark}`}>
                    Refer a host by phone
                  </a>
                  <span className={hs.refCode}>Your invite link isn&apos;t switched on yet. Call the host helpline to refer someone.</span>
                </div>
              )}
            </div>
            <ol className={hs.refSteps}>
              <li>
                <strong>Share your link</strong>
                <span>With friends who own a car.</span>
              </li>
              <li>
                <strong>They register and list their car</strong>
                <span>Within 30 days of opening your link.</span>
              </li>
              <li>
                <strong>Their car finishes its first trip</strong>
                <span>₹{bonus} goes into your next payout.</span>
              </li>
            </ol>
          </div>

          <div className={`${styles.tiles} ${hs.tiles3}`}>
            <div className={styles.tile}>
              <span className={styles.tileValue}>{invited.length}</span>
              <span className={styles.tileLabel}>Hosts joined</span>
            </div>
            <div className={styles.tile}>
              <span className={styles.tileValue}>{invited.filter((x) => x.stage === "joined" || x.stage === "listed").length}</span>
              <span className={styles.tileLabel}>Waiting for a first trip</span>
            </div>
            <div className={`${styles.tile} ${styles.tileHot}`}>
              <span className={styles.tileValue}>{rupees(r.earned || 0)}</span>
              <span className={styles.tileLabel}>Earned</span>
            </div>
          </div>

          <h2 className={styles.subhead}>Hosts you invited</h2>
          {invited.length === 0 ? (
            <Empty Icon={Users} title="No one yet" text="Hosts who register with your link show up here, with how close you are to your bonus." />
          ) : (
            // A classic table: who, how far they've got (4 steps), what happens next, your bonus
            <div className={hs.sched}>
              <table className={`${hs.schedTable} ${hs.rfTable}`}>
                <caption className={styles.srOnly}>Hosts you invited</caption>
                <thead>
                  <tr>
                    <th scope="col">Host</th>
                    <th scope="col">Progress</th>
                    <th scope="col">What happens next</th>
                    <th scope="col" className={hs.rfRight}>
                      Your bonus
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {invited.map((x) => {
                    const at = Math.max(0, STAGES.findIndex((s) => s.key === x.stage));
                    const stage = STAGES[at];
                    const earned = x.stage === "earned" || x.stage === "paid";
                    return (
                      <tr key={x.id}>
                        <td className={hs.rfHost}>
                          <span className={hs.rfWho}>
                            <span className={hs.rfAvatar} aria-hidden="true">
                              {initialsOf(x.name)}
                            </span>
                            <span className={hs.rfName}>
                              <strong>{x.name}</strong>
                              <span>Joined {day(x.joinedAt)}</span>
                            </span>
                          </span>
                        </td>
                        <td className={hs.rfProgress}>
                          <span className={hs.rfStage}>
                            <strong>{stage.label}</strong>
                            <span>
                              Step {at + 1} of {STAGES.length}
                            </span>
                          </span>
                          <span className={hs.rfBar} aria-hidden="true">
                            {STAGES.map((s, i) => (
                              <span key={s.key} className={i <= at ? hs.rfBarOn : ""} />
                            ))}
                          </span>
                        </td>
                        <td className={hs.rfNext}>
                          <span className={hs.schedLabel}>Next</span>
                          {stage.next(x.bonus)}
                        </td>
                        <td className={hs.rfBonus}>
                          <strong className={earned ? "" : hs.rfLater}>{rupees(x.bonus)}</strong>
                          <span>{x.stage === "paid" ? "Paid to you" : earned ? "Earned" : "After their first trip"}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ---------- Updates from the team ---------- */

const TONE = { important: TriangleAlert, tip: Lightbulb, info: Megaphone };
// The team's standing notes link to where the host acts on them
const UPDATE_LINK = {
  "keep-bookings": ["Open Approvals", "host-approvals"],
  refer: ["Open Refer a host", "host-referrals"],
  pause: ["Open Pauses", "host-pauses"],
  documents: ["Open Bookings", "host-bookings"],
};

// Two cards a row (one on phones): a muted icon and the title (with Important / Pinned), the note,
// then a link to act on it. On phones a long note shows two lines and "View more" opens the rest.
export function HostUpdates({ data, onBack, go }) {
  const api = useHostApi("/api/dashboard/host/updates", data);
  const list = api.data?.updates || [];
  // Seen here = read in the bell too
  const ids = list.map((u) => u.id).join(",");
  useEffect(() => {
    if (ids) markUpdatesSeen(ids.split(","));
  }, [ids]);
  return (
    <section aria-labelledby="dash-title">
      <Head title="Updates" lead="News and tips from the MM Miles host team." onBack={onBack} backLabel="Hosting" />
      <LoadState api={api} what="updates" />
      {list.length > 0 && (
        <ul className={hs.upGrid}>
          {list.map((u) => (
            <UpdateCard key={u.id} update={u} go={go} />
          ))}
        </ul>
      )}
    </section>
  );
}

function UpdateCard({ update: u, go }) {
  const Icon = TONE[u.tone] || Megaphone;
  const link = UPDATE_LINK[u.id];
  const important = u.tone === "important";
  const text = useRef(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false); // the note is cut short (phones only)
  useEffect(() => {
    const el = text.current;
    if (!el || open) return;
    const check = () => setCut(el.scrollHeight > el.clientHeight + 1);
    check();
    const watch = new ResizeObserver(check);
    watch.observe(el);
    return () => watch.disconnect();
  }, [open, u.body]);
  const textId = `update-${u.id}`;
  return (
    <li className={hs.upCard}>
      <div className={hs.upHead}>
        <Icon size={18} strokeWidth={1.8} className={`${hs.upIcon} ${important ? hs.upIconWarn : ""}`} aria-hidden="true" />
        <h2>{u.title}</h2>
        {important && <span className={`${styles.chip} ${styles.chipPending}`}>Important</span>}
        {u.pinned && (
          <span className={hs.upPinned}>
            <Pin size={12} strokeWidth={2.2} aria-hidden="true" />
            Pinned
          </span>
        )}
      </div>
      {u.date && <span className={hs.upDate}>{day(u.date)}</span>}
      <p ref={text} id={textId} className={`${hs.upText} ${open ? hs.upTextOpen : ""}`}>
        {u.body}
      </p>
      {((cut || open) || (link && go)) && (
        <div className={hs.upFoot}>
          {(cut || open) && (
            <button type="button" className={hs.upMore} aria-expanded={open} aria-controls={textId} onClick={() => setOpen(!open)}>
              {open ? "View less" : "View more"}
            </button>
          )}
          {link && go && (
            <button type="button" className={hs.upLink} onClick={() => go(link[1])}>
              {link[0]}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/* ---------- Support ---------- */

export function HostSupport({ data, onBack, go }) {
  const openChat = () => window.dispatchEvent(new Event("open-chat"));
  const cards = [
    { Icon: Phone, title: "Host helpline", text: helplineText, meta: "Cars, bookings, payouts", href: `tel:+91${HOST_HELPLINE}`, tone: "dark" },
    { Icon: MessageCircle, title: "Chat with us", text: "Quick questions about hosting, any time.", meta: "Opens the chat", onClick: openChat },
    { Icon: Mail, title: "Email", text: SUPPORT_EMAIL, meta: "We reply within 12 hours", href: `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Host support")}` },
    { Icon: MessageSquareWarning, title: "Raise a complaint", text: "Damage or trouble on a trip, with photos.", meta: "Opens Complaints", onClick: () => go("host-complaints") },
    { Icon: ClipboardCheck, title: "Ask for approval", text: "Cancel a booking, skip a delivery, move or service your car.", meta: "Opens Approvals", onClick: () => go("host-approvals") },
    { Icon: CalendarClock, title: "Pause your car", text: "Using it yourself or sending it for service? Pause the dates.", meta: "Opens Pauses", onClick: () => go("host-pauses") },
    { Icon: ShieldCheck, title: "Hosting rules", text: "How hosting with MM Miles works, insurance and payouts.", meta: "Opens the host page", href: "/host-registration" },
    { Icon: Gift, title: "Refer a host", text: "₹500 for every host whose car finishes a first trip.", meta: "Opens Refer a host", onClick: () => go("host-referrals") },
  ].filter((c) => c && !c.hide);
  return (
    <section aria-labelledby="dash-title">
      <Head title="Support" lead="Help with your cars, bookings and payouts." onBack={onBack} backLabel="Hosting" />
      <div className={styles.cards}>
        {cards.map(({ text, hide, ...c }) => (
          <Card key={c.title} {...c}>
            {text}
          </Card>
        ))}
      </div>
    </section>
  );
}
