"use client";
// Admin panel lists, each a filter row and a classic table:
//   AdminCars       every car in Chennai and Bengaluru, with the bookings on each car; the team sets
//                   each car's daily price here (never the host)
//   AdminHosts      every host with their cars, money and where they're paid (UPI)
//   AdminUsers      customers by city (their address, else the city they booked in)
//   AdminReferrals  referrals by customers and by hosts
import { useMemo, useState } from "react";
import Image from "next/image";
import { CalendarCheck, CarFront, Cog, Fuel, Gift, MapPin, Store, UserRound, Users } from "lucide-react";
import { Empty, Head, Sheet, copyText, day } from "../../shared";
import { AdminLoad, Bar, CITY_OPTIONS, DataTable, Person, SearchBox, Segment, Tiles, Two, adminSend, count, matches, money, phoneText, useAdminApi } from "./adminShared";
import { NumberPlate } from "../host/hostShared";
import hs from "../../host.module.css";
import styles from "../../dashboard.module.css";
import ad from "../../admin.module.css";

const cityCounts = (rows, cityOf) => ({
  all: rows.length,
  Chennai: rows.filter((r) => cityOf(r) === "Chennai").length,
  Bengaluru: rows.filter((r) => cityOf(r) === "Bengaluru").length,
});

/* ---------- Cars ---------- */

