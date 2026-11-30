"use client";
// Search results, in the landing page's design.
// - A trip card at the top: the delivery location (opens the location picker), then pick-up and
//   return like a ticket with the trip length between them (opens the calendar).
// - A sticky toolbar: car-type chips (apply at once), "Filters" (a sheet with car type, price,
//   gearbox, fuel, seats and brand, applied with "Show cars") and a sort menu. On phones the chips
//   go: the row is just the sort ("Recommended", opens its own sheet) and Filters, side by side.
// - The results: a heading with the count, chips for the active filters, and car cards in the
//   homepage fleet style (swipeable photos on a soft stage, specs, all-in price, and "Unlimited km"
//   or the car's km limit under it).
// The data side is unchanged: /api/cars with the server filters, price filtered on the client on
// the all-in trip price, distance from the searched address, the same URL format and checks.
import { isBookableCity } from "@/lib/cities";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "react-hot-toast";
import {
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Gauge,
  InfinityIcon,
  Navigation,
  RotateCcw,
  SearchX,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
  X,
  Zap,
} from "lucide-react";
import { formatDuration, formatINR, tripHours, tripPrice } from "../../lib/tripPrice";
import ui from "../components/landing/ui.module.css";
import styles from "./search.module.css";
import CalendarModal from "../components/CalendarModal";
import DeliveryLocation from "./DeliveryLocation";

// debounce helper
function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debounced;
}

// Supabase storage base URL for car images
const STORAGE_BASE_URL = "/api/sb/storage/v1/object/public/car-images/";

// Helper to get ALL image URLs (primary first)
function getCarImages(car) {
  const images = car.vehicle_images || [];
  const sortedImages = [...images].sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
  if (sortedImages.length === 0) return ["/cars/default.jpg"];
  return sortedImages.map((img) => (img.image_url?.startsWith("http") ? img.image_url : `${STORAGE_BASE_URL}${img.image_url}`));
}

const CAR_TYPES = ["SUV", "Compact SUV", "Luxury SUV", "Hatchback", "MUV", "Sedan"];
const TRANSMISSIONS = ["Manual", "Automatic"];
const FUELS = ["Petrol", "Diesel", "Electric", "Hybrid"];
const SEATS = ["5 seater", "7 seater", "8 seater"];

const SORTS = [
  { id: "recommended", label: "Recommended", short: "Recommended" },
  { id: "price-asc", label: "Price: low to high", short: "Lowest price" },
  { id: "price-desc", label: "Price: high to low", short: "Highest price" },
  { id: "nearest", label: "Nearest first", short: "Nearest" },
  { id: "newest", label: "Newest models", short: "Newest" },
];

const EMPTY_FILTERS = { type: "", fuel: "", transmission: "", seats: "", year: "", brand: "", gps: false, ac: false };

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "");

// "1 day" stays as it is; "12 days 11 hrs" becomes "12d 11h" (very narrow phones)
const durationShort = (hours) => {
  if (!hours) return "Dates";
  const full = formatDuration(hours);
  if (full.length <= 7) return full;
  const days = Math.floor(hours / 24);
  return [days && `${days}d`, hours % 24 && `${hours % 24}h`].filter(Boolean).join(" ");
};

