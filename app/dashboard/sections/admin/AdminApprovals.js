"use client";
// Admin panel: Approvals. Everything hosts send to the team, in three lists:
//   New cars     cars hosts added (photos, papers, details): approve (with the daily price, which
//                the team sets, never the host), ask for changes, turn down
//   Requests     cancel a booking, can't deliver, new address, maintenance on booked dates, go live:
//                approve (which also does it, see /api/dashboard/admin/approvals) or refuse
//   Complaints   from hosts about a booking: mark as being looked into, or reply and resolve
// Each list shows what's waiting first; "Answered" shows the rest. Every decision opens a short
// pop-up that says what will happen, with a note for the host (needed when refusing).
import { useMemo, useState } from "react";
import { CalendarOff, CarFront, ClipboardCheck, MapPin, MapPinned, MessageSquareWarning, Phone, Power, Search, Truck, XCircle } from "lucide-react";
import { Empty, Head, MoreText, Sheet, day, rupees } from "../../shared";
import { COMPLAINT_CATEGORY, NumberPlate, REQUEST_LABEL, when } from "../host/hostShared";
import { AdminLoad, Person, PhotoViewer, Segment, adminSend, openPhoto, phoneText, useAdminApi } from "./adminShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";
import ad from "../../admin.module.css";

const API = "/api/dashboard/admin/approvals";

const CAR_STATUS = {
  submitted: ["New", "chipUpcoming"],
  in_review: ["Checking", "chipPending"],
  changes_needed: ["Changes asked", "chipPending"],
  approved: ["Approved", "chipPaid"],
  rejected: ["Turned down", "chipMuted"],
};
const REQ_STATUS = { pending: ["Waiting", "chipUpcoming"], approved: ["Approved", "chipPaid"], rejected: ["Refused", "chipMuted"] };
const CPL_STATUS = { open: ["New", "chipUpcoming"], in_review: ["Looking into it", "chipPending"], resolved: ["Resolved", "chipPaid"] };
const KIND_ICON = { cancel_booking: XCircle, no_delivery: Truck, change_address: MapPinned, maintenance: CalendarOff, go_live: Power };

const OPEN = {
  car: (x) => ["submitted", "in_review", "changes_needed"].includes(x.status),
  request: (x) => x.status === "pending",
  complaint: (x) => x.status !== "resolved",
};

// What each decision does, said plainly in its pop-up
function decision(type, action, item) {
  const d = item.details || {};
  if (type === "car") {
    if (action === "approve") {
      const later = d.availableFrom && d.availableFrom > new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
      return {
        title: "Approve this car",
        lead: `Set the daily price. The car goes live on MM Miles straight away and shows in the host's panel${later ? `; it can be booked from ${day(d.availableFrom)}` : ""}.`,
        label: "Approve and go live",
        note: "Note for the host (optional)",
        price: true,
      };
    }
    if (action === "changes") return { title: "Ask for changes", lead: "The host sees your note and can change the car and send it again.", label: "Ask for changes", note: "What should the host change?", needNote: true };
    if (action === "reject") return { title: "Turn down this car", lead: "The host sees it as not approved, with your reason.", label: "Turn down", note: "Why is it turned down?", needNote: true };
    return { title: "Mark as checking", lead: "The host sees that the team is checking the car.", label: "Mark as checking" };
  }
  if (type === "request") {
    if (action === "reject") return { title: "Refuse this request", lead: "Nothing changes. The host sees your reason.", label: "Refuse", note: "Why is it refused?", needNote: true };
    const lead = {
      go_live: `${item.car?.name || "The car"} goes live and customers can book it straight away.`,
      maintenance: `${item.car?.name || "The car"} is blocked from ${when(d.start)} to ${when(d.end)}.${d.bookings?.length ? ` Booked then: ${d.bookings.join(", ")}; move or cancel those bookings.` : ""}`,
      change_address: d.lat != null ? "The car's map pin moves to the new address. Check the area name on the listing." : "Update the car's address on the listing.",
      cancel_booking: `${d.bookingCode || "The booking"} is cancelled by the host and ${rupees(d.penalty || item.penalty)} (20%) comes off their next payout. Refund the customer ${rupees(d.total || item.booking?.total)} from Razorpay.`,
      no_delivery: "Arrange the handover with the customer: pickup from the host, or someone else delivers.",
    }[item.kind];
    return { title: `Approve: ${REQUEST_LABEL[item.kind] || "request"}`, lead, label: "Approve", note: "Note for the host (optional)" };
  }
  if (action === "review") return { title: "Mark as being looked into", lead: "The host sees that the team is looking into it.", label: "Mark it" };
  return { title: "Reply and resolve", lead: "The host sees your reply under the complaint.", label: "Send reply", note: "Your reply to the host", needNote: true };
}

