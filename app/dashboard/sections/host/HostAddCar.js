"use client";
// Adding a car, and the UPI ID payouts go to.
//   AddCarSheet  five short steps in the compact host-sheet look (each fits without scrolling),
//                nothing optional: the car (2020 or newer) → type and fuel → where it's parked (live
//                location fills the address) → photos → papers (RC and insurance photos, insurance
//                date, the date the car can start from). Colour is chosen with type and fuel. The daily price is set by an admin or manager when they approve the car, not
//                by the host (user, 2026-11-30). Every photo becomes a WebP as it's added.
//                Photos upload one at a time as they're added (made smaller first). The car goes to
//                the team, who check it, set the price and list it; until then it's "Sent to the
//                team". Also used to change a car the team asked changes for (open.submission).
//   UpiSheet     add or change the UPI ID payouts are sent to (stored for the team)
// In the dev preview (data.sample) nothing is sent: answers are made up in the page.
import { useEffect, useRef, useState } from "react";
import { ChevronRight, CircleCheck, ImagePlus, LoaderCircle, LocateFixed, MapPin, RotateCcw, X } from "lucide-react";
import { currentAddress } from "@/lib/geo";
import { Sheet } from "../../shared";
import { DoneFooter, DoneView, NumberPlate, hostSend } from "./hostShared";
import { Choices, FieldError, shrink } from "./HostSheets";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";

const STEPS = ["The car", "Type and fuel", "Where it's parked", "Photos", "Papers"];
const MAKES = ["Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Kia", "Toyota", "Honda", "MG", "Renault", "Nissan", "Skoda", "Volkswagen", "Citroen", "Jeep"];
const TYPES = ["Hatchback", "Sedan", "Compact SUV", "SUV", "MUV"];
const FUELS = ["Petrol", "Diesel", "CNG", "Electric"];
const GEARS = ["Manual", "Automatic"];
const SEATS = ["4", "5", "6", "7", "8"];
const COLOURS = ["White", "Silver", "Grey", "Black", "Red", "Blue", "Brown", "Other"];
const READY_DAYS = 90; // the car can start from today up to 90 days ahead
const MIN_YEAR = 2020; // MM Miles takes cars from 2020 or newer
const CITIES = ["Chennai", "Bengaluru"];
const MIN_PHOTOS = 3;
const MAX_PHOTOS = 8;
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR + 1 - MIN_YEAR }, (_, i) => String(MIN_YEAR + i));
const todayIso = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); // the Indian date
const lastReadyIso = () => new Date(Date.now() + 330 * 60000 + READY_DAYS * 864e5).toISOString().slice(0, 10);

const BLANK = { make: "", model: "", year: "", plate: "", type: "", fuel: "", transmission: "", seats: "5", color: "", kmDriven: "", city: "", area: "", address: "", lat: "", lng: "", rcNumber: "", insuranceNumber: "", insuranceValidUntil: "", availableFrom: "", note: "" };
// A new car's id (its photos are uploaded under it before the details are sent)
const newRef = () =>
  crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const plateOk = (v) => {
  const s = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(s) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(s);
};
// The city in a found address, if it's one MM Miles works in
const cityIn = (address) => (/chennai/i.test(address) ? "Chennai" : /bengaluru|bangalore/i.test(address) ? "Bengaluru" : "");
// The area in a found address: the part just before the city ("…, Anna Nagar, Chennai, …")
const areaIn = (address) => {
  const parts = String(address).split(",").map((x) => x.trim());
  const at = parts.findIndex((x) => /^(chennai|bengaluru|bangalore)\b/i.test(x));
  const area = at > 0 ? parts[at - 1] : "";
  return /[a-z]/i.test(area) && area.length <= 60 ? area : "";
};

