"use client";
// Host panel: Pauses (in "Requests and help"). Every time a car is off bookings that isn't a
// customer's trip, in one place:
//   Upcoming — pauses on now and coming up (personal use or maintenance, the host's own or
//              entered for them by the team), plus maintenance on booked dates that's waiting for
//              the team's approval. Offline bookings are for the managers only; hosts never see them.
//   Past     — the history (last 12 months, /api/dashboard/host/blocks).
// Maintenance is always the host's own job; MM Miles never services the cars.
// A pause that hasn't started can be removed; one that's on now can be ended now (it stays in the
// history). "Pause a car" opens the same form as My cars (live cars only).
import { useMemo, useState } from "react";
import Image from "next/image";
import { CalendarOff, CarFront } from "lucide-react";
import { Empty, Head, LoadError, SkeletonRows } from "../../shared";
import { NumberPlate, hostSend, nowFace, useHostApi, when } from "./hostShared";
import { PauseSheet } from "./HostSheets";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const REASON = { personal: "Personal use", maintenance: "Maintenance", notready: "Before your start date", other: "Not available" };
const HISTORY = "/api/dashboard/host/blocks";

// "9 hrs", "2 days", "1 day 12 hrs", "45 min"
function length(start, end) {
  const mins = Math.max(0, Math.round((new Date(end) - new Date(start)) / 60000));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  const days = Math.floor(hrs / 24);
  const rest = hrs % 24;
  return `${days} day${days > 1 ? "s" : ""}${rest ? ` ${rest} hr${rest > 1 ? "s" : ""}` : ""}`;
}