export default function AdminApprovals({ staff, onBack, startTab }) {
  const api = useAdminApi(API, staff);
  const [tab, setTab] = useState(startTab === "complaints" || startTab === "requests" ? startTab : "cars");
  const [show, setShow] = useState("open");
  const [open, setOpen] = useState(null); // { type, action, item }
  const d = api.data;

  const lists = useMemo(() => ({ cars: d?.cars || [], requests: d?.requests || [], complaints: d?.complaints || [] }), [d]);
  const typeOf = { cars: "car", requests: "request", complaints: "complaint" };
  const waiting = (k) => lists[k].filter(OPEN[typeOf[k]]).length;
  const list = lists[tab].filter((x) => (show === "open" ? OPEN[typeOf[tab]](x) : !OPEN[typeOf[tab]](x)));

  const replace = (type, item) => {
    const key = { car: "cars", request: "requests", complaint: "complaints" }[type];
    api.replace({ ...d, [key]: d[key].map((x) => (String(x.id) === String(item.id) ? item : x)) });
  };

  return (
    <section aria-labelledby="dash-title">
      <Head title="Approvals" lead="New cars, requests and complaints from hosts." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="approvals" />
      {d && (
        <>
          <Segment
            label="What to show"
            value={tab}
            onChange={(k) => {
              setTab(k);
              setShow("open");
            }}
            options={[
              { key: "cars", label: "New cars", count: waiting("cars") },
              { key: "requests", label: "Requests", count: waiting("requests") },
              { key: "complaints", label: "Complaints", count: waiting("complaints") },
            ]}
          />
          <div className={ad.subTabs} role="tablist" aria-label="Waiting or answered">
            {[
              ["open", "Waiting"],
              ["done", "Answered"],
            ].map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={show === k} className={`${ad.subTab} ${show === k ? ad.subTabOn : ""}`} onClick={() => setShow(k)}>
                {label}
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            <Empty
              Icon={tab === "cars" ? CarFront : tab === "requests" ? ClipboardCheck : MessageSquareWarning}
              title={show === "open" ? "Nothing waiting" : "Nothing answered yet"}
              text={show === "open" ? "When hosts send something, it shows up here." : "What you approve, refuse or resolve shows up here."}
            />
          ) : (
            <div className={hs.requests}>
              {tab === "cars" && list.map((x) => <CarItem key={x.id} x={x} onAct={(action) => setOpen({ type: "car", action, item: x })} />)}
              {tab === "requests" && list.map((x) => <RequestItem key={x.id} x={x} onAct={(action) => setOpen({ type: "request", action, item: x })} />)}
              {tab === "complaints" && list.map((x) => <ComplaintItem key={x.id} x={x} onAct={(action) => setOpen({ type: "complaint", action, item: x })} />)}
            </div>
          )}
        </>
      )}

      <PhotoViewer />
      <DecideSheet
        open={open}
        sample={api.sample}
        onClose={() => setOpen(null)}
        onDone={(type, item) => {
          setOpen(null);
          if (item) replace(type, item);
          else api.reload();
        }}
      />
    </section>
  );
}