// What's missing on a step, or ""
function stepError(step, f, photos, docs) {
  if (step === 0) {
    if (!f.make.trim() || !f.model.trim()) return "Enter the car's make and model.";
    if (!f.year) return "Choose the year the car was made.";
    if (!plateOk(f.plate)) return "Enter the number plate, like TN 09 AB 1234.";
  }
  if (step === 1 && (!f.type || !f.fuel || !f.transmission)) return "Choose the type, fuel and gearbox.";
  if (step === 1 && !f.color) return "Choose the car's colour.";
  if (step === 2) {
    if (!f.city) return "Choose the city.";
    if (f.address.trim().length < 10) return "Enter the full address where customers collect the car.";
  }
  if (step === 3) {
    if (photos.some((p) => p.status === "uploading")) return "Wait for the photos to finish uploading.";
    if (photos.filter((p) => p.status === "done").length < MIN_PHOTOS) return `Add at least ${MIN_PHOTOS} photos of the car.`;
  }
  if (step === 4) {
    if (docs.rc?.status !== "done" || docs.insurance?.status !== "done") return docs.rc?.status === "uploading" || docs.insurance?.status === "uploading" ? "Wait for the papers to finish uploading." : "Add a photo of the RC and of the insurance.";
    if (!f.insuranceValidUntil) return "Enter the date the insurance is valid until.";
    if (f.insuranceValidUntil < todayIso()) return "The insurance has expired. Renew it first.";
    if (!f.availableFrom) return "Choose the date the car can start from.";
    if (f.availableFrom < todayIso() || f.availableFrom > lastReadyIso()) return `Choose a start date within the next ${READY_DAYS} days.`;
  }
  return "";
}

// The car being added, centred at the top of steps 2 to 5: name and year, then its plate
function CarLine({ form }) {
  const name = `${form.make} ${form.model}`.trim();
  if (!name) return null;
  return (
    <div className={hs.acHead}>
      <strong>
        {name}
        {form.year ? <span> {form.year}</span> : null}
      </strong>
      {plateOk(form.plate) && <NumberPlate plate={form.plate.toUpperCase()} className={hs.realPlateSm} />}
    </div>
  );
}

