"use client";
// The trip card's delivery location: the address, with a "Change location" button at the row's end.
// Clicking the row opens the location picker, in two screens (the user's reference app design, in
// MM's colours and type). Laptops and tablets: a pop-up. Phones: a full-screen page.
//  1. "Set up your location": a lavender isometric city with a floating pin (LocationArt), one line,
//     "Allow device location" (finds where you are: GPS, then Google's address for it, and applies
//     it) and "Enter location manually"
//  2. "Search your location": back arrow, a search field, "Use my current location", then the
//     search results (Google Places, India only); picking one applies it
// The results reload for the new place. Escape closes; arrows and Enter work in the results.
// Only the picked place is looked up in detail.

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, LoaderCircle, MapPin, Navigation, Search, X } from "lucide-react";
import { toast } from "react-hot-toast";
import useNoFocusZoomOnIOS from "@/lib/useNoFocusZoomOnIOS";
import ui from "../components/landing/ui.module.css";
import LocationArt from "../components/LocationArt";
import styles from "./search.module.css";

const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;

let geocoder = null;
let isGoogleMapsLoaded = false;

const initializeGoogleMapsServices = () => {
  if (typeof window !== "undefined" && window.google && window.google.maps) {
    geocoder = new window.google.maps.Geocoder();
    isGoogleMapsLoaded = true;
    return true;
  }
  return false;
};

