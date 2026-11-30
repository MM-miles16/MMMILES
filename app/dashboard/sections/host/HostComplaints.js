"use client";
// Host panel: Complaints. The host reports a problem with a booking (damage, the customer's
// behaviour, a late return, fuel, cleanliness, a fine…) with photos, and follows what the team does.
import { useState } from "react";
import { Ban, Clock3, Fuel, MessageSquareText, MessageSquareWarning, ReceiptText, ShieldAlert, Sparkles, Wrench } from "lucide-react";
import { day, Empty, Head, SkeletonRows } from "../../shared";
import { COMPLAINT_CATEGORY, COMPLAINT_STATUS, useHostApi } from "./hostShared";
import { ComplaintSheet } from "./HostSheets";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const ICON = { damage: Wrench, behaviour: ShieldAlert, late_return: Clock3, fuel: Fuel, cleanliness: Sparkles, fine: ReceiptText, other: MessageSquareWarning };

export default function HostComplaints({ data, onBack }) {
  const api = useHostApi("/api/dashboard/host/complaints", data);
  const [open, setOpen] = useState(null);
  const list = api.data?.complaints || [];
  const bookings = new Map(data.bookings.map((b) => [String(b.id), b]));
  const started = data.bookings.some((b) => b.status === "onTrip" || b.status === "completed");

  return (
    <section aria-labelledby="dash-title">
      <Head
        title="Complaints"
        lead="Report damage, a customer's behaviour or anything else that went wrong on a trip."
        onBack={onBack}
        backLabel="Hosting"
        action={
          started && (
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setOpen({})}>
              Raise a complaint
            </button>
          )
        }
      />

      {api.status === "loading" && <SkeletonRows count={2} height={110} />}
      {api.status === "error" && (
        <div className={styles.notice} role="alert">
          <span>We couldn&apos;t load your complaints right now.</span>
          <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={api.reload}>
            Try again
          </button>
        </div>
      )}

      {api.data && list.length === 0 && (
        <Empty Icon={MessageSquareWarning} title="No complaints" text={started ? "If a customer damages your car or causes trouble, tell us here with photos and we'll take it up." : "Once a trip has started you can report any problem with it here."} />
      )}

      {/* Each complaint on its own card: what and when with its status; the car, booking and
          customer in three cells; what happened with the photos; the team's reply at the foot */}
      {list.length > 0 && (
        <div className={hs.cpList}>
          {list.map((c) => {
            const Icon = ICON[c.category] || Ban;
            const st = COMPLAINT_STATUS[c.status] || COMPLAINT_STATUS.open;
            const b = bookings.get(String(c.bookingId));
            return (
              <article key={c.id} className={hs.cpCard}>
                <div className={hs.cpHead}>
                  <Icon size={18} strokeWidth={1.8} className={hs.cpIcon} aria-hidden="true" />
                  <div className={hs.cpTitle}>
                    <h2>{COMPLAINT_CATEGORY[c.category] || "Complaint"}</h2>
                    <span>Sent {day(c.createdAt)}</span>
                  </div>
                  <span className={`${styles.chip} ${styles[st.cls]}`}>{st.label}</span>
                </div>

                <dl className={hs.cpFacts}>
                  <div>
                    <dt>Car</dt>
                    <dd>{b?.car || "Your car"}</dd>
                  </div>
                  <div>
                    <dt>Booking</dt>
                    <dd>{b?.code || `#${c.bookingId}`}</dd>
                  </div>
                  <div>
                    <dt>Customer</dt>
                    <dd>{b?.renter?.name || "MM Miles customer"}</dd>
                  </div>
                </dl>

                <div className={hs.cpBody}>
                  <p>{c.details}</p>
                  {c.photos?.length > 0 && (
                    <div className={hs.cpPhotos}>
                      {c.photos.map((url, i) => (
                        <a key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open photo ${i + 1}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url} alt="" loading="lazy" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <p className={`${hs.cpReply} ${c.teamNote ? "" : hs.cpReplyWait}`}>
                  <MessageSquareText size={16} strokeWidth={1.9} aria-hidden="true" />
                  {c.teamNote ? (
                    <span>
                      <strong>From the team</strong>
                      {c.teamNote}
                    </span>
                  ) : (
                    <span>The team will reply here.</span>
                  )}
                </p>
              </article>
            );
          })}
        </div>
      )}

      <ComplaintSheet
        open={open}
        data={data}
        onClose={() => setOpen(null)}
        onDone={(complaint) => {
          setOpen(null);
          api.replace({ ...(api.data || {}), complaints: [complaint, ...list] });
        }}
      />
    </section>
  );
}