export function AdminCars({ staff, onBack }) {
  const api = useAdminApi("/api/dashboard/admin/cars", staff);
  const [city, setCity] = useState("all");
  const [q, setQ] = useState("");
  const [pricing, setPricing] = useState(null);
  const all = api.data?.cars || [];
  const rows = all.filter((c) => (city === "all" || c.city === city) && matches(q, c.name, c.plate, c.host?.name, c.host?.phone, c.area));
  const sum = (k) => rows.reduce((s, c) => s + c.bookings[k], 0);

  return (
    <section aria-labelledby="dash-title">
      <Head title="Cars" lead="Every car in Chennai and Bengaluru, with its bookings." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="cars" />
      {api.data && (
        <>
          <Bar>
            <Segment label="City" value={city} onChange={setCity} options={CITY_OPTIONS(cityCounts(all, (c) => c.city))} />
            <SearchBox value={q} onChange={setQ} placeholder="Search car, plate or host" />
          </Bar>
          <Tiles
            cols={4}
            items={[
              { value: count(rows.length), label: "Cars", note: `${count(rows.filter((c) => c.live).length)} live` },
              { value: count(sum("total")), label: "Bookings", note: "Paid, not cancelled", hot: true },
              { value: count(sum("upcoming")), label: "Upcoming or on a trip" },
              { value: money(rows.reduce((s, c) => s + c.collected, 0)), label: "Collected", note: "From these cars" },
            ]}
          />
          {rows.length === 0 ? (
            <Empty Icon={CarFront} title="No cars found" text="Try another city or search." />
          ) : (
            // two car cards a row (one on phones), in the host panel's car-card look
            <div className={ad.carGrid}>
              {rows.map((c) => (
                <article key={c.id} className={hs.carCard} aria-label={c.name}>
                  <div className={ad.ccTop}>
                    <span className={`${hs.ccPhoto} ${ad.ccPhoto}`}>{c.image ? <Image src={c.image} alt="" fill sizes="(max-width: 760px) 110px, 150px" className={hs.ccImg} /> : <CarFront size={28} strokeWidth={1.6} aria-hidden="true" />}</span>
                    <div className={ad.ccInfo}>
                      <div className={ad.ccHead}>
                        <h3 className={ad.ccName}>{c.name}</h3>
                        <span className={`${styles.chip} ${c.live ? styles.chipPaid : styles.chipMuted}`}>{c.live ? "Live" : "Not live"}</span>
                      </div>
                      {c.plate && <NumberPlate plate={c.plate} className={hs.realPlateSm} />}
                      <ul className={ad.ccFacts}>
                        <li>
                          <MapPin size={14} strokeWidth={1.9} aria-hidden="true" />
                          <span>{[c.area, c.city].filter(Boolean).join(", ") || "Not set"}</span>
                        </li>
                        <li>
                          <UserRound size={14} strokeWidth={1.9} aria-hidden="true" />
                          <span>{c.host ? [c.host.name, c.host.phone ? phoneText(c.host.phone) : null].filter(Boolean).join(" | ") : "No host"}</span>
                        </li>
                        {(c.fuel || c.transmission || c.year) && (
                          <li>
                            {c.fuel ? <Fuel size={14} strokeWidth={1.9} aria-hidden="true" /> : <Cog size={14} strokeWidth={1.9} aria-hidden="true" />}
                            <span>{[c.year ? `${c.year} model` : null, c.fuel, c.transmission].filter(Boolean).join(" | ")}</span>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                  <dl className={hs.ccStats}>
                    <div>
                      <dt>Price</dt>
                      <dd>{c.dailyRate ? `${money(c.dailyRate)}/day` : "Not set"}</dd>
                    </div>
                    <div>
                      <dt>Bookings</dt>
                      <dd>{count(c.bookings.total)}</dd>
                    </div>
                    <div>
                      <dt>Upcoming</dt>
                      <dd>{count(c.bookings.upcoming)}</dd>
                    </div>
                    <div>
                      <dt>Collected</dt>
                      <dd>{money(c.collected)}</dd>
                    </div>
                  </dl>
                  <div className={ad.ccFoot}>
                    <span className={ad.ccLast}>
                      <CalendarCheck size={14} strokeWidth={1.9} aria-hidden="true" />
                      {c.lastBookedAt ? `Last booked ${day(c.lastBookedAt)}` : "Not booked yet"}
                      {c.bookings.cancelled ? ` | ${c.bookings.cancelled} cancelled` : ""}
                    </span>
                    <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setPricing(c)}>
                      {c.dailyRate ? "Change price" : "Set price"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      <PriceSheet
        car={pricing}
        sample={api.sample}
        onClose={() => setPricing(null)}
        onDone={(id, dailyRate) => {
          setPricing(null);
          api.replace({ ...api.data, cars: api.data.cars.map((c) => (c.id === id ? { ...c, dailyRate } : c)) });
        }}
      />
    </section>
  );
}

// The team sets a car's daily price (₹500 to ₹50,000)
function PriceSheet({ car, sample, onClose, onDone }) {
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);
  if ((car?.id ?? null) !== key) {
    setKey(car?.id ?? null);
    setPrice(car?.dailyRate ? String(car.dailyRate) : "");
    setBusy(false);
    setError("");
  }
  if (!car) return null;

  const submit = async (e) => {
    e.preventDefault();
    const n = Number(price);
    if (!(n >= 500 && n <= 50000)) return setError("Set the daily price, between ₹500 and ₹50,000.");
    setBusy(true);
    setError("");
    try {
      const dailyRate = sample ? n : (await adminSend("/api/dashboard/admin/cars", "PATCH", { carId: car.id, dailyRate: n })).car.dailyRate;
      onDone(car.id, dailyRate);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={car.dailyRate ? "Change the daily price" : "Set the daily price"}
      lead={`${car.name}${car.plate ? `, ${car.plate}` : ""}. Customers see the new price straight away.`}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            Save price
          </button>
        </>
      }
    >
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
      {car.dailyRate ? <p className={ad.payNote}>Now {money(car.dailyRate)} a day.</p> : null}
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}

/* ---------- Hosts ---------- */

export function AdminHosts({ staff, onBack }) {
  const api = useAdminApi("/api/dashboard/admin/hosts", staff);
  const [city, setCity] = useState("all");
  const [q, setQ] = useState("");
  const all = api.data?.hosts || [];
  const inCity = (h, c) => c === "all" || h.cities.includes(c);
  const rows = all.filter((h) => inCity(h, city) && matches(q, h.name, h.phone, h.email, h.upiId));
  const counts = { all: all.length, Chennai: all.filter((h) => inCity(h, "Chennai")).length, Bengaluru: all.filter((h) => inCity(h, "Bengaluru")).length };

  return (
    <section aria-labelledby="dash-title">
      <Head title="Hosts" lead="Every host, their cars, money and where they're paid." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="hosts" />
      {api.data && (
        <>
          <Bar>
            <Segment label="City" value={city} onChange={setCity} options={CITY_OPTIONS(counts)} />
            <SearchBox value={q} onChange={setQ} placeholder="Search name, phone or UPI ID" />
          </Bar>
          <Tiles
            cols={4}
            items={[
              { value: count(rows.length), label: "Hosts", note: `${count(rows.filter((h) => h.cars > 0).length)} with cars` },
              { value: count(rows.filter((h) => h.upiId).length), label: "With a UPI ID", note: `${count(rows.filter((h) => h.cars > 0 && !h.upiId).length)} with cars still missing one` },
              { value: money(rows.reduce((s, h) => s + h.earned, 0)), label: "Hosts have earned", hot: true },
              { value: money(rows.reduce((s, h) => s + h.due, 0)), label: "Due to them now" },
            ]}
          />
          {!api.data.upiReady && (
            <div className={styles.notice} role="status">
              <span>UPI IDs show once the host panel database update (20261128_host_panel.sql) is applied.</span>
            </div>
          )}
          {rows.length === 0 ? (
            <Empty Icon={Store} title="No hosts found" text="Try another city or search." />
          ) : (
            <DataTable
              caption="Hosts"
              rows={rows}
              rowKey={(h) => h.id}
              limit={50}
              columns={[
                { key: "host", label: "Host", cell: (h) => <Person name={h.name} phone={h.phone} sub={h.email} /> },
                { key: "city", label: "City", cell: (h) => <Two main={h.cities.join(", ") || "No car yet"} note={h.since ? `Since ${day(h.since)}` : null} /> },
                { key: "cars", label: "Cars", right: true, cell: (h) => <Two main={count(h.cars)} note={h.cars ? `${h.live} live` : null} /> },
                { key: "bookings", label: "Bookings", right: true, cell: (h) => count(h.bookings) },
                { key: "earned", label: "Earned", right: true, cell: (h) => <Two main={money(h.earned)} note={h.due ? `${money(h.due)} due` : `${money(h.paid)} paid`} /> },
                {
                  key: "bank",
                  label: "Banking (UPI)",
                  cell: (h) =>
                    h.upiId ? (
                      <button type="button" className={ad.copy} onClick={() => copyText(h.upiId, "UPI ID copied")} aria-label={`Copy UPI ID ${h.upiId}`}>
                        {h.upiId}
                      </button>
                    ) : (
                      <span className={ad.muted}>Not added</span>
                    ),
                },
                { key: "status", label: "Status", cell: (h) => <span className={`${styles.chip} ${h.verified ? styles.chipPaid : styles.chipMuted}`}>{h.verified ? "Verified" : "Not verified"}</span> },
              ]}
            />
          )}
        </>
      )}
    </section>
  );
}

/* ---------- Users ---------- */

const PAGE = 10; // users listed at a time ("View more" adds 10)

export function AdminUsers({ staff, onBack }) {
  const api = useAdminApi("/api/dashboard/admin/users", staff);
  const [city, setCity] = useState("all");
  const [q, setQ] = useState("");
  const [visible, setVisible] = useState(PAGE);
  const all = useMemo(() => api.data?.users || [], [api.data]);
  const rows = all.filter((u) => (city === "all" || (city === "none" ? !u.city : u.city === city)) && matches(q, u.name, u.phone, u.email));
  const counts = { ...cityCounts(all, (u) => u.city), none: all.filter((u) => !u.city).length };
  // The list: users who have booked, latest booking first, 10 at a time. A search looks through
  // everyone, so a user who hasn't booked can still be found.
  const searching = q.trim().length > 0;
  const listed = (searching ? rows : rows.filter((u) => u.bookings > 0)).sort((a, b) => String(b.lastBookingAt || "").localeCompare(String(a.lastBookingAt || "")));
  const filter = (set) => (v) => {
    set(v);
    setVisible(PAGE);
  };

  return (
    <section aria-labelledby="dash-title">
      <Head title="Users" lead="Customers by city: from their address, else where they booked." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="users" />
      {api.data && (
        <>
          <Bar>
            <Segment label="City" value={city} onChange={filter(setCity)} options={[...CITY_OPTIONS(counts), { key: "none", label: "Not known", count: counts.none }]} />
            <SearchBox value={q} onChange={filter(setQ)} placeholder="Search name, phone or email" />
          </Bar>
          <Tiles
            cols={4}
            items={[
              { value: count(rows.length), label: "Users", hot: true },
              { value: count(rows.filter((u) => u.bookings > 0).length), label: "Have booked" },
              { value: count(rows.reduce((s, u) => s + u.bookings, 0)), label: "Bookings" },
              { value: money(rows.reduce((s, u) => s + u.spent, 0)), label: "Spent" },
            ]}
          />
          <h2 className={styles.subhead}>{searching ? "Search results" : "Users who have booked"}</h2>
          {listed.length === 0 ? (
            <Empty Icon={Users} title={searching ? "No users found" : "No bookings yet"} text={searching ? "Try another name, phone or email." : "Users who book show up here, latest first."} />
          ) : (
            <>
            <DataTable
              caption={searching ? "Search results" : "Users who have booked"}
              rows={listed.slice(0, visible)}
              rowKey={(u) => u.id}
              columns={[
                { key: "user", label: "User", cell: (u) => <Person name={u.name} phone={u.phone} sub={u.email} /> },
                { key: "city", label: "City", cell: (u) => (u.city ? u.city : <span className={ad.muted}>Not known</span>) },
                { key: "joined", label: "Joined", cell: (u) => <Two main={u.joinedAt ? day(u.joinedAt) : "Not known"} note={u.lastLoginAt ? `Last in ${day(u.lastLoginAt)}` : null} /> },
                { key: "bookings", label: "Bookings", right: true, cell: (u) => <Two main={count(u.bookings)} note={u.cancelled ? `${u.cancelled} cancelled` : null} muted={!u.bookings} /> },
                { key: "spent", label: "Spent", right: true, cell: (u) => <Two main={money(u.spent)} note={u.lastBookingAt ? `Last trip ${day(u.lastBookingAt)}` : null} muted={!u.spent} /> },
              ]}
            />
            {listed.length > visible && (
              <button type="button" className={ad.showAll} onClick={() => setVisible(visible + PAGE)}>
                View more
              </button>
            )}
            </>
          )}
        </>
      )}
    </section>
  );
}

/* ---------- Referrals ---------- */

export function AdminReferrals({ staff, onBack }) {
  const api = useAdminApi("/api/dashboard/admin/referrals", staff);
  const [side, setSide] = useState("users");
  const d = api.data;
  const u = d?.users;
  const h = d?.hosts;

  return (
    <section aria-labelledby="dash-title">
      <Head title="Referrals" lead="Who invites whom: customers and hosts." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="referrals" />
      {d && (
        <>
          <Tiles
            cols={4}
            items={[
              { value: count(u.joined), label: "Friends invited by customers", note: `${money(u.bonusTotal)} in bonuses`, hot: true },
              { value: count(u.inviters.length), label: "Customers who invite" },
              { value: count(h.joined), label: "Hosts invited by hosts", note: `${count(h.earned)} earned the bonus` },
              { value: money(h.bonusTotal), label: "Host bonuses" },
            ]}
          />
          <Segment
            label="Customers or hosts"
            value={side}
            onChange={setSide}
            options={[
              { key: "users", label: "By customers", count: u.joined },
              { key: "hosts", label: "By hosts", count: h.joined },
            ]}
          />
          {side === "users" ? (
            !u.ready ? (
              <div className={styles.notice} role="status">
                <span>Customer referrals are counted once the customer dashboard database update (20261116_customer_dashboard.sql) is applied.</span>
              </div>
            ) : u.inviters.length === 0 ? (
              <Empty Icon={Gift} title="No referrals yet" text="When a friend joins with a customer's link, it shows up here." />
            ) : (
              <>
                <h2 className={styles.subhead}>Customers who invite</h2>
                <DataTable
                  caption="Customers who invite"
                  rows={u.inviters}
                  rowKey={(x) => x.id}
                  limit={30}
                  columns={[
                    { key: "who", label: "Customer", cell: (x) => <Person name={x.name} phone={x.phone} /> },
                    { key: "friends", label: "Friends joined", right: true, cell: (x) => count(x.friends) },
                    { key: "earned", label: "Bonuses given", right: true, cell: (x) => <Two main={money(x.earned)} note={`${x.rewarded} of ${x.friends}`} /> },
                    { key: "last", label: "Last invite", cell: (x) => (x.lastAt ? day(x.lastAt) : "") },
                  ]}
                />
                <h2 className={styles.subhead}>Latest friends</h2>
                <DataTable
                  caption="Latest friends who joined"
                  rows={u.recent}
                  rowKey={(x) => x.id}
                  columns={[
                    { key: "friend", label: "Friend", cell: (x) => <strong>{x.friend}</strong> },
                    { key: "by", label: "Invited by", cell: (x) => x.inviter },
                    { key: "when", label: "Joined", cell: (x) => day(x.joinedAt) },
                    { key: "status", label: "Bonus", cell: (x) => <span className={`${styles.chip} ${x.status === "rewarded" ? styles.chipPaid : styles.chipPending}`}>{x.status === "rewarded" ? "Given" : "Being added"}</span> },
                  ]}
                />
              </>
            )
          ) : !h.ready ? (
            <div className={styles.notice} role="status">
              <span>Host referrals are counted once the host panel database update (20261128_host_panel.sql) is applied.</span>
            </div>
          ) : h.inviters.length === 0 ? (
            <Empty Icon={Gift} title="No host referrals yet" text="When a host invites another host, it shows up here." />
          ) : (
            <>
              <h2 className={styles.subhead}>Hosts who invite</h2>
              <DataTable
                caption="Hosts who invite"
                rows={h.inviters}
                rowKey={(x) => x.id}
                limit={30}
                columns={[
                  { key: "who", label: "Host", cell: (x) => <Person name={x.name} phone={x.phone} /> },
                  { key: "joined", label: "Hosts joined", right: true, cell: (x) => count(x.joined) },
                  { key: "earned", label: "Bonuses earned", right: true, cell: (x) => <Two main={money(x.bonus)} note={`${x.earned} of ${x.joined}`} /> },
                  { key: "last", label: "Last invite", cell: (x) => (x.lastAt ? day(x.lastAt) : "") },
                ]}
              />
              <h2 className={styles.subhead}>Latest hosts</h2>
              <DataTable
                caption="Latest hosts who joined"
                rows={h.recent}
                rowKey={(x) => x.id}
                columns={[
                  { key: "host", label: "New host", cell: (x) => <strong>{x.host}</strong> },
                  { key: "by", label: "Invited by", cell: (x) => x.inviter },
                  { key: "when", label: "Joined", cell: (x) => day(x.joinedAt) },
                  { key: "status", label: "₹500 bonus", cell: (x) => <span className={`${styles.chip} ${x.status === "earned" ? styles.chipPaid : styles.chipPending}`}>{x.status === "earned" ? "Earned" : "After first trip"}</span> },
                ]}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
