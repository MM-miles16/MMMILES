"use client";
// Admin panel: Documents. Car papers (RC, insurance, PUC, and permit / fitness where added) for every
// car, with what's missing, expiring within 30 days or expired; the team adds and updates them here,
// each with a photo of the paper (taken with the phone's camera or uploaded; hosts see them read-only
// in their panel). Host IDs: what was checked on DigiLocker at host
// registration, numbers masked.
import { useRef, useState } from "react";
import { Camera, CircleCheck, FileText, IdCard, Image as ImageIcon, LoaderCircle } from "lucide-react";
import { Empty, Head, Sheet, authHeaders, day } from "../../shared";
import { shrink } from "../host/HostSheets";
import { AdminLoad, Bar, CITY_OPTIONS, CarCell, DataTable, Person, PhotoViewer, SearchBox, Segment, Tiles, Two, adminSend, count, matches, openPhoto, useAdminApi } from "./adminShared";
import styles from "../../dashboard.module.css";
import hs from "../../host.module.css";
import ad from "../../admin.module.css";

const API = "/api/dashboard/admin/docs";
const MAIN = ["rc", "insurance", "puc"];
const KIND_LABEL = { rc: "RC", insurance: "Insurance", puc: "PUC", permit: "Permit", fitness: "Fitness" };

const needsWork = (c) => MAIN.some((k) => !c.docs[k] || c.docs[k].state === "expired" || c.docs[k].state === "expiring");

// One paper, the classic way: a plain status line (amber when it expires soon, red when expired or
// missing), its number in grey, and a small Photo button that opens the photo in a pop-up
function DocCell({ doc, title }) {
  if (!doc) return <span className={`${ad.docLine} ${ad.docBad}`}>Missing</span>;
  const until = doc.validUntil ? day(doc.validUntil) : null;
  const [text, tone] =
    doc.state === "expired"
      ? [`Expired ${until}`, ad.docBad]
      : doc.state === "expiring"
        ? [`Expires ${until}`, ad.docWarn]
        : doc.state === "valid"
          ? [`Valid till ${until}`, ""]
          : ["Added", ""];
  return (
    <span className={ad.docCell}>
      <span className={`${ad.docLine} ${tone}`}>
        {text}
        {doc.state === "valid" && !doc.verified && <span className={ad.docNote}> (not checked)</span>}
      </span>
      {doc.number && <span className={ad.docSub}>{doc.number}</span>}
      {doc.photo && (
        <button type="button" className={ad.docPhotoBtn} onClick={() => openPhoto(doc.photo, 0, title)}>
          <ImageIcon size={13} strokeWidth={2} aria-hidden="true" />
          Photo
        </button>
      )}
    </span>
  );
}