// open: { submission? } or null. onDone(submission) after it's sent.
// Five short steps in the compact host-sheet look (no step bar, "Step 2 of 5" under the title),
// each one fitting without scrolling: the car → type and fuel → where it's parked (live location
// fills the address) → photos → papers and price.
export function AddCarSheet({ open, sample, onClose, onDone }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(BLANK);
  const [photos, setPhotos] = useState([]); // { key, url, path, status: uploading | done | error, file }
  const [docs, setDocs] = useState({}); // rc / insurance → { url, path, status }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null); // the car, once sent
  const [loc, setLoc] = useState({ status: "idle", error: "" }); // live location on "Where"
  const ref = useRef("");
  const fileRef = useRef(null);
  const docRef = useRef({});
  const editing = open?.submission || null;

  useEffect(() => {
    if (!open) return;
    const s = open.submission;
    ref.current = s?.ref || newRef();
    setDone(null);
    setStep(0);
    setError("");
    setLoc({ status: "idle", error: "" });
    setForm(s ? { ...BLANK, ...Object.fromEntries(Object.entries(s.details || {}).map(([k, v]) => [k, v == null ? "" : String(v)])), plate: s.plate || "" } : BLANK);
    setPhotos(s ? s.photos.map((p, i) => ({ key: `old-${i}`, url: p.url, path: p.path, status: "done" })) : []);
    setDocs(s ? Object.fromEntries(Object.entries(s.docPhotos || {}).map(([k, p]) => [k, { url: p.url, path: p.path, status: "done" }])) : {});
  }, [open]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: typeof e === "string" ? e : e.target.value }));
    setError("");
  };

  // Where: the host's live location fills the address (and the city, when it's one we work in)
  const locate = async () => {
    setLoc({ status: "busy", error: "" });
    try {
      const found = await currentAddress();
      setForm((f) => ({ ...f, address: found.address, lat: found.lat, lng: found.lng, city: f.city || cityIn(found.address), area: f.area || areaIn(found.address) }));
      setError("");
      setLoc({ status: "done", error: "" });
    } catch (err) {
      setLoc({ status: "error", error: err.message });
    }
  };

  // One photo: make it smaller, then upload it
  const upload = async (file, kind) => {
    const small = await shrink(file);
    if (sample) {
      await new Promise((r) => setTimeout(r, 500));
      return `sample/${ref.current}/${kind}-${Date.now()}.jpg`;
    }
    const body = new FormData();
    body.set("ref", ref.current);
    body.set("kind", kind);
    body.set("photo", small, small.name);
    const { path } = await hostSend("/api/dashboard/host/cars/photos", "POST", body);
    return path;
  };

  const addPhotos = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    setError("");
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setError(`A car can have ${MAX_PHOTOS} photos.`);
    const items = files.slice(0, room).map((file) => ({ key: `${Date.now()}-${Math.random()}`, url: URL.createObjectURL(file), path: null, status: "uploading", file }));
    setPhotos((list) => [...list, ...items]);
    for (const item of items) {
      try {
        const path = await upload(item.file, "car");
        setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, path, status: "done" } : p)));
      } catch (err) {
        setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, status: "error" } : p)));
        setError(err.message);
      }
    }
  };

  const retry = async (item) => {
    setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, status: "uploading" } : p)));
    try {
      const path = await upload(item.file, "car");
      setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, path, status: "done" } : p)));
      setError("");
    } catch (err) {
      setPhotos((list) => list.map((p) => (p.key === item.key ? { ...p, status: "error" } : p)));
      setError(err.message);
    }
  };

  const addDoc = async (kind, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setDocs((d) => ({ ...d, [kind]: { url: URL.createObjectURL(file), path: null, status: "uploading" } }));
    try {
      const path = await upload(file, kind);
      setDocs((d) => ({ ...d, [kind]: { ...d[kind], path, status: "done" } }));
    } catch (err) {
      setDocs((d) => ({ ...d, [kind]: { ...d[kind], status: "error" } }));
      setError(err.message);
    }
  };

  const next = (e) => {
    e?.preventDefault();
    const problem = stepError(step, form, photos, docs);
    if (problem) return setError(problem);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      setError("");
      return;
    }
    send();
  };

  const send = async () => {
    if (Object.values(docs).some((d) => d.status === "uploading")) return setError("Wait for the papers to finish uploading.");
    setBusy(true);
    setError("");
    const body = {
      ref: ref.current,
      details: { ...form, plate: form.plate, seats: Number(form.seats), year: Number(form.year) },
      photos: photos.filter((p) => p.status === "done").map((p) => p.path),
      docPhotos: Object.fromEntries(Object.entries(docs).filter(([, d]) => d.status === "done").map(([k, d]) => [k, d.path])),
    };
    try {
      let submission;
      if (sample) {
        await new Promise((r) => setTimeout(r, 500));
        const { plate, ...details } = body.details;
        submission = {
          id: editing?.id || `sample-car-${Date.now()}`,
          ref: ref.current,
          status: "submitted",
          plate: plate.toUpperCase(),
          name: `${form.make} ${form.model}`.trim(),
          details,
          photos: photos.filter((p) => p.status === "done").map((p) => ({ path: p.path, url: p.url })),
          docPhotos: {},
          teamNote: null,
          vehicleId: null,
          createdAt: editing?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } else if (editing) {
        ({ submission } = await hostSend("/api/dashboard/host/cars", "PATCH", { id: editing.id, action: "update", ...body }));
      } else {
        ({ submission } = await hostSend("/api/dashboard/host/cars", "POST", body));
      }
      setDone(submission);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const doneCount = photos.filter((p) => p.status === "done").length;
  const last = step === STEPS.length - 1;

  if (done) {
    const finish = () => onDone(done);
    return (
      <Sheet
        open={Boolean(open)}
        onClose={finish}
        title={editing ? "Changes sent" : "Car sent to the team"}
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        footer={<DoneFooter onDone={finish} />}
      >
        <DoneView title={`${done.name} is with the team`} text="They'll check the car and its papers, set the price and put it live." note="Follow its progress in My cars." />
      </Sheet>
    );
  }

  return (
    <Sheet
      open={Boolean(open)}
      onClose={onClose}
      title={editing ? "Update your car" : "Add a car"}
      lead={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
      onSubmit={next}
      className={hs.tsSheet}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={() => (step ? (setStep(step - 1), setError("")) : onClose())}>
            {step ? "Back" : "Cancel"}
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            {last ? "Send to the team" : "Continue"}
          </button>
        </>
      }
    >
      <div className={`${hs.form} ${hs.formTight}`}>
        {step > 0 && <CarLine form={form} />}

        {/* 1. The car */}
        {step === 0 && (
          <>
            <div className={styles.fieldRow}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Make</span>
                <input className={styles.input} value={form.make} onChange={set("make")} list="host-car-makes" placeholder="Maruti Suzuki" maxLength={40} />
                <datalist id="host-car-makes">
                  {MAKES.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Model</span>
                <input className={styles.input} value={form.model} onChange={set("model")} placeholder="Swift VXi" maxLength={60} />
              </label>
            </div>
            <Choices label="Year" options={YEARS.map((y) => [y, y])} value={form.year} onChange={set("year")} />
            <div className={styles.fieldRow}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Number plate</span>
                <input className={`${styles.input} ${hs.plateInput}`} value={form.plate} onChange={set("plate")} placeholder="TN 09 AB 1234" maxLength={14} autoCapitalize="characters" />
              </label>
              {/* the plate as it'll show, once it reads right */}
              <div className={hs.acPlate} aria-hidden={!plateOk(form.plate)}>
                {plateOk(form.plate) ? <NumberPlate plate={form.plate.toUpperCase()} /> : <span>Shows here</span>}
              </div>
            </div>
            <p className={hs.acHint}>We take cars from {MIN_YEAR} or newer.</p>
          </>
        )}

        {/* 2. Type and fuel */}
        {step === 1 && (
          <>
            <Choices label="Type" options={TYPES.map((t) => [t, t])} value={form.type} onChange={set("type")} />
            <Choices label="Fuel" options={FUELS.map((t) => [t, t])} value={form.fuel} onChange={set("fuel")} />
            <div className={hs.acPair}>
              <Choices label="Gearbox" options={GEARS.map((t) => [t, t])} value={form.transmission} onChange={set("transmission")} />
              <Choices label="Seats" options={SEATS.map((t) => [t, t])} value={form.seats} onChange={set("seats")} />
            </div>
            <Choices label="Colour" options={COLOURS.map((t) => [t, t])} value={form.color} onChange={set("color")} />
          </>
        )}

        {/* 3. Where it's parked: live location first (it fills everything), or type it */}
        {step === 2 && (
          <>
            <div className={hs.liveLocWrap}>
              <button type="button" className={`${hs.acLocate} ${loc.status === "done" ? hs.acLocateDone : ""}`} onClick={locate} disabled={loc.status === "busy"}>
                <span className={hs.acLocateIcon} aria-hidden="true">
                  {loc.status === "busy" ? (
                    <LoaderCircle size={18} strokeWidth={2.2} className={hs.spin} />
                  ) : loc.status === "done" ? (
                    <CircleCheck size={18} strokeWidth={2.2} />
                  ) : (
                    <LocateFixed size={18} strokeWidth={2.2} />
                  )}
                </span>
                <span className={hs.liveLocText} aria-live="polite">
                  <strong>{loc.status === "busy" ? "Finding your location" : loc.status === "done" ? "Location added" : "Use my live location"}</strong>
                  <span>{loc.status === "done" ? "Check the address below" : "Stand where the car is parked"}</span>
                </span>
                {loc.status !== "busy" && (loc.status === "done" ? <RotateCcw size={15} strokeWidth={2.2} className={hs.acLocateEnd} aria-label="Try again" /> : <ChevronRight size={18} strokeWidth={2.2} className={hs.acLocateEnd} aria-hidden="true" />)}
              </button>
              <FieldError>{loc.error}</FieldError>
            </div>

            <div className={styles.orRule}>
              <span>{loc.status === "done" ? "Your address" : "or type it"}</span>
            </div>

            <div className={hs.acCity} role="radiogroup" aria-label="City">
              {CITIES.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={form.city === c} className={`${hs.acCityBtn} ${form.city === c ? hs.acCityOn : ""}`} onClick={() => set("city")(c)}>
                  <MapPin size={15} strokeWidth={2} aria-hidden="true" />
                  {c}
                </button>
              ))}
            </div>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Area</span>
              <input className={styles.input} value={form.area} onChange={set("area")} placeholder="Anna Nagar" maxLength={60} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Full address</span>
              <textarea className={styles.input} rows={2} value={form.address} onChange={set("address")} maxLength={300} placeholder="House or flat, street, area, city and PIN code" />
            </label>
            <p className={hs.acHint}>Only the area shows on the site.</p>
          </>
        )}

        {/* 4. Photos */}
        {step === 3 && (
          <div className={`${styles.field} ${hs.acLabel}`}>
            <span className={styles.fieldLabel}>
              Photos <span className={hs.acCount}>{doneCount} of {MAX_PHOTOS}, at least {MIN_PHOTOS}</span>
            </span>
            <div className={hs.carPhotos}>
              {photos.map((p, i) => (
                <span key={p.key} className={`${hs.carPhoto} ${p.status === "error" ? hs.carPhotoBad : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.url && <img src={p.url} alt={`Photo ${i + 1}`} />}
                  {i === 0 && p.status === "done" && <span className={hs.cover}>Cover</span>}
                  {p.status === "uploading" && (
                    <span className={hs.photoState} aria-label="Uploading">
                      <LoaderCircle size={20} className={hs.spin} aria-hidden="true" />
                    </span>
                  )}
                  {p.status === "error" && (
                    <button type="button" className={hs.photoState} onClick={() => retry(p)} aria-label={`Try photo ${i + 1} again`}>
                      <RotateCcw size={18} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  )}
                  <button type="button" className={hs.photoRemove} onClick={() => setPhotos((list) => list.filter((x) => x.key !== p.key))} aria-label={`Remove photo ${i + 1}`}>
                    <X size={14} strokeWidth={2.4} />
                  </button>
                </span>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button type="button" className={`${hs.photoAdd} ${hs.carPhotoAdd}`} onClick={() => fileRef.current?.click()}>
                  <ImagePlus size={20} strokeWidth={1.9} aria-hidden="true" />
                  Add
                </button>
              )}
            </div>
            <p className={hs.acHint}>Front, back, both sides and inside, in daylight. The first one is the cover.</p>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={addPhotos} />
          </div>
        )}

        {/* 5. Papers: everything here is needed (the price is the team's) */}
        {step === 4 && (
          <>
            <div className={hs.acDocs}>
              <DocTile label="RC photo" doc={docs.rc} onPick={() => docRef.current.rc?.click()} />
              <DocTile label="Insurance photo" doc={docs.insurance} onPick={() => docRef.current.insurance?.click()} />
            </div>
            <div className={styles.fieldRow}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Insurance valid until</span>
                <input type="date" className={styles.input} value={form.insuranceValidUntil} min={todayIso()} onChange={set("insuranceValidUntil")} />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Ready from</span>
                <input type="date" className={styles.input} value={form.availableFrom} min={todayIso()} max={lastReadyIso()} onChange={set("availableFrom")} />
              </label>
            </div>
            <input
              ref={(el) => {
                docRef.current.rc = el;
              }}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => addDoc("rc", e)}
            />
            <input
              ref={(el) => {
                docRef.current.insurance = el;
              }}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => addDoc("insurance", e)}
            />
            <p className={hs.acHint}>The team checks the papers and sets the daily price when it approves the car.</p>
          </>
        )}

        <FieldError>{error}</FieldError>
      </div>
    </Sheet>
  );
}

// A paper's photo: a big tile to tap; once added it shows the photo with a tick
function DocTile({ label, doc, onPick }) {
  const state = doc?.status;
  return (
    <button type="button" className={`${hs.acDoc} ${state === "done" ? hs.acDocDone : ""} ${state === "error" ? hs.acDocBad : ""}`} onClick={onPick} aria-label={`${label}: ${state === "done" ? "added, tap to change" : state === "uploading" ? "uploading" : "add a photo"}`}>
      {doc?.url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={doc.url} alt="" />
      )}
      {state === "uploading" ? (
        <LoaderCircle size={20} className={hs.spin} aria-hidden="true" />
      ) : state === "done" ? null : (
        <ImagePlus size={20} strokeWidth={1.9} aria-hidden="true" />
      )}
      <span className={hs.acDocLabel}>
        {state === "done" && <CircleCheck size={13} strokeWidth={2.4} aria-hidden="true" />}
        {label}
      </span>
      {state !== "done" && <span className={hs.acDocSub}>{state === "uploading" ? "Uploading" : state === "error" ? "Didn't upload. Tap to try again" : "Tap to add"}</span>}
    </button>
  );
}

/* ---------- UPI ID for payouts ---------- */

const upiOk = (v) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,255}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(v);

export function UpiSheet({ open, current, sample, onClose, onDone }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    if (!open) return;
    setValue(current || "");
    setError("");
    setSaved(null);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    const upiId = value.trim();
    if (!upiOk(upiId)) return setError("Enter a UPI ID like name@okaxis.");
    setBusy(true);
    setError("");
    try {
      if (!sample) await hostSend("/api/dashboard/host/upi", "PATCH", { upiId });
      setSaved(upiId);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    const finish = () => onDone(saved);
    return (
      <Sheet
        open={open}
        onClose={finish}
        title="UPI ID saved"
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
        footer={<DoneFooter onDone={finish} />}
      >
        <DoneView title="Payouts will go to" text={saved} note="You can change it any time from Payouts." />
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={current ? "Change UPI ID" : "Add your UPI ID"}
      lead="Where MM Miles sends your payouts. Check it carefully: money sent to a wrong ID can't be pulled back."
      onSubmit={submit}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            Save
          </button>
        </>
      }
    >
      <div className={hs.form}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>UPI ID</span>
          <input
            className={`${styles.input} ${error ? styles.inputError : ""}`}
            value={value}
            onChange={(e) => {
              setValue(e.target.value.replace(/\s/g, ""));
              setError("");
            }}
            placeholder="name@okaxis"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            maxLength={120}
            data-autofocus
          />
        </label>
        <FieldError>{error}</FieldError>
        <p className={hs.formHint}>Find it in your UPI app (Google Pay, PhonePe, Paytm or your bank&apos;s app) under your profile.</p>
      </div>
    </Sheet>
  );
}