function CarCard({ car, pickup, returndate, city, index }) {
  // The photo shown and the way it came in (-1 from the left, 1 from the right) for the slide-in
  const [photo, setPhoto] = useState({ i: 0, dir: 0 });
  const imgIdx = photo.i;
  const images = getCarImages(car);
  const href = `/car/${car.id}?pickup=${pickup}&return=${returndate}&city=${encodeURIComponent(city || "")}`;
  const stageRef = useRef(null);
  const swipe = useRef(null);

  const go = (dir) => setPhoto(({ i }) => ({ i: (i + dir + images.length) % images.length, dir }));
  const step = (dir) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    go(dir);
  };

  // Touch screens: swipe across the photo to see the next one (a tap still opens the car)
  const onTouchStart = (e) => {
    const t = e.touches[0];
    const r = stageRef.current?.getBoundingClientRect();
    swipe.current = images.length > 1 && r && t.clientY >= r.top && t.clientY <= r.bottom ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.4) go(dx < 0 ? 1 : -1);
  };

  // All-in trip price (same calculation as checkout, incl. weekend rate), and the km the trip
  // includes: unlimited, or the car's limit (the car page shows the price per extra km)
  const trip = tripPrice(car.base_daily_rate, pickup, returndate);
  const total = trip?.total;
  const kmLimit = Number(car.range_km_limit?.range_km_limit) || 0;
  const specs = [
    car.seating_capacity && { Icon: Users, label: `${car.seating_capacity} seats` },
    car.transmission_type && { Icon: Settings2, label: cap(car.transmission_type) },
    car.fuel_type && { Icon: /electric/i.test(car.fuel_type) ? Zap : Fuel, label: cap(car.fuel_type) },
  ].filter(Boolean);

  return (
    <li className={styles.card} style={{ "--i": Math.min(index, 8) }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className={styles.stage} ref={stageRef} style={{ "--dir": photo.dir }}>
        {car.vehicle_type && <span className={styles.type}>{car.vehicle_type}</span>}
        <span className={styles.rating}>
          <Star size={12} strokeWidth={0} fill="currentColor" aria-hidden="true" />
          {car.rating ? car.rating : "New"}
        </span>
        <Image key={imgIdx} src={images[imgIdx]} alt={`${car.make} ${car.model}`} fill sizes="(max-width: 760px) 92vw, (max-width: 1240px) 45vw, 25vw" className={styles.image} />
        {images.length > 1 && (
          <>
            <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} onClick={step(-1)} aria-label="Previous photo">
              <ChevronLeft size={16} strokeWidth={2.4} />
            </button>
            <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} onClick={step(1)} aria-label="Next photo">
              <ChevronRight size={16} strokeWidth={2.4} />
            </button>
            <span className={styles.dots} aria-hidden="true">
              {images.map((_, i) => (
                <i key={i} className={i === imgIdx ? styles.dotOn : undefined} />
              ))}
            </span>
          </>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.nameRow}>
          {/* The name is the card's link; its ::after covers the whole card */}
          <h2 className={styles.name}>
            <Link href={href} className={styles.cardLink}>
              {car.make} {car.model}
            </Link>
          </h2>
          {car.model_year && <span className={styles.year}>{car.model_year}</span>}
        </div>
        <ul className={styles.specs}>
          {specs.map(({ Icon, label }) => (
            <li key={label}>
              <Icon size={15} strokeWidth={2} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
        <p className={styles.where}>
          <Navigation size={13} strokeWidth={2.2} aria-hidden="true" />
          {car.distance_km ? `${car.distance_km} km away` : `In ${city}`}
        </p>
        <div className={styles.foot}>
          <div>
            {/* a car without a daily price says so, like its car page ("Price on request") */}
            {total ? (
              <p className={styles.price}>
                {formatINR(total)}
                <span>{trip.isTrip ? " total" : "/day"}</span>
              </p>
            ) : (
              <p className={styles.priceAsk}>Price on request</p>
            )}
            <p className={`${styles.km} ${kmLimit ? styles.kmLimited : ""}`}>
              {kmLimit ? <Gauge size={14} strokeWidth={2.2} aria-hidden="true" /> : <InfinityIcon size={15} strokeWidth={2.2} aria-hidden="true" />}
              {kmLimit ? `Limited to ${kmLimit} km` : "Unlimited km"}
            </p>
          </div>
          <span className={styles.cta} aria-hidden="true">
            Book
          </span>
        </div>
      </div>
    </li>
  );
}

// Helper to calculate distance
function calcDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(1);
}

function Chips({ options, value, onChange, label }) {
  return (
    <div className={styles.optionChips} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" className={`${styles.optionChip} ${value === o ? styles.optionChipOn : ""}`} aria-pressed={value === o} onClick={() => onChange(value === o ? "" : o)}>
          {value === o && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
          {o}
        </button>
      ))}
    </div>
  );
}