export default function AdminDocs({ staff, onBack }) {
  const api = useAdminApi(API, staff);
  const [side, setSide] = useState("cars");
  const [city, setCity] = useState("all");
  const [only, setOnly] = useState("attention");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const d = api.data;

  const cars = (d?.cars || []).filter((c) => (city === "all" || c.city === city) && (only === "all" || needsWork(c)) && matches(q, c.name, c.plate, c.host?.name));
  const hosts = (d?.hosts || []).filter((h) => matches(q, h.name, h.phone));
  const allCars = d?.cars || [];

  return (
    <section aria-labelledby="dash-title">
      <Head title="Documents" lead="Car papers and host ID checks." onBack={onBack} backLabel="Admin" />
      <AdminLoad api={api} what="documents" />
      {d && (
        <>
          <Tiles
            cols={4}
            items={[
              { value: count(allCars.filter(needsWork).length), label: "Cars needing papers", note: "Missing, expiring or expired", hot: true },
              { value: count(allCars.filter((c) => MAIN.some((k) => c.docs[k]?.state === "expired")).length), label: "With an expired paper" },
              { value: count(allCars.filter((c) => MAIN.some((k) => c.docs[k]?.state === "expiring")).length), label: "Expiring in 30 days" },
              { value: count((d.hosts || []).filter((h) => h.kyc).length), label: "Hosts checked on DigiLocker", note: `of ${count(d.hosts.length)}` },
            ]}
          />
          <Segment
            label="Cars or hosts"
            value={side}
            onChange={setSide}
            options={[
              { key: "cars", label: "Car papers", count: allCars.length },
              { key: "hosts", label: "Host IDs", count: d.hosts.length },
            ]}
          />
          {!d.carDocsReady && side === "cars" && (
            <div className={styles.notice} role="status">
              <span>Car papers can be added once the host panel database update (20261128_host_panel.sql) is applied.</span>
            </div>
          )}

          {side === "cars" ? (
            <>
              <Bar>
                <Segment label="City" value={city} onChange={setCity} options={CITY_OPTIONS()} />
                <Segment
                  label="Which cars"
                  value={only}
                  onChange={setOnly}
                  options={[
                    { key: "attention", label: "Needs attention" },
                    { key: "all", label: "All cars" },
                  ]}
                />
                <SearchBox value={q} onChange={setQ} placeholder="Search car, plate or host" />
              </Bar>
              {cars.length === 0 ? (
                <Empty Icon={FileText} title={only === "attention" ? "Every paper is in order" : "No cars found"} text={only === "attention" ? "No car has a missing, expiring or expired paper." : "Try another city or search."} />
              ) : (
                <DataTable
                  caption="Car papers"
                  rows={cars}
                  rowKey={(c) => c.id}
                  limit={50}
                  columns={[
                    { key: "car", label: "Car", cell: (c) => <CarCell car={c} /> },
                    { key: "host", label: "Host", cell: (c) => <Two main={c.host?.name || "No host"} note={c.city} /> },
                    ...MAIN.map((k) => ({ key: k, label: KIND_LABEL[k], cell: (c) => <DocCell doc={c.docs[k]} title={`${KIND_LABEL[k]} | ${c.name}${c.plate ? `, ${c.plate}` : ""}`} /> })),
                    {
                      key: "act",
                      label: "Edit",
                      act: true,
                      cell: (c) => (
                        <button type="button" className={`${styles.btnSm} ${styles.btnLine}`} disabled={!d.carDocsReady} onClick={() => setEditing(c)}>
                          Update papers
                        </button>
                      ),
                    },
                  ]}
                />
              )}
            </>
          ) : (
            <>
              <Bar>
                <SearchBox value={q} onChange={setQ} placeholder="Search name or phone" />
              </Bar>
              {hosts.length === 0 ? (
                <Empty Icon={IdCard} title="No hosts found" text="Try another search." />
              ) : (
                <DataTable
                  caption="Host IDs"
                  rows={hosts}
                  rowKey={(h) => h.id}
                  limit={50}
                  columns={[
                    { key: "host", label: "Host", cell: (h) => <Person name={h.name} phone={h.phone} /> },
                    { key: "name", label: "Name on ID", cell: (h) => (h.kyc?.idName ? h.kyc.idName : <span className={ad.muted}>Not checked</span>) },
                    { key: "aadhaar", label: "Aadhaar", cell: (h) => h.kyc?.aadhaar || <span className={ad.muted}>None</span> },
                    { key: "pan", label: "PAN", cell: (h) => h.kyc?.pan || <span className={ad.muted}>None</span> },
                    { key: "licence", label: "Driving licence", cell: (h) => h.kyc?.licence || <span className={ad.muted}>None</span> },
                    { key: "when", label: "Checked", cell: (h) => (h.kyc ? <span className={`${styles.chip} ${styles.chipPaid}`}>{h.kyc.verifiedAt ? day(h.kyc.verifiedAt) : "Checked"}</span> : <span className={`${styles.chip} ${styles.chipMuted}`}>Not checked</span>) },
                  ]}
                />
              )}
            </>
          )}
        </>
      )}

      <PhotoViewer />
      <DocSheet
        car={editing}
        sample={api.sample}
        onClose={() => setEditing(null)}
        onDone={(carId, doc) => {
          setEditing(null);
          api.replace({ ...d, cars: d.cars.map((c) => (c.id === carId ? { ...c, docs: { ...c.docs, [doc.kind]: { number: doc.number, validUntil: doc.validUntil, verified: doc.verified, state: doc.state } } } : c)) });
        }}
      />
    </section>
  );
}