export default function HostPauses({ data, onBack, onBlocksChange, onRequest }) {
  const [tab, setTab] = useState("upcoming");
  const [pauseCar, setPauseCar] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState("");
  const history = useHostApi(HISTORY, data);
  const cars = useMemo(() => new Map(data.cars.map((c) => [String(c.id), c])), [data.cars]);
  const liveCars = data.cars.filter((c) => c.live);
  const now = nowFace();

  // On now and coming up, then maintenance waiting for approval
  const upcoming = useMemo(() => {
    const rows = (data.blocks || []).map((b) => ({ ...b, state: new Date(b.start).getTime() <= now ? "now" : "soon" }));
    const waiting = (data.requests || [])
      .filter((r) => r.kind === "maintenance" && r.status === "pending" && r.details?.start)
      .map((r) => ({ id: `r-${r.id}`, carId: r.carId, start: r.details.start, end: r.details.end, kind: "maintenance", own: false, state: "waiting" }));
    return [...rows, ...waiting].sort((a, b) => String(a.start).localeCompare(String(b.start)));
  }, [data.blocks, data.requests, now]);
  const past = history.data?.blocks || [];

  const end = async (b) => {
    setBusy(b.id);
    try {
      const started = b.state === "now";
      const res = data.sample ? { ok: true, block: started ? { ...b, end: new Date(now).toISOString() } : null } : await hostSend(`${HISTORY}?id=${encodeURIComponent(b.id)}`, "DELETE");
      onBlocksChange((data.blocks || []).filter((x) => x.id !== b.id));
      // one that had started is kept, at the top of the history
      if (res.block) {
        const { state, ...kept } = { ...b, ...res.block };
        history.replace({ ...(history.data || {}), blocks: [kept, ...past] });
      }
      setNotice("");
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(null);
    }
  };

  const tabs = [
    { key: "upcoming", label: "Upcoming", count: upcoming.length },
    { key: "past", label: "Past", count: history.status === "ready" ? past.length : null },
  ];
  const list = tab === "upcoming" ? upcoming : past;

  return (
    <section aria-labelledby="dash-title">
      <Head
        title="Pauses"
        lead="Personal use and maintenance, upcoming and past."
        onBack={onBack}
        backLabel="Hosting"
        action={
          liveCars.length > 0 ? (
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setPauseCar(liveCars[0])}>
              Pause a car
            </button>
          ) : null
        }
      />

      {notice && (
        <div className={styles.notice} role="alert">
          <span>{notice}</span>
          <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => setNotice("")}>
            OK
          </button>
        </div>
      )}

      <div className={styles.segment} role="tablist" aria-label="Pauses">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`${styles.segBtn} ${tab === t.key ? styles.segActive : ""}`} onClick={() => setTab(t.key)}>
            {t.label}
            {t.count != null && <span className={styles.segCount}>{t.count}</span>}
          </button>
        ))}
      </div>

      {tab === "past" && history.status === "loading" ? (
        <SkeletonRows count={3} height={64} />
      ) : tab === "past" && history.status === "error" ? (
        <LoadError onRetry={history.reload} />
      ) : list.length === 0 ? (
        tab === "upcoming" ? (
          <Empty Icon={CalendarOff} title="No pauses coming up" text={liveCars.length ? "Using a car yourself or taking it for maintenance? Pause it for those dates." : "Only live cars can be paused."}>
            {liveCars.length > 0 && (
              <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setPauseCar(liveCars[0])}>
                Pause a car
              </button>
            )}
          </Empty>
        ) : (
          <Empty Icon={CalendarOff} title="No past pauses" text="Pauses show here once they're over." />
        )
      ) : (
        <div className={hs.sched}>
          <table className={`${hs.schedTable} ${hs.pzTable}`}>
            <caption className={styles.srOnly}>{tab === "upcoming" ? "Pauses on now and coming up" : "Past pauses"}</caption>
            <thead>
              <tr>
                <th scope="col">Car</th>
                <th scope="col">When</th>
                <th scope="col">Length</th>
                <th scope="col">Reason</th>
                {tab === "upcoming" && (
                  <>
                    <th scope="col">Status</th>
                    <th scope="col">
                      <span className={styles.srOnly}>Actions</span>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {list.map((b) => {
                const car = cars.get(String(b.carId));
                return (
                  <tr key={b.id}>
                    <td>
                      <span className={hs.schedCar}>
                        <span className={hs.schedThumb}>{car?.image ? <Image src={car.image} alt="" fill sizes="64px" className={hs.pzImg} /> : <CarFront size={18} strokeWidth={1.8} aria-hidden="true" />}</span>
                        <span className={hs.subCarText}>
                          <strong>{car?.name || "Your car"}</strong>
                          {car?.plate && <NumberPlate plate={car.plate} className={hs.realPlateSm} />}
                        </span>
                      </span>
                    </td>
                    <td className={hs.pzWhen}>
                      <strong>{when(b.start)}</strong>
                      <span>to {when(b.end)}</span>
                    </td>
                    <td className={hs.pzCell}>
                      <span className={hs.schedLabel}>Length</span>
                      {length(b.start, b.end)}
                    </td>
                    <td className={hs.pzCell}>
                      <span className={hs.schedLabel}>Reason</span>
                      {REASON[b.kind] || "Not available"}
                      {/* maintenance the team entered for the host (it can't be removed here) */}
                      {b.kind === "maintenance" && !b.own && b.state !== "waiting" && <span className={hs.pzBy}>Added by the team</span>}
                    </td>
                    {tab === "upcoming" && (
                      <>
                        <td className={hs.pzStatus}>
                          {b.state === "now" ? (
                            <span className={`${styles.chip} ${styles.chipPaid}`}>On now</span>
                          ) : b.state === "waiting" ? (
                            <span className={`${styles.chip} ${styles.chipPending}`}>Waiting</span>
                          ) : (
                            <span className={`${styles.chip} ${styles.chipUpcoming}`}>Upcoming</span>
                          )}
                        </td>
                        <td className={hs.schedAct}>
                          {b.own && (
                            <button
                              type="button"
                              className={`${styles.btnSm} ${styles.btnLine}`}
                              onClick={() => end(b)}
                              disabled={busy === b.id}
                              aria-label={`${b.state === "now" ? "End" : "Remove"} the pause from ${when(b.start)}`}
                            >
                              {b.state === "now" ? "End now" : "Remove"}
                            </button>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <PauseSheet
        car={pauseCar}
        bookings={data.bookings}
        hostName={data.host?.name}
        cars={liveCars}
        sample={data.sample}
        onClose={() => setPauseCar(null)}
        onDone={(block) => {
          setPauseCar(null);
          setTab("upcoming");
          onBlocksChange([...(data.blocks || []), block].sort((a, b) => String(a.start).localeCompare(String(b.start))));
        }}
        onRequest={(request) => {
          setPauseCar(null);
          setTab("upcoming");
          onRequest(request);
        }}
      />
    </section>
  );
}
