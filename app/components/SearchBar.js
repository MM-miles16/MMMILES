"use client";
import { canonicalCity, isBookableCity } from "@/lib/cities";

// The search card (the user's reference: a trip-type tab strip on top of a centred search card,
// redrawn in MM Miles' own style):
//  - tabs: how long the trip is (Hourly, Daily, Weekly, Monthly: the price tiers). A tab keeps the
//    start and sets the length; the lit tab always follows the dates, however they were picked
//  - the card: City, Location, Trip start, Trip end (icon + label over a bold value), Search cars
//  - the Location field's one icon detects your current location
//  (the "Trip starts" Today / Tomorrow / This weekend chips were removed, user 2026-11-26)
// Desktop: centred fields in one row; tablets: two columns; phones: the tabs become a segmented
// control at the top of the card and the fields stack.
import React, { useState, useRef, useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarCheck2, CalendarDays, ChevronDown, LoaderCircle, LocateFixed, MapPin, Search } from "lucide-react";
import { toast } from "react-hot-toast";
import { useCity } from "../context/CityContext";
import { formatDateTimeForDisplay } from "../../lib/dateUtils";
import { defaultPlaceFor, rememberSearch, startingSearch } from "@/lib/searchDefaults";
import useNoFocusZoomOnIOS from "@/lib/useNoFocusZoomOnIOS";
import styles from "./SearchBar.module.css";
import CitySelector from "./CitySelector";
import CalendarModal from "./CalendarModal";

const CITIES = ["Chennai", "Coimbatore", "Bengaluru", "Kochi", "Hyderabad", "Mumbai"];
const LOCATION_PLACEHOLDER = "Select city";

// ── Trip length tabs ── the price tiers (lib/pricing): under a day, 1–6 days, 7–13 days, 14 days
// up to the calendar's 29-day limit. `hours` is the length a tab sets. Just the names, no extra
// words (user, 2026-11-26: "something premium and less words").
const HOUR_MS = 3600000;
const TRIP_TYPES = [
  { key: "hourly", label: "Hourly", hours: 12 },
  { key: "daily", label: "Daily", hours: 24 },
  { key: "weekly", label: "Weekly", hours: 7 * 24 },
  { key: "monthly", label: "Monthly", hours: 29 * 24 },
];
const tripTypeFor = (ms) => (ms < 24 * HOUR_MS ? "hourly" : ms < 7 * 24 * HOUR_MS ? "daily" : ms < 14 * 24 * HOUR_MS ? "weekly" : "monthly");