function DocSheet({ car, sample, onClose, onDone }) {
  const [kind, setKind] = useState("insurance");
  const [number, setNumber] = useState("");
  const [until, setUntil] = useState("");
  const [verified, setVerified] = useState(true);
  const [photo, setPhoto] = useState(null); // { status: "done" | "uploading" | "error", url, path (new ones only) }
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(null);

  const pick = (k, c = car) => {
    setKind(k);
    const doc = c?.docs?.[k];
    setNumber(doc?.number || "");
    setUntil(doc?.validUntil || "");
    setVerified(doc ? doc.verified : true);
    setPhoto(doc?.photo ? { status: "done", url: doc.photo, path: null } : null);
    setError("");
  };

  // The photo is made smaller (WebP) and uploaded as soon as it's taken or chosen
  const addPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !car) return;
    setError("");
    const previous = photo;
    try {
      const small = await shrink(file);
      const preview = URL.createObjectURL(small);
      setPhoto({ status: "uploading", url: preview, path: null });
      if (sample) return setPhoto({ status: "done", url: preview, path: `docs/${car.id}/${kind}-sample.webp` });
      const body = new FormData();
      body.set("carId", String(car.id));
      body.set("kind", kind);
      body.set("photo", small);
      const res = await fetch("/api/dashboard/admin/docs/photo", { method: "POST", headers: authHeaders(), body });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error || "The photo didn't upload. Please try again.");
      setPhoto({ status: "done", url: preview, path: json.path });
    } catch (err) {
      setPhoto(previous);
      setError(err.message);
    }
  };
  if ((car?.id ?? null) !== key) {
    setKey(car?.id ?? null);
    const first = car ? MAIN.find((k) => !car.docs[k] || car.docs[k].state === "expired" || car.docs[k].state === "expiring") || "insurance" : "insurance";
    pick(first, car);
    setBusy(false);
  }
  if (!car) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (photo?.status === "uploading") return setError("Wait for the photo to finish uploading.");
    if (photo?.status !== "done") return setError("Add a photo of the paper.");
    if (!number.trim() && !until) {
      setError("Enter the number or the valid-until date.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      let doc;
      if (sample) {
        const today = new Date().toISOString().slice(0, 10);
        const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
        doc = { kind, number: number.trim().toUpperCase() || null, validUntil: until || null, verified, state: !until ? null : until < today ? "expired" : until <= soon ? "expiring" : "valid", photo: photo.url };
      } else {
        ({ doc } = await adminSend(API, "PUT", { carId: car.id, kind, number: number.trim(), validUntil: until || null, verified, photo: photo.path || undefined }));
      }
      onDone(car.id, doc);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Update papers"
      lead={`${car.name}${car.plate ? `, ${car.plate}` : ""}`}
      onSubmit={submit}
      className={hs.tsSheet}
      footer={
        <>
          <button type="button" className={`${styles.btn} ${styles.btnLine}`} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={`${styles.btn} ${styles.btnDark}`} disabled={busy} aria-busy={busy || undefined}>
            {busy && <span className={styles.btnSpinner} aria-hidden="true" />}
            Save {KIND_LABEL[kind]}
          </button>
        </>
      }
    >
      <fieldset className={styles.field}>
        <legend className={styles.fieldLabel}>Paper</legend>
        <div className={hs.choiceRow}>
          {Object.keys(KIND_LABEL).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} className={`${hs.choice} ${kind === k ? hs.choiceOn : ""}`} onClick={() => pick(k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className={ad.docPhotoRow}>
        <button
          type="button"
          className={`${hs.acDoc} ${ad.docPhoto} ${photo?.status === "done" ? hs.acDocDone : ""}`}
          onClick={() => fileRef.current?.click()}
          aria-label={`${KIND_LABEL[kind]} photo: ${photo?.status === "done" ? "added, tap to change" : photo?.status === "uploading" ? "uploading" : "take or add a photo"}`}
        >
          {photo?.url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt="" />
          )}
          {photo?.status === "uploading" ? <LoaderCircle size={20} className={hs.spin} aria-hidden="true" /> : photo?.status === "done" ? null : <Camera size={20} strokeWidth={1.9} aria-hidden="true" />}
          <span className={hs.acDocLabel}>
            {photo?.status === "done" && <CircleCheck size={13} strokeWidth={2.4} aria-hidden="true" />}
            {KIND_LABEL[kind]} photo
          </span>
          {photo?.status !== "done" && <span className={hs.acDocSub}>{photo?.status === "uploading" ? "Uploading" : "Take or add a photo"}</span>}
        </button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={addPhoto} />
      </div>
      <div className={styles.fieldRow}>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Number</span>
          <input className={styles.input} value={number} maxLength={40} onChange={(e) => setNumber(e.target.value)} placeholder={kind === "rc" ? "TN09AB1234" : "Policy or certificate number"} autoComplete="off" />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Valid until</span>
          <input className={styles.input} type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
        </label>
      </div>
      <label className={ad.check}>
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
        <span>The team has checked this paper</span>
      </label>
      {error && (
        <p className={ad.formError} role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}
