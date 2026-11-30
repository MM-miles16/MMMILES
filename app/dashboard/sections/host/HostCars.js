"use client";
// Host panel: My cars. Each car with its photo, number plate, whether it's live on the site (or
// paused right now), price, km rule, trips and earnings. A car that isn't live has "Go live": the
// team checks it and switches it on (a host request); if they say no, their note shows on the car.
// The pauses themselves (upcoming and past) are in the Pauses section. Maintenance is always the host's own job; MM Miles never services the
// cars.
// Pause car (only dates that aren't booked; booked dates can't be given for maintenance)
// and Change address (the team approves). Add a car sends a new car to the team, who check it, set
// the price and list it; until then it's under "Waiting for the team". Below: how customers get the
// cars (pickup always; home delivery is the host's choice).
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, CarFront, ChevronDown, CircleAlert, CircleCheck, Cog, EyeOff, Fuel, LoaderCircle, KeyRound, MapPinned, PauseCircle, Phone, Route, Truck, Users } from "lucide-react";
import { day, Empty, Head, MoreText, rupees } from "../../shared";
import { HOST_HELPLINE, NumberPlate, SUBMISSION_STATUS, helplineText, hostSend, nowFace, pendingFor, when } from "./hostShared";
import { GoLiveSheet, PauseSheet, RequestSheet } from "./HostSheets";
import { AddCarSheet } from "./HostAddCar";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

