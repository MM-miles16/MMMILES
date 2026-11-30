"use client";
// Admin panel: Overview. Revenue (last 24 hours, 7 days, 30 days), the numbers (cars, hosts, users,
// waiting for the team), cities side by side, what's waiting (new cars, host requests,
// complaints), the newest cars, revenue by month and the team.
import { CarFront, ClipboardCheck, MessageSquareWarning, UserRound } from "lucide-react";
import { Head } from "../../shared";
import { COMPLAINT_CATEGORY, REQUEST_LABEL, monthName } from "../host/hostShared";
import { AdminLoad, LinkBtn, Panel, Tiles, count, dayText, money, phoneText, useAdminApi } from "./adminShared";
import styles from "../../dashboard.module.css";
import ad from "../../admin.module.css";

const ROLE = { admin: "Admin", finance: "Finance", manager: "Manager", host: "Host" };

export default function AdminHome({ staff, onBack, go }) {
  const api = useAdminApi("/api/dashboard/admin", staff);
  const d = api.data;
  const can = (id) => Boolean(staff?.sections?.includes(id));

  return (
    <section aria-labelledby="dash-title">
      <Head title="Overview" lead="Everything on MM Miles at a glance." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="the overview" />
      {d && (
        <>
          <Tiles
            items={[
              { value: money(d.revenue.day.collected), label: "Last 24 hours", note: `${count(d.revenue.day.bookings)} bookings`, hot: true },
              { value: money(d.revenue.week.collected), label: "Last 7 days", note: `${count(d.revenue.week.bookings)} bookings` },
              { value: money(d.revenue.month.collected), label: "Last 30 days", note: `${count(d.revenue.month.bookings)} bookings` },
            ]}
          />
          <Tiles
            cols={4}
            items={[
              { value: count(d.counts.cars.total), label: "Cars", note: `${count(d.counts.cars.live)} live` },
              { value: count(d.counts.hosts.total), label: "Hosts", note: `${count(d.counts.hosts.withCars)} with cars` },
              { value: count(d.counts.users.total), label: "Users", note: `${count(d.counts.users.booked)} have booked` },
              { value: count(d.waiting.cars + d.waiting.requests + d.waiting.complaints), label: "Waiting for you", note: "Cars, requests, complaints" },
            ]}
          />

          {/* two columns that each stack their panels, so a short panel never leaves a gap */}
          <div className={ad.cols}>
            <div className={ad.col}>
            <Panel title="By city">
              <table className={ad.mini}>
                <caption className={styles.srOnly}>Cars, hosts and users by city</caption>
                <thead>
                  <tr>
                    <th scope="col">City</th>
                    <th scope="col" className={ad.right}>
                      Cars
                    </th>
                    <th scope="col" className={ad.right}>
                      Live
                    </th>
                    <th scope="col" className={ad.right}>
                      Hosts
                    </th>
                    <th scope="col" className={ad.right}>
                      Users
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.cities
                    .filter((c) => c.city !== "Other" || c.cars || c.hosts || c.users)
                    .map((c) => (
                      <tr key={c.city}>
                        <th scope="row">{c.city === "Other" ? "Other or not known" : c.city}</th>
                        <td className={ad.right}>{count(c.cars)}</td>
                        <td className={ad.right}>{count(c.live)}</td>
                        <td className={ad.right}>{count(c.hosts)}</td>
                        <td className={ad.right}>{count(c.users)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="New cars" action={can("admin-cars") && <LinkBtn onClick={() => go("admin-cars")}>Open Cars</LinkBtn>}>
              {d.newCars.length ? (
                <ul className={ad.list}>
                  {d.newCars.map((c) => (
                    <li key={c.id}>
                      <span className={ad.listThumb}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {c.image ? <img src={c.image} alt="" /> : <CarFront size={16} strokeWidth={1.8} aria-hidden="true" />}
                      </span>
                      <span className={ad.listMain}>
                        <strong>{c.name}</strong>
                        <span>{[c.plate, [c.area, c.city].filter(Boolean).join(", "), c.host].filter(Boolean).join(" | ")}</span>
                      </span>
                      <span className={`${styles.chip} ${c.live ? styles.chipPaid : styles.chipMuted}`}>{c.live ? "Live" : "Not live"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={ad.none}>No cars yet.</p>
              )}
            </Panel>
            <Panel title="Team" action={can("admin-staff") && <LinkBtn onClick={() => go("admin-staff")}>Open Staff</LinkBtn>}>
              <ul className={ad.list}>
                {d.team.map((t) => (
                  <li key={t.phone}>
                    <span className={ad.listThumb} aria-hidden="true">
                      <UserRound size={16} strokeWidth={1.8} />
                    </span>
                    <span className={ad.listMain}>
                      <strong>{t.name || phoneText(t.phone)}</strong>
                      {t.name && <span>{phoneText(t.phone)}</span>}
                    </span>
                    <span className={ad.roles}>
                      {t.roles.map((r) => (
                        <span key={r} className={`${styles.chip} ${styles.chipMuted}`}>
                          {ROLE[r] || r}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
            </div>
            <div className={ad.col}>
            <Panel title="Waiting for you" action={can("admin-approvals") && <LinkBtn onClick={() => go("admin-approvals")}>Open Approvals</LinkBtn>}>
              <ul className={ad.counts}>
                <li>
                  <CarFront size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span>New cars from hosts</span>
                  <strong>{count(d.waiting.cars)}</strong>
                </li>
                <li>
                  <ClipboardCheck size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span>Host requests</span>
                  <strong>{count(d.waiting.requests)}</strong>
                </li>
                <li>
                  <MessageSquareWarning size={17} strokeWidth={1.8} aria-hidden="true" />
                  <span>Open complaints</span>
                  <strong>{count(d.waiting.complaints)}</strong>
                </li>
              </ul>
              {d.waiting.latest.length > 0 && (
                <ul className={ad.list} aria-label="Latest">
                  {d.waiting.latest.map((x) => (
                    <li key={`${x.type}-${x.id}`}>
                      <span className={ad.listMain}>
                        <strong>{x.type === "car" ? `New car: ${x.title}` : REQUEST_LABEL[x.kind] || "Request"}</strong>
                        <span>{[x.who, x.car].filter(Boolean).join(" | ")}</span>
                      </span>
                      <span className={ad.listMeta}>{dayText(x.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Revenue by month" action={can("admin-transactions") && <LinkBtn onClick={() => go("admin-transactions")}>Open Transactions</LinkBtn>}>
              <table className={ad.mini}>
                <caption className={styles.srOnly}>Revenue by month</caption>
                <thead>
                  <tr>
                    <th scope="col">Month</th>
                    <th scope="col" className={ad.right}>
                      Bookings
                    </th>
                    <th scope="col" className={ad.right}>
                      Collected
                    </th>
                    <th scope="col" className={ad.right}>
                      MM Miles keeps
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...d.months].reverse().map((m) => (
                    <tr key={m.key}>
                      <th scope="row">{monthName(m.key, true)}</th>
                      <td className={ad.right}>{count(m.bookings)}</td>
                      <td className={ad.right}>{money(m.collected)}</td>
                      <td className={ad.right}>{money(m.mm)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <Panel title="Open complaints" action={can("admin-approvals") && <LinkBtn onClick={() => go("admin-approvals", "complaints")}>Open complaints</LinkBtn>}>
              {d.complaints.length ? (
                <ul className={ad.list}>
                  {d.complaints.map((c) => (
                    <li key={c.id}>
                      <span className={ad.listMain}>
                        <strong>{COMPLAINT_CATEGORY[c.category] || "Complaint"}</strong>
                        <span>{c.host}</span>
                      </span>
                      <span className={ad.listMeta}>{dayText(c.at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={ad.none}>No open complaints.</p>
              )}
            </Panel>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
