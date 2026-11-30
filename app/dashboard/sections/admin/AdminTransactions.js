"use client";
// Admin panel: Transactions. Money in, one row per day (totals for the day, never each customer),
// for all cities, Chennai or Bengaluru, over the last 7, 30 or 90 days. A day is the day the
// booking was made. Collected = what customers paid; GST; hosts get 80% of the rental; MM Miles
// keeps the rest. Cancelled bookings are counted on their own (refunds are done in Razorpay).
import { useMemo, useState } from "react";
import { Head, day } from "../../shared";
import { AdminLoad, Bar, DataTable, Segment, Tiles, Two, count, money, useAdminApi } from "./adminShared";

const RANGES = [
  { key: 7, label: "7 days" },
  { key: 30, label: "30 days" },
  { key: 90, label: "90 days" },
];

export default function AdminTransactions({ staff, onBack }) {
  const api = useAdminApi("/api/dashboard/admin/transactions", staff);
  const [city, setCity] = useState("all");
  const [range, setRange] = useState(30);

  const rows = useMemo(() => {
    const days = (api.data?.days || []).slice(0, range);
    return days.map((d) => {
      const parts = city === "all" ? Object.values(d.cities) : [d.cities[city] || {}];
      const sum = (k) => parts.reduce((s, p) => s + (Number(p[k]) || 0), 0);
      return { day: d.day, bookings: sum("bookings"), collected: sum("collected"), gst: sum("gst"), host: sum("host"), mm: sum("mm"), cancelled: sum("cancelled"), cancelledAmount: sum("cancelledAmount") };
    });
  }, [api.data, city, range]);
  const total = (k) => rows.reduce((s, r) => s + r[k], 0);

  return (
    <section aria-labelledby="dash-title">
      <Head title="Transactions" lead="Money in, day by day. Totals for each day, not each customer." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="transactions" />
      {api.data && (
        <>
          <Bar>
            <Segment
              label="City"
              value={city}
              onChange={setCity}
              options={[
                { key: "all", label: "All cities" },
                { key: "Chennai", label: "Chennai" },
                { key: "Bengaluru", label: "Bengaluru" },
              ]}
            />
            <Segment label="Period" value={range} onChange={setRange} options={RANGES} />
          </Bar>

          <Tiles
            cols={4}
            items={[
              { value: money(total("collected")), label: "Collected", note: `${count(total("bookings"))} bookings`, hot: true },
              { value: money(total("mm")), label: "MM Miles keeps", note: "After GST and hosts" },
              { value: money(total("host")), label: "Hosts get", note: "80% of the rental" },
              { value: money(total("gst")), label: "GST", note: total("cancelled") ? `${count(total("cancelled"))} cancelled` : "No cancellations" },
            ]}
          />

          {/* 10 days at a time; changing city or period starts again at 10 */}
          <DataTable
            key={`${city}-${range}`}
            caption="Transactions by day"
            rows={rows}
            rowKey={(r) => r.day}
            step={10}
            columns={[
              { key: "day", label: "Day", cell: (r) => <Two main={day(r.day)} note={new Date(`${r.day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })} /> },
              { key: "bookings", label: "Bookings", right: true, cell: (r) => count(r.bookings) },
              { key: "collected", label: "Collected", right: true, cell: (r) => <Two main={money(r.collected)} muted={!r.collected} /> },
              { key: "gst", label: "GST", right: true, cell: (r) => money(r.gst) },
              { key: "host", label: "Hosts get", right: true, cell: (r) => money(r.host) },
              { key: "mm", label: "MM Miles keeps", right: true, cell: (r) => <Two main={money(r.mm)} muted={!r.mm} /> },
              { key: "cancelled", label: "Cancelled", right: true, cell: (r) => (r.cancelled ? <Two main={count(r.cancelled)} note={money(r.cancelledAmount)} /> : "None") },
            ]}
          />
        </>
      )}
    </section>
  );
}