export default function HostCars({ data, onBack, onBlocksChange, onCarChange, onRequest, onSubmissionsChange }) {
  const [pauseCar, setPauseCar] = useState(null);
  const [adding, setAdding] = useState(null); // { submission? }
  const [withdrawing, setWithdrawing] = useState(null);
  const [notice, setNotice] = useState(""); // an action that didn't work
  const [askFor, setAskFor] = useState(null); // { kind: "change_address", carId }
  const [goLive, setGoLive] = useState(null); // the car to put live (no approval needed)

  // Trips and earnings per car (cancelled bookings don't count)
  const perCar = useMemo(() => {
    const m = new Map();
    for (const b of data.bookings) {
      if (b.status === "cancelled") continue;
      const s = m.get(b.carId) || { trips: 0, earned: 0 };
      s.trips++;
      if (b.status === "completed") s.earned += b.share;
      m.set(b.carId, s);
    }
    return m;
  }, [data.bookings]);

  const cars = data.cars;
  const live = cars.filter((c) => c.live).length;
  const lead = cars.length ? `${cars.length} car${cars.length > 1 ? "s" : ""} on MM Miles, ${live} live for booking.` : "Your cars on MM Miles.";
  const canAdd = true; // always offered; the server says if it isn't switched on yet
  // Cars sent to the team (an approved one drops off once it's in the list above)
  const listedIds = new Set(cars.map((c) => String(c.id)));
  const waitingCars = (data.submissions || []).filter((x) => !(x.status === "approved" && x.vehicleId && listedIds.has(String(x.vehicleId))));

  const withdraw = async (x) => {
    setWithdrawing(x.id);
    try {
      if (!data.sample) await hostSend("/api/dashboard/host/cars", "PATCH", { id: x.id, action: "withdraw" });
      onSubmissionsChange((data.submissions || []).filter((y) => y.id !== x.id));
      setNotice("");
    } catch (err) {
      setNotice(err.message);
    } finally {
      setWithdrawing(null);
    }
  };

  return (
    <section aria-labelledby="dash-title">
      <Head
        title="My cars"
        lead={lead}
        onBack={onBack}
        backLabel="Hosting"
        action={
          canAdd && (cars.length > 0 || waitingCars.length > 0) ? (
            <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setAdding({})}>
              Add a car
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

      {waitingCars.length > 0 && (
        <>
          <h2 className={`${styles.subhead} ${styles.subheadFirst}`}>Waiting for the team</h2>
          {/* A classic table: car, location, sent, status, actions; the team's note in a row under its car */}
          <div className={hs.sched}>
            <table className={`${hs.schedTable} ${hs.subTable}`}>
              <caption className={styles.srOnly}>Cars waiting for the team</caption>
              <thead>
                <tr>
                  <th scope="col">Car</th>
                  <th scope="col">Location</th>
                  <th scope="col">Sent</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className={styles.srOnly}>Actions</span>
                  </th>
                </tr>
              </thead>
              {waitingCars.map((x) => {
                const st = SUBMISSION_STATUS[x.status] || SUBMISSION_STATUS.submitted;
                const cover = x.photos?.[0]?.url;
                const editable = x.status === "submitted" || x.status === "changes_needed";
                return (
                  <tbody key={x.id} className={hs.subGroup}>
                    <tr>
                      <td>
                        <span className={hs.schedCar}>
                          <span className={hs.schedThumb}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {cover ? <img src={cover} alt="" className={hs.subImg} /> : <CarFront size={18} strokeWidth={1.8} aria-hidden="true" />}
                          </span>
                          <span className={hs.subCarText}>
                            <strong>{x.name}</strong>
                            {x.plate && <NumberPlate plate={x.plate} className={hs.realPlateSm} />}
                          </span>
                        </span>
                      </td>
                      <td className={hs.subCell}>
                        <span className={hs.schedLabel}>Location</span>
                        {[x.details?.area, x.details?.city].filter(Boolean).join(", ") || "Not given"}
                      </td>
                      <td className={hs.subCell}>
                        <span className={hs.schedLabel}>Sent</span>
                        {day(x.createdAt)}
                      </td>
                      <td className={hs.subStatus}>
                        <span className={`${styles.chip} ${styles[st.cls]}`}>{st.label}</span>
                      </td>
                      <td className={hs.schedAct}>
                        {editable && (
                          <span className={hs.subActions}>
                            <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} onClick={() => withdraw(x)} disabled={withdrawing === x.id}>
                              Withdraw
                            </button>
                            <button type="button" className={`${styles.btnSm} ${x.status === "changes_needed" ? styles.btnDark : styles.btnLine}`} onClick={() => setAdding({ submission: x })}>
                              {x.status === "changes_needed" ? "Make changes" : "Edit"}
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                    {(x.teamNote || x.status === "approved") && (
                      <tr className={hs.subNoteRow}>
                        <td colSpan={5}>
                          <MoreText className={hs.subNote}>
                            {x.teamNote ? (
                              <>
                                <strong>From the team:</strong> {x.teamNote}
                              </>
                            ) : (
                              x.details?.dailyRate
                                ? `Approved at ${rupees(x.details.dailyRate)} a day. The team is setting it up; it shows below once it's listed.`
                                : "Approved. The team is setting it up; it shows below once it's listed."
                            )}
                          </MoreText>
                        </td>
                      </tr>
                    )}
                  </tbody>
                );
              })}
            </table>
          </div>
          {cars.length > 0 && <h2 className={styles.subhead}>On MM Miles</h2>}
        </>
      )}

      {cars.length === 0 ? (
        waitingCars.length === 0 && (
          <Empty
            Icon={CarFront}
            title="No cars yet"
            text={canAdd ? "Add your car with a few photos and its papers. The team checks it, sets the price and puts it live." : "Cars listed on MM Miles with your number show up here."}
          >
            {canAdd ? (
              <button type="button" className={`${styles.btn} ${styles.btnDark}`} onClick={() => setAdding({})}>
                Add your first car
              </button>
            ) : (
              <a href={`tel:+91${HOST_HELPLINE}`} className={`${styles.btn} ${styles.btnDark}`}>
                Call the host helpline
              </a>
            )}
          </Empty>
        )
      ) : (
        // Each car on its own card (two a row on computers): photo, name and status, plate, year and
        // area, seats, fuel and gearbox; price, trips, earned and km; a "right now" line (on a trip,
        // paused, the next trip, or hidden); anything with the team; then the listing link and the
        // buttons.
        <div className={hs.carGrid}>
          {cars.map((car) => {
            const stats = perCar.get(car.id) || { trips: 0, earned: 0 };
            const now = nowFace();
            const isNow = (x) => new Date(x.start).getTime() <= now && new Date(x.end).getTime() > now;
            const mine = data.bookings.filter((b) => String(b.carId) === String(car.id));
            const onTrip = mine.find((b) => b.status === "onTrip");
            // paused right now (a car out on a trip shows the trip instead)
            const pause = car.live && !onTrip ? data.blocks.find((x) => String(x.carId) === String(car.id) && isNow(x)) : null;
            const next = mine.filter((b) => b.status === "upcoming").sort((a, b) => String(a.start).localeCompare(String(b.start)))[0];
            const moving = pendingFor(data.requests, "change_address", { carId: car.id });
            // going live needs no approval any more (the host taps Go live), so no go-live lines here
            const place = [car.area, car.city].filter(Boolean).join(", ");
            const specs = [
              car.seats && { Icon: Users, text: `${car.seats} seats` },
              car.fuel && { Icon: Fuel, text: car.fuel },
              car.transmission && { Icon: Cog, text: car.transmission },
            ].filter(Boolean);
            const status = onTrip
              ? { Icon: Route, label: "On a trip", text: `Back ${when(onTrip.end)}` }
              : pause
                ? { Icon: PauseCircle, label: "Paused", text: `Until ${when(pause.end)}` }
                : !car.live
                  ? { Icon: EyeOff, label: "Hidden", text: "Customers can't see this car" }
                  : next
                    ? { Icon: CalendarCheck, label: "Next trip", text: when(next.start) }
                    : { Icon: CalendarCheck, label: "Next trip", text: "None booked yet" };
            const rows = [
              ...(moving ? [{ key: "move", Icon: MapPinned, title: "New address", text: moving.details?.address || "", waiting: true }] : []),
            ];
            const chip = pause ? ["Paused", styles.chipPending] : car.live ? ["Live", styles.chipPaid] : ["Not live", styles.chipMuted];
            // a car that isn't live is greyed out and locked: only Go live works (user, 2026-11-29)
            const off = !car.live;
            return (
              <FoldCard key={car.id} className={`${hs.carCard} ${off ? hs.ccOff : ""}`} label={off ? `${car.name}, not live` : car.name}>
                <div className={hs.ccTop}>
                  <span className={hs.ccPhoto}>
                    {car.image ? <Image src={car.image} alt="" fill sizes="(max-width: 760px) 120px, 200px" className={hs.ccImg} /> : <CarFront size={28} strokeWidth={1.6} aria-hidden="true" />}
                  </span>
                  <div className={hs.ccInfo}>
                    <div className={hs.ccHead}>
                      <h3 className={hs.ccName}>{car.name}</h3>
                      <span className={`${styles.chip} ${chip[1]}`}>{chip[0]}</span>
                    </div>
                    {car.plate && <NumberPlate plate={car.plate} className={hs.realPlateSm} />}
                    <p className={`${hs.ccMeta} ${hs.foldMore}`}>
                      {car.year && <span>{car.year} model</span>}
                      {place && <span>{place}</span>}
                    </p>
                    {specs.length > 0 && (
                      <ul className={`${hs.ccSpecs} ${hs.foldMore}`} aria-label="About the car">
                        {specs.map(({ Icon, text }) => (
                          <li key={text}>
                            <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                            {text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <dl className={`${hs.ccStats} ${hs.foldMore}`}>
                  <div>
                    <dt>Price</dt>
                    <dd>{car.dailyRate ? `${rupees(car.dailyRate)}/day` : "Not set"}</dd>
                  </div>
                  <div>
                    <dt>Trips</dt>
                    <dd>{stats.trips}</dd>
                  </div>
                  <div>
                    <dt>Earned</dt>
                    <dd>{rupees(stats.earned)}</dd>
                  </div>
                  <div>
                    <dt>Km limit</dt>
                    <dd>{car.kmLimit ? `${car.kmLimit} km` : "Unlimited"}</dd>
                  </div>
                </dl>

                <p className={hs.ccNow}>
                  <status.Icon size={16} strokeWidth={1.9} aria-hidden="true" />
                  <strong>{status.label}</strong>
                  <span>{status.text}</span>
                </p>

                {car.deliveryReady && (
                  <div className={hs.foldMore}>
                    <CarDelivery car={car} locked={off} sample={data.sample} onChange={(on) => onCarChange(car.id, { homeDelivery: on })} />
                  </div>
                )}

                {rows.length > 0 && (
                  <ul className={hs.fleetRows} aria-label={`${car.name}: with the team`}>
                    {rows.map((r) => (
                      <li key={r.key} className={r.bad ? hs.fleetRowBad : undefined}>
                        <r.Icon size={16} strokeWidth={1.9} aria-hidden="true" className={hs.fleetRowIcon} />
                        <span className={hs.fleetRowText}>
                          <strong>{r.title}</strong>
                          <span>{r.text}</span>
                        </span>
                        {r.waiting && <span className={`${styles.chip} ${styles.chipPending}`}>Waiting</span>}
                      </li>
                    ))}
                  </ul>
                )}

                <div className={hs.ccFoot}>
                  {car.live ? (
                    <Link href={`/car/${car.id}`} className={`${hs.fleetLink} ${hs.foldMore}`}>
                      View listing
                    </Link>
                  ) : (
                    <span />
                  )}
                  <div className={hs.ccActions}>
                    {!moving && (
                      <button
                        type="button"
                        className={`${styles.btnSm} ${styles.btnLine} ${hs.foldMore}`}
                        onClick={() => setAskFor({ kind: "change_address", carId: car.id })}
                        disabled={off}
                        title={off ? "Go live first" : undefined}
                      >
                        Change address
                      </button>
                    )}
                    {/* a live car can be paused; one that isn't goes live straight away (a checklist first) */}
                    {car.live ? (
                      <button type="button" className={`${styles.btnSm} ${styles.btnDark}`} onClick={() => setPauseCar(car)}>
                        Pause car
                      </button>
                    ) : (
                      <button type="button" className={`${styles.btnSm} ${styles.btnDark}`} onClick={() => setGoLive(car)}>
                        Go live
                      </button>
                    )}
                  </div>
                </div>
              </FoldCard>
            );
          })}
        </div>
      )}

      <Delivery data={data} />

      <PauseSheet
        car={pauseCar}
        bookings={data.bookings}
        hostName={data.host?.name}
        cars={cars.filter((c) => c.live)}
        sample={data.sample}
        onClose={() => setPauseCar(null)}
        onDone={(block) => {
          setPauseCar(null);
          onBlocksChange([...data.blocks, block].sort((a, b) => String(a.start).localeCompare(String(b.start))));
        }}
        onRequest={(request) => {
          setPauseCar(null);
          onRequest(request);
        }}
      />
      <AddCarSheet
        open={adding}
        sample={data.sample}
        onClose={() => setAdding(null)}
        onDone={(submission) => {
          setAdding(null);
          const rest = (data.submissions || []).filter((y) => y.id !== submission.id);
          onSubmissionsChange([submission, ...rest]);
        }}
      />
      <GoLiveSheet
        car={goLive}
        sample={data.sample}
        onClose={() => setGoLive(null)}
        onDone={(carId) => {
          setGoLive(null);
          onCarChange(carId, { live: true });
        }}
      />
      <RequestSheet
        open={askFor}
        data={data}
        onClose={() => setAskFor(null)}
        onDone={(request) => {
          setAskFor(null);
          onRequest(request);
        }}
      />
    </section>
  );
}

// A car card that folds on phones: "View more" at the bottom opens everything marked foldMore
function FoldCard({ className, label, children }) {
  const [open, setOpen] = useState(false);
  return (
    <article className={`${className} ${open ? "" : hs.foldShut}`} aria-label={label}>
      {children}
      <button type="button" className={hs.foldToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "View less" : "View more"}
        <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </article>
  );
}

// How customers get the cars, as one panel: the ways the car changes hands (pickup from the host,
// always on; home delivery, the host's choice when it's available — the fee is paid to the host
// directly), the host's pickup areas, a short checklist for every handover, and the host helpline.
// Home delivery for one car: a switch on its card. What happened shows in the row itself for a few
// seconds (no popup); a failed save switches it back.
// locked: the car isn't live, so the switch is shown but can't be changed
function CarDelivery({ car, locked, sample, onChange }) {
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState(null); // { ok, text }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const on = car.homeDelivery === true;

  const toggle = async (next) => {
    clearTimeout(timer.current);
    onChange(next);
    setSaving(true);
    setNote(null);
    try {
      if (!sample) await hostSend("/api/dashboard/host/cars/delivery", "PATCH", { carId: car.id, on: next });
      setNote({ ok: true, text: "Saved" });
      timer.current = setTimeout(() => setNote(null), 4000);
    } catch (err) {
      onChange(!next);
      setNote({ ok: false, text: err.message || "Couldn't save. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={hs.ccDeliver}>
      <Truck size={16} strokeWidth={1.9} aria-hidden="true" />
      <strong>Home delivery</strong>
      <span className={`${hs.ccDeliverState} ${note && !note.ok ? hs.ccDeliverBad : note ? hs.ccDeliverOk : ""}`} role="status" aria-live="polite">
        {saving ? (
          <>
            <LoaderCircle size={14} strokeWidth={2.2} className={hs.spin} aria-hidden="true" />
            Saving
          </>
        ) : note ? (
          <>
            {note.ok ? <CircleCheck size={14} strokeWidth={2.2} aria-hidden="true" /> : <CircleAlert size={14} strokeWidth={2.2} aria-hidden="true" />}
            {note.text}
          </>
        ) : locked ? (
          on ? "On once the car is live" : "Pickup only"
        ) : on ? (
          "Customers can choose it"
        ) : (
          "Pickup only"
        )}
      </span>
      <label className={`${styles.switchRow} ${hs.ccSwitch}`} aria-label={`Home delivery for ${car.name}`}>
        <input type="checkbox" checked={on} disabled={saving || locked} onChange={(e) => toggle(e.target.checked)} />
        <span className={styles.switch} aria-hidden="true" />
      </label>
    </div>
  );
}

function Delivery({ data }) {
  const areas = [...new Set(data.cars.map((c) => [c.area, c.city].filter(Boolean).join(", ")).filter(Boolean))];
  const codes = data.codesReady;
  // home delivery is set on each car above; this sums it up
  const ready = data.cars.some((c) => c.deliveryReady);
  const delivering = data.cars.filter((c) => c.homeDelivery).length;
  const deliveryState = delivering === 0 ? "Off on all cars" : delivering === data.cars.length ? "On for all cars" : `On for ${delivering} of ${data.cars.length} cars`;

  const steps = codes ? ["Check licence and Aadhaar", "Photos and fuel", "Enter pickup code", "Enter return code"] : ["Check licence and Aadhaar", "Photos and fuel", "Hand over the keys", "Check the car at return"];

  return (
    <section className={hs.ho} aria-labelledby="ho-title">
      <h2 id="ho-title" className={styles.subhead}>
        Pickup and delivery
      </h2>
      <div className={hs.hoPanel}>
        <ul className={hs.hoList}>
          <li className={hs.hoRow}>
            <KeyRound size={18} strokeWidth={1.9} className={hs.hoRowIcon} aria-hidden="true" />
            <span className={hs.hoRowText}>
              <strong>Pickup from you</strong>
              <span>{areas.length ? areas.join(", ") : "At your address"}</span>
            </span>
            <span className={hs.hoState}>Always on</span>
          </li>

          {ready && (
            <li className={hs.hoRow}>
              <Truck size={18} strokeWidth={1.9} className={hs.hoRowIcon} aria-hidden="true" />
              <span className={hs.hoRowText}>
                <strong>Home delivery</strong>
                <span>₹500 up to 5 km, then ₹25 a km, paid to you. Switch it on each car.</span>
              </span>
              <span className={hs.hoState}>{deliveryState}</span>
            </li>
          )}
        </ul>

        <div className={hs.hoSteps}>
          <p className={hs.hoStepsTitle}>Every handover</p>
          <ol>
            {steps.map((st) => (
              <li key={st}>{st}</li>
            ))}
          </ol>
        </div>

        {/* the helpline: one centred line that calls it */}
        <div className={hs.hoFoot}>
          <a href={`tel:+91${HOST_HELPLINE}`} className={hs.hoCall}>
            <Phone size={16} strokeWidth={1.9} aria-hidden="true" />
            Host helpline <strong>{helplineText}</strong>
          </a>
        </div>
      </div>
    </section>
  );
}