const loadGoogleMapsAPI = () => {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    if (window.google && window.google.maps && window.google.maps.Geocoder) {
      if (initializeGoogleMapsServices()) {
        resolve(true);
        return;
      }
    }

    if (window.googleMapsLoading) {
      const checkLoaded = setInterval(() => {
        if (window.google && window.google.maps && window.google.maps.Geocoder) {
          clearInterval(checkLoaded);
          resolve(initializeGoogleMapsServices());
        }
      }, 100);
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      resolve(false);
      return;
    }

    window.googleMapsLoading = true;
    window.initGoogleMaps = () => {
      window.googleMapsLoading = false;
      resolve(initializeGoogleMapsServices());
    };

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&callback=initGoogleMaps&loading=async`;
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      window.googleMapsLoading = false;
      resolve(false);
    };
    document.head.appendChild(script);
  });
};

const CITIES = ["Chennai", "Coimbatore", "Bengaluru", "Kochi", "Hyderabad", "Mumbai"];

// The city a Google result is in, if it's one we know
const extractCity = (result) => {
  const components = result?.address_components;
  if (!components) return null;
  for (const type of ["locality", "sublocality", "administrative_area_level_2"]) {
    const component = components.find((c) => c.types.includes(type));
    const match = component && CITIES.find((city) => city.toLowerCase() === component.long_name.toLowerCase());
    if (match) return match;
  }
  return null;
};

export default function DeliveryLocation({ address, onSelect }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState("ask"); // "ask" | "search"
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [active, setActive] = useState(-1);
  const [picking, setPicking] = useState(null); // place_id being looked up
  const [locating, setLocating] = useState(false);

  const rowRef = useRef(null);
  const sheetRef = useRef(null);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const requestRef = useRef(0); // newer searches make older answers stale
  const openRef = useRef(false); // answers that arrive after closing are ignored
  const uid = useId();
  const titleId = `${uid}-title`;
  const listId = `${uid}-places`;
  const optId = (i) => `${uid}-place-${i}`;

  useNoFocusZoomOnIOS(); // the field uses 14px text on phones
  useEffect(() => setMounted(true), []);

  const close = () => setOpen(false);

  // Open: the question first; lock the page, Escape closes, focus returns to the row afterwards
  useEffect(() => {
    if (!open) return undefined;
    openRef.current = true;
    setStep("ask");
    setQuery("");
    setPlaces([]);
    setSearched(false);
    setActive(-1);
    setPicking(null);
    setLocating(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    requestAnimationFrame(() => sheetRef.current?.focus({ preventScroll: true }));
    if (GOOGLE_MAPS_API_KEY && !isGoogleMapsLoaded) loadGoogleMapsAPI();
    const row = rowRef.current;
    return () => {
      openRef.current = false;
      requestRef.current++;
      clearTimeout(debounceRef.current);
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      row?.focus({ preventScroll: true });
    };
  }, [open]);

  // Search screen: straight into the field
  useEffect(() => {
    if (open && step === "search") requestAnimationFrame(() => inputRef.current?.focus());
  }, [open, step]);

  // keep the place picked with the arrow keys in view
  useEffect(() => {
    if (active >= 0) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const apply = (location) => {
    onSelect(location);
    close();
  };

  const search = async (q) => {
    const id = ++requestRef.current;
    if (q.trim().length < 3) {
      setPlaces([]);
      setSearching(false);
      setSearched(false);
      setActive(-1);
      return;
    }
    setSearching(true);
    if (!isGoogleMapsLoaded) await loadGoogleMapsAPI();
    if (id !== requestRef.current) return;
    if (!window.google?.maps?.places) {
      setSearching(false);
      toast.error("Place search isn't available right now. Please try again.");
      return;
    }
    new window.google.maps.places.AutocompleteService().getPlacePredictions(
      { input: q, componentRestrictions: { country: "in" }, types: ["geocode"] },
      (predictions, status) => {
        if (id !== requestRef.current) return;
        const list =
          status === "OK" && predictions
            ? predictions.slice(0, 6).map((p) => ({
                place_id: p.place_id,
                title: p.structured_formatting?.main_text || p.description,
                subtitle: p.structured_formatting?.secondary_text || "",
              }))
            : [];
        setPlaces(list);
        setSearching(false);
        setSearched(true);
        setActive(list.length ? 0 : -1);
      }
    );
  };

  const onChange = (e) => {
    const q = e.target.value;
    setQuery(q);
    clearTimeout(debounceRef.current);
    if (q.trim().length < 3) {
      search(q); // clears the list at once
      return;
    }
    debounceRef.current = setTimeout(() => search(q), 350);
  };

  // A picked place: look up its exact spot, then apply it
  const pick = (place) => {
    if (picking || !window.google?.maps?.places) return;
    setPicking(place.place_id);
    new window.google.maps.places.PlacesService(document.createElement("div")).getDetails(
      { placeId: place.place_id, fields: ["address_components", "formatted_address", "geometry"] },
      (result, status) => {
        if (!openRef.current) return;
        setPicking(null);
        if (status !== "OK" || !result?.geometry) {
          toast.error("Couldn't open that place. Please pick another one.");
          return;
        }
        apply({
          address: result.formatted_address || [place.title, place.subtitle].filter(Boolean).join(", "),
          lat: result.geometry.location.lat(),
          lon: result.geometry.location.lng(),
          city: extractCity(result),
        });
      }
    );
  };

  const findLiveLocation = async () => {
    if (locating) return;
    if (!navigator.geolocation) {
      toast.error("Your browser can't share your location.");
      return;
    }
    setLocating(true);
    if (!isGoogleMapsLoaded) await loadGoogleMapsAPI();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!openRef.current) return;
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const done = (found, city) => {
          setLocating(false);
          apply({ address: found, lat, lon, city });
        };
        if (!geocoder) {
          done("Current Location", null);
          return;
        }
        geocoder.geocode({ location: { lat, lng: lon } }, (results, status) => {
          if (!openRef.current) return;
          if (status === "OK" && results[0]) done(results[0].formatted_address || "Current Location", extractCity(results[0]));
          else done("Current Location", null);
        });
      },
      (err) => {
        setLocating(false);
        toast.error(err.code === 1 ? "Location access is blocked. Allow it in your browser, or enter the address manually." : "Couldn't find your location. Please enter the address manually.");
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const onKeyDown = (e) => {
    if (!places.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % places.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? places.length - 1 : a - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(places[active]);
    }
  };

  const searchStep = step === "search";
  const noMatch = searched && !searching && !places.length;

  return (
    <>
      {/* The row: the address, and "Change location" at its end */}
      <button
        ref={rowRef}
        type="button"
        className={`${styles.summaryPart} ${styles.summaryWhere}`}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Delivery location: ${address || "not set"}. Change location`}
      >
        <span className={styles.summaryIcon} aria-hidden="true">
          <MapPin size={18} strokeWidth={2} />
        </span>
        <span className={styles.summaryText}>
          <span className={styles.summaryLabel}>Delivery location</span>
          <span className={styles.summaryValue}>{address || "Choose a location"}</span>
        </span>
        <span className={styles.changeBtn} aria-hidden="true">
          <span className={styles.changeLong}>Change location</span>
          <span className={styles.changeShort}>Change</span>
        </span>
      </button>

      {mounted &&
        open &&
        createPortal(
          // data-mm: redesigned UI, so the older pages' phone type layer leaves its sizes alone
          <div className={styles.locOverlay} data-mm onClick={close}>
            <div
              ref={sheetRef}
              className={`${styles.locSheet} ${searchStep ? styles.locSheetSearch : styles.locSheetAsk}`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
            >
              {!searchStep ? (
                // 1. Ask. Laptops: the city picture across the top, then the words and the two
                // actions. Phones: a full page, words at the top, the picture in the middle, the
                // actions at the bottom ("Enter location manually" above the main button)
                <div className={styles.locAsk}>
                  <button type="button" className={`${styles.locIconBtn} ${styles.locAskClose}`} onClick={close} aria-label="Close">
                    <X size={18} strokeWidth={2.2} />
                  </button>
                  <div className={styles.locAskBody}>
                    <h2 id={titleId} className={styles.locAskTitle}>
                      Set up your location
                    </h2>
                    <p className={styles.locAskText}>Choose the location where you&apos;re looking for cars.</p>
                  </div>
                  <div className={styles.locStage}>
                    <LocationArt className={styles.art} />
                  </div>
                  <div className={styles.locAskActions}>
                    <button type="button" className={`${ui.btn} ${ui.btnDark} ${styles.locAllow}`} onClick={findLiveLocation} disabled={locating}>
                      {locating && <LoaderCircle className={styles.spin} size={18} strokeWidth={2.2} aria-hidden="true" />}
                      {locating ? "Finding your location…" : "Allow device location"}
                    </button>
                    <button type="button" className={styles.locManual} onClick={() => setStep("search")} disabled={locating}>
                      Enter location manually
                    </button>
                  </div>
                </div>
              ) : (
                // 2. Search: the field, "use my current location", then the results. Laptops: the
                // same card as the first screen (the city picture on top, back and close floating on
                // it, the title centred), only as tall as what's in it. Phones: a full page with a
                // top bar (the picture is hidden there).
                <div className={styles.locSearch}>
                  <div className={`${styles.locStage} ${styles.locStageSearch}`}>
                    <LocationArt className={styles.art} />
                  </div>
                  <header className={`${styles.locHead} ${styles.locHeadSearch}`}>
                    <button type="button" className={`${styles.locIconBtn} ${styles.locFloatBtn} ${styles.locBackBtn}`} onClick={() => setStep("ask")} aria-label="Back">
                      <ArrowLeft size={18} strokeWidth={2.2} />
                    </button>
                    <h2 id={titleId} className={`${styles.locTitle} ${styles.locSearchTitle}`}>
                      Search your location
                    </h2>
                    <button type="button" className={`${styles.locIconBtn} ${styles.locFloatBtn} ${styles.locCloseBtn}`} onClick={close} aria-label="Close">
                      <X size={18} strokeWidth={2.2} />
                    </button>
                  </header>

                  <div className={styles.locSearchBody}>
                    <div className={styles.locField}>
                      <Search className={styles.locFieldIcon} size={18} strokeWidth={2.2} aria-hidden="true" />
                      <input
                        ref={inputRef}
                        type="text"
                        className={styles.locInput}
                        placeholder="Search an area, street or landmark"
                        value={query}
                        onChange={onChange}
                        onKeyDown={onKeyDown}
                        autoComplete="off"
                        spellCheck={false}
                        role="combobox"
                        aria-label="Search your location"
                        aria-autocomplete="list"
                        aria-expanded={places.length > 0}
                        aria-controls={listId}
                        aria-activedescendant={active >= 0 ? optId(active) : undefined}
                      />
                      {searching ? (
                        <span className={styles.locTrail} role="status" aria-label="Searching places">
                          <LoaderCircle className={styles.spin} size={17} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                      ) : (
                        query && (
                          <button
                            type="button"
                            className={styles.locClear}
                            onClick={() => {
                              setQuery("");
                              search("");
                              inputRef.current?.focus();
                            }}
                            aria-label="Clear"
                          >
                            <X size={15} strokeWidth={2.4} />
                          </button>
                        )
                      )}
                    </div>

                    <button type="button" className={styles.locCurrent} onClick={findLiveLocation} disabled={locating}>
                      {locating ? (
                        <LoaderCircle className={styles.spin} size={17} strokeWidth={2.2} aria-hidden="true" />
                      ) : (
                        <Navigation className={styles.locCurrentIcon} size={17} strokeWidth={2.2} aria-hidden="true" />
                      )}
                      {locating ? "Finding your location…" : "Use my current location"}
                    </button>

                    {places.length > 0 && (
                      <>
                        <p className={styles.locLabel}>Search results</p>
                        <ul id={listId} className={styles.locPlaces} role="listbox" aria-label="Search results">
                          {places.map((p, i) => (
                            <li
                              key={p.place_id}
                              id={optId(i)}
                              role="option"
                              aria-selected={i === active}
                              className={`${styles.locPlace} ${i === active ? styles.locPlaceOn : ""}`}
                              onMouseEnter={() => setActive(i)}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => pick(p)}
                            >
                              <span className={styles.locPlaceText}>
                                <span className={styles.locPlaceTitle}>{p.title}</span>
                                {p.subtitle && <span className={styles.locPlaceMeta}>{p.subtitle}</span>}
                              </span>
                              {picking === p.place_id && <LoaderCircle className={`${styles.spin} ${styles.locPlaceSpin}`} size={16} strokeWidth={2.2} aria-hidden="true" />}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {noMatch && (
                      <p className={styles.locNote} role="status">
                        No places found. Try a nearby area or landmark.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