// A panel: from the right on computers, a bottom sheet on phones that can be pulled down by its
// top bar to close it
function Sheet({ open, onClose, id, title, footer, children }) {
  const [drag, setDrag] = useState(0);
  const startY = useRef(null);
  const onTouchStart = (e) => {
    startY.current = window.matchMedia("(max-width: 760px)").matches ? e.touches[0].clientY : null;
  };
  const onTouchMove = (e) => {
    if (startY.current != null) setDrag(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const onTouchEnd = () => {
    if (startY.current == null) return;
    startY.current = null;
    if (drag > 80) onClose();
    setDrag(0);
  };

  return (
    <div className={`${styles.drawerRoot} ${open ? styles.drawerOpen : ""}`} aria-hidden={!open}>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.drawer} role="dialog" aria-modal="true" aria-labelledby={id} style={drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}>
        <header className={styles.drawerHead} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
          <span className={styles.handle} aria-hidden="true" />
          <h2 id={id} className={styles.drawerTitle}>
            {title}
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={`Close ${title.toLowerCase()}`} tabIndex={open ? 0 : -1}>
            <X size={18} strokeWidth={2.2} />
          </button>
        </header>
        {children}
        {footer}
      </aside>
    </div>
  );
}

// Sort (computers and tablets): the pill opens a small white menu in the landing page's style instead
// of the browser's own list. Arrow keys move, Enter picks, Escape or a click outside closes.
// Phones use the sort sheet instead.
function SortMenu({ options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const current = options.find((o) => o.id === value) || options[0];

  // Opening: the chosen order is highlighted and the menu takes the keyboard; a click outside closes
  useEffect(() => {
    if (!open) return undefined;
    setActive(Math.max(0, options.findIndex((o) => o.id === value)));
    listRef.current?.focus({ preventScroll: true });
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const choose = (id) => {
    onChange(id);
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  const onListKey = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : options.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(options[active].id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div className={styles.sortWrap} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`${styles.sort} ${open ? styles.sortOpen : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? "sort-menu" : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />
        <span className={styles.sortLabel}>
          <span className={styles.srOnly}>Sort: </span>
          {current.short}
        </span>
        <ChevronDown className={styles.sortChevron} size={15} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {open && (
        <ul
          id="sort-menu"
          ref={listRef}
          className={styles.menu}
          role="listbox"
          tabIndex={-1}
          aria-label="Sort cars"
          aria-activedescendant={`sort-opt-${options[active]?.id}`}
          onKeyDown={onListKey}
        >
          {options.map((o, i) => {
            const on = o.id === value;
            return (
              <li
                key={o.id}
                id={`sort-opt-${o.id}`}
                role="option"
                aria-selected={on}
                className={`${styles.menuItem} ${i === active ? styles.menuItemActive : ""} ${on ? styles.menuItemOn : ""}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o.id)}
              >
                {o.label}
                {on && <Check size={16} strokeWidth={2.6} aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const city = searchParams.get("city");
  const pickup = searchParams.get("pickupTime");
  const returndate = searchParams.get("returnTime");

  // Coordinates and address from the search (SearchBar)
  const userLat = searchParams.get("lat");
  const userLon = searchParams.get("lon");
  const currentAddress = searchParams.get("address") || "";

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [pickupDate, setPickupDate] = useState(null);
  const [returnDate, setReturnDate] = useState(null);

  // Validate URL parameters on mount
  useEffect(() => {
    if (pickup && returndate) {
      const parseDateTime = (str) => {
        const [dateStr, timeStr] = str.split(" ");
        const [day, month, year] = dateStr.split("/");
        const [hour] = timeStr.split(":");
        return new Date(year, month - 1, day, hour, 0);
      };
      const startDate = parseDateTime(pickup);
      const endDate = parseDateTime(returndate);
      const now = new Date();
      const pastBuffer = 5 * 60 * 1000; // small buffer for clock differences

      if (startDate < new Date(now.getTime() - pastBuffer)) {
        toast.error("Pickup time cannot be in the past.");
        setTimeout(() => router.push("/"), 2000);
        return;
      }
      if (endDate - startDate < 6 * 60 * 60 * 1000) {
        toast.error("Minimum booking duration is 6 hours.");
        setTimeout(() => router.push("/"), 2000);
      }
    }
  }, [pickup, returndate, router]);

  // Calendar state from the URL ("DD/MM/YYYY HH:MM")
  useEffect(() => {
    const toDate = (str, fallbackHour) => {
      const parts = (str || "").split(" ");
      if (parts.length < 2) return null;
      const d = parts[0].split("/");
      const t = parts[1].split(":");
      if (d.length !== 3) return null;
      return new Date(parseInt(d[2]), parseInt(d[1]) - 1, parseInt(d[0]), parseInt(t[0]) || fallbackHour, 0);
    };
    if (pickup) setPickupDate(toDate(pickup, 9));
    if (returndate) setReturnDate(toDate(returndate, 17));
  }, [pickup, returndate]);

  /* ------------------- FILTERS ------------------- */
  // `filters` is the one source of truth; the drawer edits `pendingFilters` and applies them with "Show cars"
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, price: { min: 0, max: 2000 } });
  const [pendingFilters, setPendingFilters] = useState(filters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false); // phones: the sort sheet
  const [sort, setSort] = useState("recommended");
  const sheetOpen = drawerOpen || sortOpen;

  // The car-type row gets a soft shadow once it sticks under the header
  const toolbarRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = toolbarRef.current;
      if (el) setStuck(el.getBoundingClientRect().top <= (parseFloat(getComputedStyle(el).top) || 0) + 1);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [brands, setBrands] = useState([]);
  // Price filter works on the all-in trip price shown on the cards; the range is set from the results
  const [priceRange, setPriceRange] = useState({ min: 0, max: 2000 });
  const priceTouched = useRef(false);
  const tripTotalOf = (car) => tripPrice(car.base_daily_rate, pickup, returndate)?.total;

  // The drawer starts from the applied filters each time it opens
  useEffect(() => {
    if (drawerOpen) setPendingFilters(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen]);

  // While a sheet is open: Escape closes it, the page doesn't scroll behind it
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setDrawerOpen(false);
      setSortOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("sheet-open");
      document.body.style.overflow = prev;
    };
  }, [sheetOpen]);

  // Hide the global footer on this page only
  useEffect(() => {
    document.body.classList.add("hide-footer");
    return () => document.body.classList.remove("hide-footer");
  }, []);

  const setPending = (key, value) => setPendingFilters((prev) => ({ ...prev, [key]: value }));
  const setPendingPrice = (min, max) => {
    priceTouched.current = true;
    setPendingFilters((prev) => ({ ...prev, price: { min, max } }));
  };

  const debouncedFilters = useDebounce(filters, 500);
  // Price is filtered here on the client (all-in trip price), so it doesn't trigger a refetch
  const { price: _clientSidePrice, ...serverFilters } = debouncedFilters;
  const serverFiltersKey = JSON.stringify(serverFilters);

  const applyDrawer = () => {
    setFilters(pendingFilters);
    setDrawerOpen(false);
  };

  const resetFilters = () => {
    priceTouched.current = false;
    const resetState = { ...EMPTY_FILTERS, price: priceRange };
    setFilters(resetState);
    setPendingFilters(resetState);
  };

  // User coordinates from the URL
  const userLocation = userLat && userLon ? { lat: parseFloat(userLat), lon: parseFloat(userLon) } : null;
  const isValidLocation = userLocation && !isNaN(userLocation.lat) && !isNaN(userLocation.lon) && userLocation.lat !== 0 && userLocation.lon !== 0;

  useEffect(() => {
    async function fetchCars() {
      if (!city) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ city });
        if (pickup) params.append("pickupTime", pickup);
        if (returndate) params.append("returnTime", returndate);
        Object.entries(serverFilters).forEach(([key, val]) => {
          if (val && val !== false) params.append(key, val.toString());
        });

        const res = await fetch(`/api/cars?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`API returned ${res.status}`);

        const data = await res.json();
        const enriched = data.map((car) => {
          car.distance_km = isValidLocation && car.latitude && car.longitude ? calcDistance(userLocation.lat, userLocation.lon, car.latitude, car.longitude) : null;
          return car;
        });

        setCars(enriched);
        setBrands([...new Set(data.map((car) => car.make).filter(Boolean))].sort());

        // Slider range = 0 … highest all-in trip price in these results (rounded up to ₹500)
        const totals = enriched.map(tripTotalOf).filter(Boolean);
        const maxTotal = totals.length ? Math.ceil(Math.max(...totals) / 500) * 500 : 2000;
        setPriceRange({ min: 0, max: maxTotal });
        if (!priceTouched.current) setFilters((prev) => ({ ...prev, price: { min: 0, max: maxTotal } }));
      } catch (e) {
        console.error("Error fetching cars:", e);
        setCars([]);
      } finally {
        setLoading(false);
      }
    }
    fetchCars();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, userLat, userLon, serverFiltersKey, pickup, returndate]);

  // Cars within the selected all-in price range (the same number the cards show), then sorted
  const visibleCars = useMemo(() => {
    const list = cars.filter((car) => {
      const total = tripTotalOf(car);
      return total == null || (total >= filters.price.min && total <= filters.price.max);
    });
    const byPrice = (a, b) => (tripTotalOf(a) ?? Infinity) - (tripTotalOf(b) ?? Infinity);
    if (sort === "price-asc") list.sort(byPrice);
    if (sort === "price-desc") list.sort((a, b) => byPrice(b, a));
    if (sort === "nearest") list.sort((a, b) => (parseFloat(a.distance_km) || Infinity) - (parseFloat(b.distance_km) || Infinity));
    if (sort === "newest") list.sort((a, b) => (b.model_year || 0) - (a.model_year || 0));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cars, filters.price.min, filters.price.max, sort, pickup, returndate]);

  const priceIsFiltered = filters.price.min > priceRange.min || filters.price.max < priceRange.max;
  const hasDistance = cars.some((c) => c.distance_km);
  const sortOptions = SORTS.filter((s) => s.id !== "nearest" || hasDistance);
  const sortInfo = SORTS.find((s) => s.id === sort) || SORTS[0];
  const drawerCount = ["type", "transmission", "fuel", "seats", "brand"].filter((k) => filters[k]).length + (priceIsFiltered ? 1 : 0);

  const activeChips = [
    ...["type", "transmission", "fuel", "seats", "brand"].filter((k) => filters[k]).map((k) => ({ key: k, label: filters[k] })),
    ...(priceIsFiltered ? [{ key: "price", label: `${formatINR(filters.price.min)} - ${formatINR(filters.price.max)}` }] : []),
  ];
  const clearChip = (key) => {
    if (key === "price") {
      priceTouched.current = false;
      setFilters((prev) => ({ ...prev, price: priceRange }));
    } else setFilters((prev) => ({ ...prev, [key]: "" }));
  };

  const handleLocationSelect = (location) => {
    const newCity = location.city || city;
    if (newCity && !isBookableCity(newCity)) {
      router.push(`/comingsoon?city=${encodeURIComponent(newCity)}`);
      return;
    }
    const params = new URLSearchParams({ city: newCity, pickupTime: pickup, returnTime: returndate, lat: location.lat, lon: location.lon, address: location.address });
    sessionStorage.setItem("lastSearchParams", params.toString());
    router.push(`/search?${params.toString()}`);
  };

  const handleDateSelect = (newPickupDate, newReturnDate, newPickupHour, newReturnHour) => {
    const formatDateTime = (date, hour) => {
      const d = new Date(date);
      return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()} ${hour.toString().padStart(2, "0")}:00`;
    };
    const params = new URLSearchParams({
      city,
      pickupTime: formatDateTime(newPickupDate, newPickupHour),
      returnTime: formatDateTime(newReturnDate, newReturnHour),
      lat: userLat || "",
      lon: userLon || "",
      address: currentAddress,
    });
    sessionStorage.setItem("lastSearchParams", params.toString());
    router.push(`/search?${params.toString()}`);
  };

  const formatWhen = (dateStr) => {
    if (!dateStr) return "Pick a time";
    const [datePart, timePart] = dateStr.split(" ");
    const d = (datePart || "").split("/");
    if (d.length !== 3 || !timePart) return dateStr;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const hour = parseInt(timePart.split(":")[0]);
    const h = hour === 0 ? "12 AM" : hour === 12 ? "12 PM" : hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
    return `${parseInt(d[0])} ${months[parseInt(d[1]) - 1]}, ${h}`;
  };

  const hours = tripHours(pickup, returndate);

  return (
    <main className={`${ui.homeType} ${styles.page}`} data-mm>
      {isCalendarOpen && (
        <CalendarModal
          isOpen={isCalendarOpen}
          onClose={() => setIsCalendarOpen(false)}
          initialPickupDate={pickupDate}
          initialReturnDate={returnDate}
          onApply={(start, end) => handleDateSelect(start, end, start.getHours(), end.getHours())}
        />
      )}

      <div className={ui.container}>
        {/* Search summary: the delivery location with "Change location" (a small pop-up: use live
            location, or enter the address manually); the dates open the calendar */}
        <section className={styles.summary} aria-label="Your search">
          <DeliveryLocation address={currentAddress || city || ""} onSelect={handleLocationSelect} />
          {/* Pick-up and return open the same calendar, so they are one button, like a ticket */}
          <button type="button" className={`${styles.summaryPart} ${styles.summaryWhen}`} onClick={() => setIsCalendarOpen(true)} aria-label={`Change dates: pick-up ${formatWhen(pickup)}, return ${formatWhen(returndate)}`}>
            <span className={styles.summaryText}>
              <span className={styles.summaryLabel}>Pick-up</span>
              <span className={styles.summaryValue}>{formatWhen(pickup)}</span>
            </span>
            <span className={styles.whenGap} aria-hidden="true">
              <span className={styles.duration}>
                <CalendarDays size={13} strokeWidth={2.2} />
                <span className={styles.durLong}>{hours ? formatDuration(hours) : "Dates"}</span>
                {/* very narrow phones: long trips as "12d 11h" */}
                <span className={styles.durShort}>{durationShort(hours)}</span>
              </span>
            </span>
            <span className={`${styles.summaryText} ${styles.whenEnd}`}>
              <span className={styles.summaryLabel}>Return</span>
              <span className={styles.summaryValue}>{formatWhen(returndate)}</span>
            </span>
          </button>
        </section>

        {/* Toolbar: car types, Filters, sort */}
        <div className={`${styles.toolbar} ${stuck ? styles.toolbarStuck : ""}`} ref={toolbarRef}>
          <div className={styles.types} role="group" aria-label="Car type">
            {["All cars", ...CAR_TYPES].map((t) => {
              const on = t === "All cars" ? !filters.type : filters.type === t;
              return (
                <button key={t} type="button" className={`${styles.typeChip} ${on ? styles.typeChipOn : ""}`} aria-pressed={on} onClick={() => setFilters((prev) => ({ ...prev, type: t === "All cars" ? "" : prev.type === t ? "" : t }))}>
                  {t}
                </button>
              );
            })}
          </div>
          <div className={styles.toolbarEnd}>
            {/* Phones: the sort opens its own sheet and sits first, beside Filters */}
            <button type="button" className={styles.sortPhone} onClick={() => setSortOpen(true)} aria-haspopup="dialog">
              <ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />
              <span className={styles.sortLabel}>
                <span className={styles.srOnly}>Sort: </span>
                {sortInfo.short}
              </span>
              <ChevronDown className={styles.sortChevron} size={15} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button type="button" className={styles.filtersBtn} onClick={() => setDrawerOpen(true)} aria-haspopup="dialog">
              <SlidersHorizontal size={17} strokeWidth={2} aria-hidden="true" />
              Filters
              {drawerCount > 0 && <span className={styles.badge}>{drawerCount}</span>}
            </button>
            <SortMenu options={sortOptions} value={sort} onChange={setSort} />
          </div>
        </div>

        {/* Results */}
        <div className={styles.resultsHead}>
          <h1 className={styles.title} aria-live="polite">
            {loading ? "Finding cars…" : `${visibleCars.length} ${visibleCars.length === 1 ? "car" : "cars"} in ${city || "your area"}`}
          </h1>
          <p className={styles.lead}>
            <ShieldCheck size={15} strokeWidth={2.2} aria-hidden="true" />
            All-in prices: insurance, fees and GST included.
          </p>
        </div>

        {activeChips.length > 0 && (
          <div className={styles.active}>
            {activeChips.map((c) => (
              <button key={c.key} type="button" className={styles.activeChip} onClick={() => clearChip(c.key)} aria-label={`Remove filter: ${c.label}`}>
                {c.label}
                <span className={styles.activeX} aria-hidden="true">
                  <X size={12} strokeWidth={2.8} />
                </span>
              </button>
            ))}
            <button type="button" className={styles.clearAll} onClick={resetFilters}>
              <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
              Clear all
            </button>
          </div>
        )}

        {loading ? (
          <ul className={styles.grid} aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} className={styles.skeleton}>
                <span className={styles.skeletonStage} />
                <span className={styles.skeletonLine} />
                <span className={`${styles.skeletonLine} ${styles.skeletonShort}`} />
              </li>
            ))}
          </ul>
        ) : visibleCars.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden="true">
              <SearchX size={26} strokeWidth={2} />
            </span>
            <h2 className={styles.emptyTitle}>No cars match this search</h2>
            <p className={styles.emptyText}>Try clearing a filter or choosing different dates. New cars are added often.</p>
            <div className={styles.emptyActions}>
              {(activeChips.length > 0 || priceIsFiltered) && (
                <button type="button" className={styles.btnDark} onClick={resetFilters}>
                  <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />
                  Clear filters
                </button>
              )}
              <button type="button" className={styles.btnLight} onClick={() => setIsCalendarOpen(true)}>
                <CalendarDays size={16} strokeWidth={2.2} aria-hidden="true" />
                Change dates
              </button>
            </div>
          </div>
        ) : (
          <ul className={styles.grid}>
            {visibleCars.map((car, i) => (
              <CarCard key={car.id} car={car} pickup={pickup} returndate={returndate} city={city} index={i} />
            ))}
          </ul>
        )}
      </div>

      {/* Sort sheet (phones): tap an option and it applies */}
      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} id="sort-title" title="Sort by">
        <div className={styles.sortList} role="radiogroup" aria-labelledby="sort-title">
          {sortOptions.map((s) => {
            const on = s.id === sort;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={sortOpen ? 0 : -1}
                className={`${styles.sortOption} ${on ? styles.sortOptionOn : ""}`}
                onClick={() => {
                  setSort(s.id);
                  setSortOpen(false);
                }}
              >
                {s.label}
                <span className={styles.sortTick} aria-hidden="true">
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* Filters (right side on computers, bottom sheet on phones) */}
      <Sheet
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        id="filters-title"
        title="Filters"
        footer={
          <footer className={styles.drawerFoot}>
            <button
              type="button"
              className={styles.btnLight}
              tabIndex={drawerOpen ? 0 : -1}
              onClick={() => {
                priceTouched.current = false;
                setPendingFilters({ ...EMPTY_FILTERS, price: priceRange });
              }}
            >
              Reset
            </button>
            <button type="button" className={styles.btnDark} onClick={applyDrawer} tabIndex={drawerOpen ? 0 : -1}>
              Show cars
            </button>
          </footer>
        }
      >
        <div className={styles.drawerBody}>
          {/* Car type is here too: on phones the sheet is the only place for it */}
          <section className={styles.group}>
            <h3 className={styles.groupTitle}>Car type</h3>
            <Chips label="Car type" options={CAR_TYPES} value={pendingFilters.type} onChange={(v) => setPending("type", v)} />
          </section>

          <section className={styles.group}>
            <h3 className={styles.groupTitle}>Trip price (all-in)</h3>
            <div className={styles.priceValues}>
              <span>{formatINR(pendingFilters.price.min)}</span>
              <span>{formatINR(pendingFilters.price.max)}</span>
            </div>
            <div className={styles.range} style={{ "--min": (pendingFilters.price.min / priceRange.max) * 100, "--max": (pendingFilters.price.max / priceRange.max) * 100 }}>
              <span className={styles.rangeTrack} />
              <input
                type="range"
                min={priceRange.min}
                max={priceRange.max}
                step={100}
                value={pendingFilters.price.min}
                aria-label="Minimum trip price"
                tabIndex={drawerOpen ? 0 : -1}
                onChange={(e) => setPendingPrice(Math.min(parseInt(e.target.value), pendingFilters.price.max - 100), pendingFilters.price.max)}
              />
              <input
                type="range"
                min={priceRange.min}
                max={priceRange.max}
                step={100}
                value={pendingFilters.price.max}
                aria-label="Maximum trip price"
                tabIndex={drawerOpen ? 0 : -1}
                onChange={(e) => setPendingPrice(pendingFilters.price.min, Math.max(parseInt(e.target.value), pendingFilters.price.min + 100))}
              />
            </div>
          </section>

          <section className={styles.group}>
            <h3 className={styles.groupTitle}>Gearbox</h3>
            <Chips label="Gearbox" options={TRANSMISSIONS} value={pendingFilters.transmission} onChange={(v) => setPending("transmission", v)} />
          </section>

          <section className={styles.group}>
            <h3 className={styles.groupTitle}>Fuel</h3>
            <Chips label="Fuel" options={FUELS} value={pendingFilters.fuel} onChange={(v) => setPending("fuel", v)} />
          </section>

          <section className={styles.group}>
            <h3 className={styles.groupTitle}>Seats</h3>
            <Chips label="Seats" options={SEATS} value={pendingFilters.seats} onChange={(v) => setPending("seats", v)} />
          </section>

          {brands.length > 0 && (
            <section className={styles.group}>
              <h3 className={styles.groupTitle}>Brand</h3>
              <Chips label="Brand" options={brands} value={pendingFilters.brand} onChange={(v) => setPending("brand", v)} />
            </section>
          )}
        </div>
      </Sheet>
    </main>
  );
}