// The customer on a booking: who they are and how to reach them.
//   request    Call, and "Find another car" while the trip hasn't started (to replace the car)
//   complaint  Call, and their address with "Location" (the trip is over: no other car needed)
function Customer({ booking, complaint = false }) {
  const c = booking?.customer;
  if (!c && !booking?.findCar) return null;
  const upcoming = booking?.start && new Date(booking.start).getTime() > Date.now() + 330 * 60000;
  const address = complaint || booking?.delivery ? c?.address : null;
  const ten = String(c?.phone || "").replace(/\D/g, "").slice(-10);
  return (
    <div className={ad.customer}>
      <span className={ad.customerText}>
        <span className={ad.customerLabel}>Customer</span>
        <strong>{c?.name || "Not known"}</strong>
        <span>{[ten ? phoneText(ten) : null, c?.email].filter(Boolean).join(" | ")}</span>
        {address && <span>{complaint ? address : `Delivery to ${address}`}</span>}
      </span>
      <span className={ad.customerActions}>
        {ten && (
          <a href={`tel:+91${ten}`} className={`${styles.btnSm} ${styles.btnLine}`}>
            <Phone size={14} strokeWidth={2} aria-hidden="true" />
            Call
          </a>
        )}
        {complaint && c?.address && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`} target="_blank" rel="noopener noreferrer" className={`${styles.btnSm} ${styles.btnLine}`}>
            <MapPin size={14} strokeWidth={2} aria-hidden="true" />
            Location
          </a>
        )}
        {!complaint && upcoming && booking?.findCar && (
          <a href={booking.findCar} target="_blank" rel="noopener noreferrer" className={`${styles.btnSm} ${styles.btnLine}`}>
            <Search size={14} strokeWidth={2} aria-hidden="true" />
            Find another car
          </a>
        )}
      </span>
    </div>
  );
}

function Chip({ map, status }) {
  const [label, cls] = map[status] || ["", "chipMuted"];
  return <span className={`${styles.chip} ${styles[cls]}`}>{label}</span>;
}

function Foot({ at, decided, children }) {
  return (
    <div className={hs.requestFoot}>
      <span className={styles.updateDate}>
        Sent {day(at)}
        {decided ? ` | Answered ${day(decided)}` : ""}
      </span>
      {children && <div className={ad.actions}>{children}</div>}
    </div>
  );
}

function Btn({ dark, onClick, children }) {
  return (
    <button type="button" className={`${styles.btnSm} ${dark ? styles.btnDark : styles.btnLine}`} onClick={onClick}>
      {children}
    </button>
  );
}

function CarItem({ x, onAct }) {
  const d = x.details || {};
  const open = OPEN.car(x);
  const facts = [
    ["Year", d.year],
    ["Type", d.type],
    ["Fuel and gearbox", [d.fuel, d.transmission].filter(Boolean).join(", ")],
    ["Seats", d.seats],
    ["Colour", d.color],
    ["Requested on", d.availableFrom ? day(d.availableFrom) : null], // the date the host asked the car to start from
    ["Where", [d.area, d.city].filter(Boolean).join(", ")],
    ["Daily price", d.dailyRate ? `${rupees(d.dailyRate)} a day${d.pricedBy ? `, set by ${d.pricedBy}` : ""}` : null],
    ["Insurance valid until", d.insuranceValidUntil ? day(d.insuranceValidUntil) : null],
  ].filter(([, v]) => v);
  const papers = Object.entries(x.docPhotos || {}).filter(([, p]) => p?.url);
  return (
    <article className={hs.request}>
      <span className={styles.updateIcon} aria-hidden="true">
        <CarFront size={19} strokeWidth={2} />
      </span>
      <div className={hs.requestBody}>
        <div className={hs.requestHead}>
          <h2 className={styles.updateTitle}>{x.name}</h2>
          <Chip map={CAR_STATUS} status={x.status} />
        </div>
        <div className={ad.itemWho}>
          {x.plate && <NumberPlate plate={x.plate} className={hs.realPlateSm} />}
          {x.host && <Person name={x.host.name} phone={x.host.phone} />}
        </div>
        <dl className={`${hs.requestFacts} ${ad.facts}`}>
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          {d.address && (
            <div className={ad.factWide}>
              <dt>Address</dt>
              <dd>{d.address}</dd>
            </div>
          )}
        </dl>
        {(x.photos?.length > 0 || papers.length > 0) && (
          <div className={ad.photos}>
            {(x.photos || []).filter((p) => p.url).map((p, i, all) => (
              <button key={p.url} type="button" className={ad.photo} aria-label={`Car photo ${i + 1}`} onClick={() => openPhoto(all.map((q) => q.url), i, x.name)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" />
              </button>
            ))}
            {papers.map(([k, p]) => (
              <button key={k} type="button" className={`${ad.photo} ${ad.paper}`} onClick={() => openPhoto(p.url, 0, `${k === "rc" ? "RC" : "Insurance"} | ${x.name}`)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" />
                <span>{k === "rc" ? "RC" : k === "insurance" ? "Insurance" : k}</span>
              </button>
            ))}
          </div>
        )}
        {x.teamNote && (
          <MoreText className={hs.teamNote}>
            <strong>Your note:</strong> {x.teamNote}
          </MoreText>
        )}
        <Foot at={x.createdAt} decided={!open ? x.updatedAt : null}>
          {open && (
            <>
              {x.status === "submitted" && <Btn onClick={() => onAct("review")}>Mark as checking</Btn>}
              <Btn onClick={() => onAct("changes")}>Ask for changes</Btn>
              <Btn onClick={() => onAct("reject")}>Turn down</Btn>
              <Btn dark onClick={() => onAct("approve")}>
                Approve
              </Btn>
            </>
          )}
        </Foot>
      </div>
    </article>
  );
}

function RequestItem({ x, onAct }) {
  const d = x.details || {};
  const Icon = KIND_ICON[x.kind] || ClipboardCheck;
  const open = OPEN.request(x);
  return (
    <article className={hs.request}>
      <span className={`${styles.updateIcon} ${x.status === "rejected" ? hs.iconBad : ""}`} aria-hidden="true">
        <Icon size={19} strokeWidth={2} />
      </span>
      <div className={hs.requestBody}>
        <div className={hs.requestHead}>
          <h2 className={styles.updateTitle}>{REQUEST_LABEL[x.kind] || "Request"}</h2>
          <Chip map={REQ_STATUS} status={x.status} />
        </div>
        <div className={ad.itemWho}>
          {x.host && <Person name={x.host.name} phone={x.host.phone} />}
          {x.car && (
            <span className={ad.itemCar}>
              <strong>{x.car.name}</strong>
              {x.car.plate && <NumberPlate plate={x.car.plate} className={hs.realPlateSm} />}
            </span>
          )}
        </div>
        <dl className={`${hs.requestFacts} ${ad.facts}`}>
          {(d.bookingCode || x.booking?.code) && (
            <div>
              <dt>Booking</dt>
              <dd>{d.bookingCode || x.booking.code}</dd>
            </div>
          )}
          {d.start && (
            <div>
              <dt>{x.kind === "maintenance" ? "Dates" : "Trip"}</dt>
              <dd className={hs.factRange}>
                <span>{when(d.start)}</span>
                <span>to {when(d.end)}</span>
              </dd>
            </div>
          )}
          {d.reason && (
            <div>
              <dt>Reason</dt>
              <dd>{d.reason}</dd>
            </div>
          )}
          {d.address && (
            <div>
              <dt>New address</dt>
              <dd>{d.address}</dd>
            </div>
          )}
          {d.lat != null && d.lng != null && (
            <div>
              <dt>Location</dt>
              <dd>
                <a href={`https://www.google.com/maps?q=${d.lat},${d.lng}`} target="_blank" rel="noopener noreferrer" className={hs.fleetLink}>
                  Open in Google Maps
                </a>
              </dd>
            </div>
          )}
          {d.bookings?.length > 0 && (
            <div>
              <dt>Booked then</dt>
              <dd>{d.bookings.join(", ")}</dd>
            </div>
          )}
          {d.note && (
            <div className={ad.factWide}>
              <dt>Host&apos;s note</dt>
              <dd>{d.note}</dd>
            </div>
          )}
        </dl>
        <Customer booking={x.booking} />
        {x.kind === "maintenance" && open && d.bookings?.length > 0 && <p className={hs.requestWarn}>The car is booked then. If you approve, move or cancel {d.bookings.join(", ")} first.</p>}
        {x.kind === "cancel_booking" && open && (d.penalty || x.penalty) > 0 && (
          <p className={hs.requestWarn}>
            If approved, {rupees(d.penalty || x.penalty)} (20%) comes off the host&apos;s next payout, and the customer is refunded {rupees(d.total || x.booking?.total)}.
          </p>
        )}
        {x.teamNote && (
          <MoreText className={hs.teamNote}>
            <strong>Your note:</strong> {x.teamNote}
          </MoreText>
        )}
        <Foot at={x.createdAt} decided={x.decidedAt}>
          {open && (
            <>
              <Btn onClick={() => onAct("reject")}>Refuse</Btn>
              <Btn dark onClick={() => onAct("approve")}>
                Approve
              </Btn>
            </>
          )}
        </Foot>
      </div>
    </article>
  );
}