// "Sat 14 Nov" + "9 AM" in the date fields — easier to scan than 14/11/2026 09:00
// (the URL/session format is unchanged)
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayText = (date) => {
  const d = new Date(date);
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const hourText = (hour) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const atHour = (d, h) => {
  const x = new Date(d);
  x.setHours(h, 0, 0, 0);
  return x;
};

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;

// Google Maps services - will be initialized when needed
let geocoder = null;
let isGoogleMapsLoaded = false;

// Initialize Google Maps services (similar to Google's example)
const initializeGoogleMapsServices = (map) => {
  if (typeof window !== "undefined" && window.google && window.google.maps) {
    geocoder = new window.google.maps.Geocoder();
    isGoogleMapsLoaded = true;
    return true;
  }
  return false;
};

// Load Google Maps JavaScript API with proper callback handling
const loadGoogleMapsAPI = () => {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    // Check if already loaded and services available
    if (window.google && window.google.maps && window.google.maps.Geocoder) {
      // Create a temporary map for service initialization
      const tempMap = new window.google.maps.Map(document.createElement('div'));
      if (initializeGoogleMapsServices(tempMap)) {
        resolve(true);
        return;
      }
    }

    // Check if script is already loading
    if (window.googleMapsLoading) {
      // Wait for existing loading to complete
      const checkLoaded = setInterval(() => {
        if (window.google && window.google.maps && window.google.maps.Geocoder) {
          clearInterval(checkLoaded);
          resolve(initializeGoogleMapsServices(new window.google.maps.Map(document.createElement('div'))));
        }
      }, 100);
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      console.error("Google Maps API key not configured");
      resolve(false);
      return;
    }

    window.googleMapsLoading = true;
    window.initGoogleMaps = () => {
      window.googleMapsLoading = false;
      const tempMap = new window.google.maps.Map(document.createElement('div'));
      const success = initializeGoogleMapsServices(tempMap);
      resolve(success);
    };

    const script = document.createElement('script');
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

export default function SearchBar() {
  const router = useRouter();
  const { selectedCity, setSelectedCity, setPickupDateTime, setReturnDateTime, setSearchPlace } = useCity();
  useNoFocusZoomOnIOS(); // the location field uses small text on phones
  const uid = useId();
  const locId = `${uid}-loc`;
  const listId = `${uid}-list`;

  // Form state
  const [location, setLocation] = useState(LOCATION_PLACEHOLDER);
  const [pickupDate, setPickupDate] = useState(null);
  const [returnDate, setReturnDate] = useState(null);
  const [pickupHour, setPickupHour] = useState(9);
  const [returnHour, setReturnHour] = useState(17);

  // Location & manual search state
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [currentAddress, setCurrentAddress] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Manual search UI
  const [manualInput, setManualInput] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [isSuggestLoading, setIsSuggestLoading] = useState(false);
  const [isSuggestOpen, setIsSuggestOpen] = useState(false);
  const skipNextSearchRef = useRef(false);
  const selectOnFocusRef = useRef(false); // tapping into Location selects the place, so typing replaces it
  const isRestoringRef = useRef(true);

  // UI state
  const [isCitySelectorOpen, setIsCitySelectorOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  // dropdownRef removed as CitySelector handles its own outside click
  const suggestRef = useRef(null);

  // Debounce & abort controller refs
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  // Other sections (the fleet) can ask for dates: open the calendar on "open-dates".
  // CalendarModal calls onApply and then onClose, so remember an apply to tell the two apart.
  const datesAppliedRef = useRef(false);
  useEffect(() => {
    const open = () => setIsModalOpen(true);
    window.addEventListener("open-dates", open);
    return () => window.removeEventListener("open-dates", open);
  }, []);

  // Pre-load Google Maps API on component mount
  useEffect(() => {
    if (GOOGLE_MAPS_API_KEY && !isGoogleMapsLoaded) {
      loadGoogleMapsAPI().then((loaded) => {
        if (loaded) {
          console.log("Google Maps API loaded successfully");
        } else {
          console.warn("Google Maps API failed to load");
        }
      });
    }
  }, []);

  // today is computed on client to avoid SSR/CSR hydration mismatch
  const [today, setToday] = useState(null);
  useEffect(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    setToday(d);
  }, []);

  // The trip's length now, and the tab it belongs to (so the lit tab follows the dates)
  const tripMs = pickupDate && returnDate ? atHour(returnDate, returnHour) - atHour(pickupDate, pickupHour) : 24 * HOUR_MS;
  const tripType = tripTypeFor(tripMs);
  const tripIndex = TRIP_TYPES.findIndex((t) => t.key === tripType); // where the sliding pill sits

  // A tab keeps the start and sets the length
  const chooseTripType = (type) => {
    const start = pickupDate ? atHour(pickupDate, pickupHour) : atHour(addDays(new Date(), 1), 9);
    const end = new Date(start.getTime() + type.hours * HOUR_MS);
    setPickupDate(start);
    setPickupHour(start.getHours());
    setReturnDate(end);
    setReturnHour(end.getHours());
  };

  // Start filled in, so the fleet shows trip prices and "Book" works right away: the search saved
  // earlier in this visit, else Chennai · T Nagar · tomorrow 9 AM → day after 9 AM
  // (a city page's own city wins — see lib/searchDefaults).
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const start = startingSearch(selectedCity);
    setLocation(start.city);
    setSelectedCity(start.city);

    if (start.place) {
      // 🚫 Prevent manual search from firing again
      skipNextSearchRef.current = Boolean(start.place.address);
      setManualInput(start.place.address);
      setCurrentAddress(start.place.address);
      setLatitude(start.place.lat);
      setLongitude(start.place.lon);
    }

    setPickupDate(start.start);
    setPickupHour(start.start.getHours());
    setReturnDate(start.end);
    setReturnHour(start.end.getHours());
    setRestored(true);

    // 🚫 Prevent any auto-search during restore
    setTimeout(() => {
      isRestoringRef.current = false;
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the saved search in step with the bar, so the car page and checkout use the same
  // city, spot and dates; the spot also goes to the context (the fleet's "Show all" link uses it)
  useEffect(() => {
    if (!restored || isDetecting || location === LOCATION_PLACEHOLDER || !pickupDate || !returnDate) return;
    const place = latitude && longitude ? { address: currentAddress, lat: latitude, lon: longitude } : null;
    rememberSearch({
      city: location,
      place,
      start: atHour(pickupDate, pickupHour),
      end: atHour(returnDate, returnHour),
    });
    setSearchPlace(place);
  }, [restored, isDetecting, location, latitude, longitude, currentAddress, pickupDate, pickupHour, returnDate, returnHour, setSearchPlace]);

  // Close dropdown and suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (suggestRef.current && !suggestRef.current.contains(event.target)) {
        setIsSuggestOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCitySelect = (city) => {
    if (!isBookableCity(city)) {
      router.push(`/comingsoon?city=${encodeURIComponent(city)}`);
      return;
    }
    if (city !== location) {
      // A spot in the old city no longer applies; Chennai starts at T Nagar, Bengaluru at Koramangala
      const place = defaultPlaceFor(city);
      skipNextSearchRef.current = Boolean(place);
      setManualInput(place?.address || "");
      setCurrentAddress(place?.address || "");
      setLatitude(place?.lat ?? null);
      setLongitude(place?.lon ?? null);
    }
    setLocation(city);
    setSelectedCity(city); // Update context for the fleet
    setIsCitySelectorOpen(false);
  };

  const formatDateTime = (date, hour) => {
    return formatDateTimeForDisplay(date, hour);
  };

  // Update context when datetime changes
  useEffect(() => {
    if (pickupDate && pickupHour !== undefined) {
      setPickupDateTime(formatDateTime(pickupDate, pickupHour));
    }
  }, [pickupDate, pickupHour, setPickupDateTime, formatDateTime]);

  useEffect(() => {
    if (returnDate && returnHour !== undefined) {
      setReturnDateTime(formatDateTime(returnDate, returnHour));
    }
  }, [returnDate, returnHour, setReturnDateTime, formatDateTime]);

  // Format Google Maps address for better display - prioritize formatted_address
  const formatGoogleAddress = (result) => {
    if (!result) return "Current Location";

    // Use formatted_address as the primary source (this addresses the first issue)
    let formatted = result.formatted_address;

    // If formatted_address is not available, try to build it from components
    if (!formatted && result.address_components && result.address_components.length > 0) {
      const components = result.address_components;
      const streetNumber = components.find(comp => comp.types.includes('street_number'))?.long_name || '';
      const route = components.find(comp => comp.types.includes('route'))?.long_name || '';
      const locality = components.find(comp => comp.types.includes('locality'))?.long_name || '';
      const sublocality = components.find(comp => comp.types.includes('sublocality'))?.long_name || '';
      const sublocalityLevel1 = components.find(comp => comp.types.includes('sublocality_level_1'))?.long_name || '';
      const administrativeArea = components.find(comp => comp.types.includes('administrative_area_level_1'))?.long_name || '';

      // Build address from components
      let addressParts = [];

      if (streetNumber && route) {
        addressParts.push(`${streetNumber} ${route}`);
      } else if (route) {
        addressParts.push(route);
      }

      // Add locality information
      const localityInfo = sublocality || sublocalityLevel1 || locality;
      if (localityInfo && !addressParts.includes(localityInfo)) {
        addressParts.push(localityInfo);
      }

      if (administrativeArea && !addressParts.includes(administrativeArea)) {
        addressParts.push(administrativeArea);
      }

      formatted = addressParts.join(', ') || "Current Location";
    }

    return formatted || "Current Location";
  };

  // Helper function to extract city from Google Maps API response and auto-select from dropdown
  const extractAndSelectCity = (result) => {
    if (!result || !result.address_components) return;

    const components = result.address_components;

    // Try to find city/locality in the following order of preference
    const cityPriorityTypes = [
      'locality',           // Most specific city
      'sublocality',        // Sub-locality
      'sublocality_level_1', // Level 1 sub-locality
      'administrative_area_level_2' // District/County level
    ];

    // Extract city name from components
    let detectedCity = null;

    for (const type of cityPriorityTypes) {
      const component = components.find(comp => comp.types.includes(type));
      if (component && component.long_name) {
        detectedCity = component.long_name;
        break;
      }
    }

    // If no city found in priority types, try administrative_area_level_1
    if (!detectedCity) {
      const adminComponent = components.find(comp =>
        comp.types.includes('administrative_area_level_1')
      );
      if (adminComponent && adminComponent.long_name) {
        detectedCity = adminComponent.long_name;
      }
    }

    // Check if detected city matches any city in our CITIES array
    if (detectedCity) {
      // "Bangalore" from Google → "Bengaluru", the spelling our city list and fleet use
      detectedCity = canonicalCity(detectedCity);
      if (!isBookableCity(detectedCity)) {
          // If detected city is not Chennai, we don't auto-set it in location state to avoid confusion,
          // OR we could redirect immediately. The request implies "auto city selector... wen selected... direct to coming soon".
          // If we auto-select here, it might be better to just let the user see "Chennai" or "Select" 
          // but if they try to pick it, it redirects.
          // However, for "auto city selector", if the user clicks "Use My Location" and it detects "Mumbai",
          // we should probably redirect them then.
          // The current function `extractAndSelectCity` is called from `handleUseMyLocation` and `handlePickSuggestion`.
          
          // Let's modify the caller or handle it here. 
          // If we want to be aggressive:
          router.push(`/comingsoon?city=${encodeURIComponent(detectedCity)}`);
          return;
      }

      const matchedCity = CITIES.find(city =>
        city.toLowerCase() === detectedCity.toLowerCase()
      );

      if (matchedCity && location !== matchedCity) {
        setLocation(matchedCity);
        if (setSelectedCity) setSelectedCity(matchedCity);
        toast.success(`City automatically set to ${matchedCity}`);
      }
    }
  };

  // Get current GPS location and reverse geocode with Google Maps
  const handleUseMyLocation = async () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation not supported by your browser.");
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      toast.error("Google Maps API key not configured. Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your environment variables.");
      return;
    }

    setIsLocating(true);
    setIsDetecting(true);
    setCurrentAddress("Detecting location…");

    // Load Google Maps API if not already loaded
    if (!isGoogleMapsLoaded) {
      const loaded = await loadGoogleMapsAPI();
      if (!loaded) {
        setIsLocating(false);
        setIsDetecting(false);
        setCurrentAddress("");
        toast.error("Failed to load Google Maps API. Please check your internet connection.");
        return;
      }
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lon);

        // Use Google Maps Geocoder for reverse geocoding
        if (geocoder) {
          const latlng = { lat: lat, lng: lon };

          geocoder.geocode({ location: latlng }, (results, status) => {
            if (status === "OK") {
              if (results[0]) {
                const address = formatGoogleAddress(results[0]);
                skipNextSearchRef.current = true;
                setManualInput(address);
                setCurrentAddress(address);

                // Auto-select city from dropdown based on the detected location
                extractAndSelectCity(results[0]);

                toast.success("Location detected!");
              } else {
                setManualInput("Current Location");
                setCurrentAddress("Current Location");
                toast.error("No address found for this location.");
              }
            } else {
              console.error("Geocoder failed due to: " + status);
              setManualInput("Current Location");
              setCurrentAddress("Current Location");
              toast.error("Failed to get address for this location.");
            }
            setIsLocating(false);
            setIsDetecting(false);
          });
        } else {
          setManualInput("Current Location");
          setCurrentAddress("Current Location");
          setIsLocating(false);
          setIsDetecting(false);
          toast.error("Google Maps geocoder not available.");
        }
      },
      (err) => {
        console.error("Geolocation error:", err?.code, err?.message);
        setIsLocating(false);
        setIsDetecting(false);
        setCurrentAddress("");

        if (err && err.code === 1) {
          toast.error("Permission denied. Please allow GPS access in your browser.");
        } else if (err && err.code === 2) {
          toast.error("Position unavailable. Try again later or enable device location.");
        } else if (err && err.code === 3) {
          toast.error("Location request timed out. Try again.");
        } else {
          toast.error("Unable to fetch your location.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  // Manual suggestions search using Google Places API
  const fetchSuggestions = async (query) => {
    // Cancel previous inflight fetch
    if (abortRef.current) {
      abortRef.current.abort();
    }

    // Create new controller
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSuggestLoading(true);
    setIsSearching(true);

    try {
      if (!GOOGLE_MAPS_API_KEY) {
        setIsSuggestLoading(false);
        setIsSearching(false);
        toast.error("Google Maps API key not configured. Please add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to your environment variables.");
        return;
      }

      // Load Google Maps API if not already loaded
      if (!isGoogleMapsLoaded) {
        const loaded = await loadGoogleMapsAPI();
        if (!loaded) {
          setIsSuggestLoading(false);
          setIsSearching(false);
          toast.error("Failed to load Google Maps API. Please check your internet connection.");
          return;
        }
      }

      if (!isGoogleMapsLoaded) {
        setIsSuggestLoading(false);
        setIsSearching(false);
        toast.error("Google Maps service not available. Please refresh the page and try again.");
        console.error("Google Maps not loaded:", { isGoogleMapsLoaded });
        return;
      }

      // Use the standard Google Places Autocomplete service
      const autocompleteService = new google.maps.places.AutocompleteService();
      const placesService = new google.maps.places.PlacesService(document.createElement('div'));

      const autocompleteRequest = {
        input: query,
        componentRestrictions: { country: 'in' },
        types: ['geocode'],
        region: 'IN'
      };

      autocompleteService.getPlacePredictions(autocompleteRequest, (predictions, status) => {
        if (status === "OK" && predictions && predictions.length > 0) {
          // Get detailed information for each prediction
          const detailedPromises = predictions.slice(0, 6).map((prediction) => {
            return new Promise((resolve) => {
              placesService.getDetails(
                {
                  placeId: prediction.place_id,
                  fields: ['address_components', 'formatted_address', 'geometry', 'types']
                },
                (place, status) => {
                  if (status === "OK" && place && place.geometry && place.geometry.location) {
                    resolve({
                      place_id: prediction.place_id,
                      display_name: prediction.structured_formatting?.main_text || prediction.description,
                      formatted_address: place.formatted_address || '',
                      lat: place.geometry.location.lat(),
                      lon: place.geometry.location.lng(),
                      types: place.types || [],
                      primary_text: prediction.structured_formatting?.main_text || '',
                      secondary_text: prediction.structured_formatting?.secondary_text || ''
                    });
                  } else {
                    resolve({
                      place_id: prediction.place_id,
                      display_name: prediction.structured_formatting?.main_text || prediction.description,
                      formatted_address: '',
                      lat: 0,
                      lon: 0,
                      types: prediction.types || [],
                      primary_text: prediction.structured_formatting?.main_text || '',
                      secondary_text: prediction.structured_formatting?.secondary_text || ''
                    });
                  }
                }
              );
            });
          });

          Promise.all(detailedPromises).then((detailedResults) => {
            const validResults = detailedResults.filter(result => result.lat !== 0 && result.lon !== 0);

            setIsSuggestLoading(false);
            setIsSearching(false);
            setSuggestions(validResults);
            setIsSuggestOpen(true);
          });
        } else {
          setIsSuggestLoading(false);
          setIsSearching(false);
          setSuggestions([]);
          setIsSuggestOpen(true);

          // Show helpful message if no predictions found
          if (status === "ZERO_RESULTS") {
            // Silent - no toast for zero results
          } else {
            console.error("Autocomplete status:", status);
          }
        }
      });
    } catch (e) {
      if (e.name === "AbortError") {
        // aborted — ignore
      } else {
        console.error("Suggestion fetch error", e);
        setIsSuggestLoading(false);
        setIsSearching(false);
        toast.error("Failed to search locations. Please try again.");
      }
    }
  };

  useEffect(() => {
    // 🚫 Stop search completely if still restoring session data
    if (isRestoringRef.current) return;

    // 🚫 Skip once if this update came from GPS/session restore
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    // 🚫 Skip search if input matches currentAddress (user just selected a suggestion)
    if (manualInput && currentAddress && manualInput.trim() === currentAddress.trim()) {
      setSuggestions([]);
      setIsSuggestOpen(false);
      if (abortRef.current) {
        abortRef.current.abort();
      }
      return;
    }

    if (!manualInput || manualInput.length < 3) {
      setSuggestions([]);
      setIsSuggestOpen(false);
      if (abortRef.current) {
        abortRef.current.abort();
      }
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchSuggestions(manualInput);
    }, 400);

    return () => clearTimeout(debounceRef.current);
  }, [manualInput, currentAddress]);

  const handlePickSuggestion = async (item) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const display = item.display_name || item.formatted_address;

    // Immediately close suggestions to prevent the loop
    setSuggestions([]);
    setIsSuggestOpen(false);
    if (abortRef.current) {
      abortRef.current.abort();
    }

    setLatitude(lat);
    setLongitude(lon);
    setCurrentAddress(display);

    // 🔒 prevent re-triggering useEffect fetch
    skipNextSearchRef.current = true;
    setManualInput(display);

    // Get detailed place information to extract city for auto-selection
    if (isGoogleMapsLoaded && item.place_id) {
      try {
        // Use the standard Places service to get detailed information
        const placesService = new google.maps.places.PlacesService(document.createElement('div'));

        placesService.getDetails(
          {
            placeId: item.place_id,
            fields: ['address_components', 'formatted_address', 'geometry']
          },
          (place, status) => {
            if (status === "OK" && place) {
              // Auto-select city from dropdown based on the selected location
              extractAndSelectCity(place);

              // Update address with formatted address if available
              const formattedAddress = place.formatted_address;
              if (formattedAddress && formattedAddress !== display) {
                setCurrentAddress(formattedAddress);
                setManualInput(formattedAddress);
              }
            }
          }
        );
      } catch (error) {
        console.warn('Failed to get place details for city auto-selection:', error);
      }
    }

    setIsSuggestOpen(false);
    setSuggestions([]);

    toast.success("Location set.");
  };

  const handleSearch = () => {
    const missingFields = [];

    if (location === LOCATION_PLACEHOLDER) missingFields.push("City");
    if (!latitude || !longitude) missingFields.push("Location");
    if (!pickupDate) missingFields.push("Pick-Up Date");
    if (!returnDate) missingFields.push("Return Date");

    if (missingFields.length > 0) {
      toast.error(`Please fill the following: ${missingFields.join(", ")}`);
      return;
    }

    if (returnDate < pickupDate) {
      toast.error("Return date cannot be before pick-up date.");
      return;
    }

    const params = new URLSearchParams({
      city: location,
      pickupTime: formatDateTime(pickupDate, pickupHour),
      returnTime: formatDateTime(returnDate, returnHour),
      lat: latitude,
      lon: longitude,
      address: currentAddress,
    });

    sessionStorage.setItem("lastSearchParams", params.toString());
    router.push(`/search?${params.toString()}`);
  };

  return (
    <>
      <div className={styles.container} data-mm>
        <div className={styles.widget} role="search" aria-label="Find a car">
          {/* How long: a strip of tabs growing out of the card's top edge */}
          <div className={styles.tabs}>
            <div className={styles.tabTrack} role="group" aria-label="Trip length" style={{ "--i": tripIndex }}>
              {/* the dark pill that slides to the picked tab */}
              <span className={styles.tabGlider} aria-hidden="true" />
              {TRIP_TYPES.map((type) => (
                <button
                  key={type.key}
                  type="button"
                  className={`${styles.tab} ${tripType === type.key ? styles.tabOn : ""}`}
                  aria-pressed={tripType === type.key}
                  onClick={() => chooseTripType(type)}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.box}>
            {/* Where */}
            <button type="button" className={`${styles.field} ${styles.cityField}`} onClick={() => setIsCitySelectorOpen(true)} aria-haspopup="dialog">
              <span className={styles.label}>
                <Building2 size={15} strokeWidth={2} aria-hidden="true" />
                City
              </span>
              <span className={styles.valueRow}>
                <span className={location === LOCATION_PLACEHOLDER ? styles.placeholder : styles.value}>{location}</span>
                <ChevronDown className={styles.chevron} size={15} strokeWidth={2.2} aria-hidden="true" />
              </span>
            </button>

            <div
              className={`${styles.field} ${styles.locField} ${styles.divided}`}
              ref={suggestRef}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setIsSuggestOpen(false);
              }}
            >
              <label className={styles.label} htmlFor={locId}>
                <MapPin size={15} strokeWidth={2} aria-hidden="true" />
                Location
              </label>
              <span className={styles.valueRow}>
                <input
                  id={locId}
                  type="text"
                  placeholder="Area or landmark"
                  value={manualInput}
                  onChange={(e) => {
                    setManualInput(e.target.value);
                    // clear currentAddress if user types new
                    if (e.target.value.trim() === "") {
                      setCurrentAddress("");
                      setLatitude(null);
                      setLongitude(null);
                    }
                  }}
                  onFocus={(e) => {
                    // the whole place gets selected, so typing replaces it (no clear button needed)
                    const el = e.target;
                    selectOnFocusRef.current = true;
                    setTimeout(() => {
                      try {
                        el.setSelectionRange(0, el.value.length);
                      } catch {
                        // some inputs can't be selected; typing still works
                      }
                    }, 0);
                    setTimeout(() => {
                      selectOnFocusRef.current = false;
                    }, 400);
                    if (suggestions.length > 0) setIsSuggestOpen(true);
                  }}
                  onMouseUp={(e) => {
                    // the click that focused the field must not undo that selection
                    if (selectOnFocusRef.current) e.preventDefault();
                    selectOnFocusRef.current = false;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setIsSuggestOpen(false);
                  }}
                  className={styles.textInput}
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isSuggestOpen}
                  aria-controls={listId}
                />
                {/* Detect my location: the one icon in this field (a spinner while it or a place search works) */}
                {isSuggestLoading || isSearching || isLocating ? (
                  <span className={styles.trailIcon} role="status" aria-label={isLocating ? "Finding your location" : "Searching places"}>
                    <LoaderCircle className={styles.spin} size={16} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                ) : (
                  <button
                    type="button"
                    className={styles.locateBtn}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setIsSuggestOpen(false);
                      handleUseMyLocation();
                    }}
                    aria-label="Use my current location"
                    title="Use my current location"
                  >
                    <LocateFixed size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
              </span>

              {/* Places as you type */}
              {isSuggestOpen && (
                <div className={styles.panel} onMouseDown={(e) => e.preventDefault()}>
                  {isSuggestLoading ? (
                    <p className={styles.panelNote}>Searching…</p>
                  ) : suggestions.length > 0 ? (
                    <ul id={listId} className={styles.suggestionsList} role="listbox" aria-label="Location suggestions">
                      {suggestions.map((s) => (
                        <li
                          key={s.place_id}
                          className={styles.suggestionItem}
                          onClick={() => handlePickSuggestion(s)}
                          role="option"
                          aria-selected={currentAddress === s.display_name || currentAddress === s.formatted_address}
                        >
                          <div className={styles.suggestionTitle}>{s.display_name || s.formatted_address}</div>
                          {(s.secondary_text || s.formatted_address) && <div className={styles.suggestionMeta}>{s.secondary_text || s.formatted_address}</div>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.panelNote}>No places found. Try a nearby area or landmark.</p>
                  )}
                </div>
              )}
            </div>

            {/* When (either one opens the calendar for the whole trip) */}
            <button type="button" className={`${styles.field} ${styles.startField} ${styles.divided}`} onClick={() => setIsModalOpen(true)} aria-haspopup="dialog">
              <span className={styles.label}>
                <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
                Trip start
              </span>
              <span className={styles.valueRow}>
                {pickupDate ? (
                  <span className={styles.value}>
                    {dayText(pickupDate)}, <span className={styles.time}>{hourText(pickupHour)}</span>
                  </span>
                ) : (
                  <span className={styles.placeholder}>Add date</span>
                )}
              </span>
            </button>

            <button type="button" className={`${styles.field} ${styles.endField} ${styles.divided}`} onClick={() => setIsModalOpen(true)} aria-haspopup="dialog">
              <span className={styles.label}>
                <CalendarCheck2 size={15} strokeWidth={2} aria-hidden="true" />
                Trip end
              </span>
              <span className={styles.valueRow}>
                {returnDate ? (
                  <span className={styles.value}>
                    {dayText(returnDate)}, <span className={styles.time}>{hourText(returnHour)}</span>
                  </span>
                ) : (
                  <span className={styles.placeholder}>Add date</span>
                )}
              </span>
            </button>

            <button type="button" onClick={handleSearch} className={styles.searchButton}>
              <Search size={18} strokeWidth={2.4} aria-hidden="true" />
              Search cars
            </button>
          </div>
        </div>
      </div>

      {isCitySelectorOpen && (
        <CitySelector
          isOpen={isCitySelectorOpen}
          onClose={() => setIsCitySelectorOpen(false)}
          onSelect={handleCitySelect}
          selectedCity={location}
          onDetect={handleUseMyLocation}
        />
      )}

      {/* Calendar Modal */}
      {isModalOpen && (
        <CalendarModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            if (!datesAppliedRef.current) window.dispatchEvent(new Event("dates-closed")); // closed without picking dates
            datesAppliedRef.current = false;
          }}
          onApply={(start, end) => {
            datesAppliedRef.current = true;
            setPickupDate(start);
            setPickupHour(start.getHours());
            setReturnDate(end);
            setReturnHour(end.getHours());
            setIsModalOpen(false);
          }}
          initialPickupDate={pickupDate}
          initialReturnDate={returnDate}
        />
      )}
    </>
  );
}