function ComplaintItem({ x, onAct }) {
  const open = OPEN.complaint(x);
  return (
    <article className={hs.request}>
      <span className={styles.updateIcon} aria-hidden="true">
        <MessageSquareWarning size={19} strokeWidth={2} />
      </span>
      <div className={hs.requestBody}>
        <div className={hs.requestHead}>
          <h2 className={styles.updateTitle}>{COMPLAINT_CATEGORY[x.category] || "Complaint"}</h2>
          <Chip map={CPL_STATUS} status={x.status} />
        </div>
        <div className={ad.itemWho}>
          {x.host && <Person name={x.host.name} phone={x.host.phone} />}
          {x.car && (
            <span className={ad.itemCar}>
              <strong>{x.car.name}</strong>
              {x.car.plate && <NumberPlate plate={x.car.plate} className={hs.realPlateSm} />}
            </span>
          )}
        </div>
        <dl className={`${hs.requestFacts} ${ad.facts}`}>
          {x.booking && (
            <div>
              <dt>Booking</dt>
              <dd>{x.booking.code}</dd>
            </div>
          )}
          {x.booking?.start && (
            <div>
              <dt>Trip</dt>
              <dd className={hs.factRange}>
                <span>{when(x.booking.start)}</span>
                <span>to {when(x.booking.end)}</span>
              </dd>
            </div>
          )}
          <div className={ad.factWide}>
            <dt>What happened</dt>
            <dd>{x.details}</dd>
          </div>
        </dl>
        {x.photos?.length > 0 && (
          <div className={ad.photos}>
            {x.photos.map((url, i) => (
              <button key={url} type="button" className={ad.photo} aria-label={`Photo ${i + 1}`} onClick={() => openPhoto(x.photos, i, COMPLAINT_CATEGORY[x.category] || "Complaint")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" />
              </button>
            ))}
          </div>
        )}
        <Customer booking={x.booking} complaint />
        {x.teamNote && (
          <MoreText className={hs.teamNote}>
            <strong>Your reply:</strong> {x.teamNote}
          </MoreText>
        )}
        <Foot at={x.createdAt}>
          {open && (
            <>
              {x.status === "open" && <Btn onClick={() => onAct("review")}>Looking into it</Btn>}
              <Btn dark onClick={() => onAct("resolve")}>
                Reply and resolve
              </Btn>
            </>
          )}
        </Foot>
      </div>
    </article>
  );
}

function DecideSheet({ open, sample, onClose, onDone }) {
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);
  const id = open ? `${open.type}-${open.item.id}-${open.action}` : null;
  if (id !== key) {
    setKey(id);
    setNote("");
    setPrice(open?.item?.details?.dailyRate ? String(open.item.details.dailyRate) : "");
    setError("");
    setBusy(false);
  }
  if (!open) return null;
  const info = decision(open.type, open.action, open.item);

  const submit = async (e) => {
    e.preventDefault();
    if (info.price && !(Number(price) >= 500 && Number(price) <= 50000)) {
      setError("Set the daily price, between ₹500 and ₹50,000.");
      return;
    }
    if (info.needNote && !note.trim()) {
      setError("Write a note for the host first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let item;
      if (sample) {
        const next = {
          car: { approve: "approved", changes: "changes_needed", reject: "rejected", review: "in_review" },
          request: { approve: "approved", reject: "rejected" },
          complaint: { review: "in_review", resolve: "resolved" },
        }[open.type][open.action];
        const now = new Date().toISOString();
        item = { ...open.item, status: next, teamNote: note.trim() || open.item.teamNote || null, decidedAt: now, updatedAt: now };
        if (info.price) item.details = { ...(open.item.details || {}), dailyRate: Number(price), pricedBy: "You" };
      } else {
        ({ item } = await adminSend(API, "PATCH", { type: open.type, id: open.item.id, action: open.action, note: note.trim(), ...(info.price ? { price: Number(price) } : {}) }));
      }
      onDone(open.type, item);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={info.title}
      lead={info.lead}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            {info.label}
          </button>
        </>
      }
    >
      {info.price && (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Daily price</span>
          <span className={hs.rupeeInput}>
            <span aria-hidden="true">₹</span>
            <input
              className={styles.input}
              value={price}
              onChange={(e) => {
                setError("");
                setPrice(e.target.value.replace(/\D/g, ""));
              }}
              inputMode="numeric"
              placeholder="2200"
              maxLength={5}
              aria-label="Daily price in rupees"
            />
          </span>
        </label>
      )}
      {info.note && (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{info.note}</span>
          <textarea className={styles.input} rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}
