"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  Search,
} from "lucide-react";
import { hasValidCoords, parseGoogleMapsCoords } from "@/lib/marketplace-types";
import { getOneTimeCurrentLocation } from "@/lib/browser-gps";

export interface ShopLocationValue {
  lat: number | null;
  lng: number | null;
  locationConfirmed: boolean;
  address: string;
  area: string;
  landmark: string;
  city: string;
  pincode: string;
  mapsUrl: string;
}

interface SearchResult {
  place_id?: string | number;
  display_name: string;
  lat: string;
  lon: string;
  area?: string;
  city?: string;
  pincode?: string;
}

interface ShopLocationPickerProps {
  value: ShopLocationValue;
  onChange: (next: Partial<ShopLocationValue>) => void;
  pinLabel?: string;
  radiusKm?: number;
  theme?: "light" | "dark";
  showAddressFields?: boolean;
  compact?: boolean;
  error?: string | null;
  containerId?: string;
}

// Wide neutral regional overview used ONLY when opening the map with no pin yet.
// Never saved as shop coordinates or displayed as an address.
const BLANK_MAP_VIEW: [number, number] = [11.0, 77.0];
const BLANK_MAP_ZOOM = 10;
const PINNED_MAP_ZOOM = 17;

export function ShopLocationPicker({
  value,
  onChange,
  pinLabel = "Shop Pin",
  radiusKm,
  theme = "light",
  showAddressFields = true,
  compact = false,
  error = null,
  containerId,
}: ShopLocationPickerProps) {
  const isDark = theme === "dark";
  const isConfirmed = Boolean(value.locationConfirmed && hasValidCoords(value.lat, value.lng));

  const [mapOpen, setMapOpen] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lng: number } | null>(
    isConfirmed ? { lat: Number(value.lat), lng: Number(value.lng) } : null
  );
  const [detectedAddress, setDetectedAddress] = useState("");
  const [detectedArea, setDetectedArea] = useState("");
  const [detectedPincode, setDetectedPincode] = useState("");
  const [detectedCity, setDetectedCity] = useState("");

  const [searchText, setSearchText] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [linkInput, setLinkInput] = useState(value.mapsUrl || "");
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  // Refs for strict concurrency, race safety, and ignoring programmatic setView events
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletCircleRef = useRef<L.Circle | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const suppressMoveEndUntilRef = useRef(0);
  const isLocatingRef = useRef(false);
  const actionSeqRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const linkAbortRef = useRef<AbortController | null>(null);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  const pendingCoordsRef = useRef(pendingCoords);
  const pendingViewRef = useRef<{ lat: number; lng: number; zoom: number } | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    pendingCoordsRef.current = pendingCoords;
  }, [pendingCoords]);

  // Cleanup any in-flight requests on unmount
  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
      geocodeAbortRef.current?.abort();
      linkAbortRef.current?.abort();
    };
  }, []);

  const reverseGeocode = useCallback(async (lat: number, lng: number, seq: number) => {
    geocodeAbortRef.current?.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;
    setIsReverseGeocoding(true);

    try {
      const res = await fetch(
        `/api/maps?action=reverse_geocode&lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
        { cache: "no-store", signal: controller.signal }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        result?: {
          street?: string;
          area?: string;
          city?: string;
          pincode?: string;
          fullAddress?: string;
        } | null;
      };
      if (seq !== actionSeqRef.current || controller.signal.aborted) return;
      const r = data.result;
      if (!r) return;

      setDetectedAddress(r.fullAddress || r.street || "");
      setDetectedArea(r.area || "");
      setDetectedPincode(r.pincode || "");
      setDetectedCity(r.city || "");
    } catch {
      // Keep exact lat/lng even if reverse-geocoding fails; NEVER wipe or reset.
    } finally {
      if (seq === actionSeqRef.current) {
        setIsReverseGeocoding(false);
      }
    }
  }, []);

  const moveMapTo = useCallback((lat: number, lng: number, zoom: number) => {
    pendingViewRef.current = { lat, lng, zoom };
    const map = leafletMapRef.current;
    if (map) {
      suppressMoveEndUntilRef.current = Date.now() + 450;
      map.setView([lat, lng], zoom, { animate: false });
      pendingViewRef.current = null;
    }
  }, []);

  // Initialize vanilla Leaflet map whenever the map panel opens (Swiggy fixed center pin)
  useEffect(() => {
    if (!mapOpen) return;
    let active = true;
    const el = mapContainerRef.current;
    if (!el) return;

    (async () => {
      const Lmod = (await import("leaflet")).default;
      if (!active || !el) return;
      leafletRef.current = Lmod;

      const target = pendingViewRef.current;
      const initialCoords = pendingCoordsRef.current;
      const startCenter: [number, number] = target
        ? [target.lat, target.lng]
        : initialCoords
        ? [initialCoords.lat, initialCoords.lng]
        : BLANK_MAP_VIEW;
      const startZoom = target
        ? target.zoom
        : initialCoords
        ? PINNED_MAP_ZOOM
        : BLANK_MAP_ZOOM;
      pendingViewRef.current = null;

      suppressMoveEndUntilRef.current = Date.now() + 600;
      const map = Lmod.map(el, {
        center: startCenter,
        zoom: startZoom,
        zoomControl: true,
        attributionControl: false,
        scrollWheelZoom: false,
      });

      Lmod.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      map.setView(startCenter, startZoom, { animate: false });

      map.on("movestart", (ev) => {
        // User started dragging/zooming manually — invalidate any late GPS response
        if ((ev as unknown as { originalEvent?: unknown }).originalEvent) {
          actionSeqRef.current += 1;
          suppressMoveEndUntilRef.current = 0;
        }
      });

      map.on("moveend", () => {
        if (Date.now() < suppressMoveEndUntilRef.current) return;
        const center = map.getCenter();
        const nextLat = Number(center.lat.toFixed(6));
        const nextLng = Number(center.lng.toFixed(6));
        const seq = ++actionSeqRef.current;
        setLocalError(null);
        setGpsAccuracy(null);
        setPendingCoords({ lat: nextLat, lng: nextLng });
        void reverseGeocode(nextLat, nextLng, seq);
      });

      leafletMapRef.current = map;
      // Ensure tiles size correctly when container opens inside a modal/drawer
      window.setTimeout(() => {
        if (active && leafletMapRef.current) {
          suppressMoveEndUntilRef.current = Date.now() + 300;
          leafletMapRef.current.invalidateSize();
        }
      }, 120);
    })();

    return () => {
      active = false;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletCircleRef.current = null;
        leafletRef.current = null;
      }
    };
  }, [mapOpen, reverseGeocode]);

  // Keep optional delivery radius circle synced to current center preview
  useEffect(() => {
    const map = leafletMapRef.current;
    const Lmod = leafletRef.current;
    if (!map || !Lmod) return;
    if (pendingCoords && radiusKm && radiusKm > 0) {
      if (!leafletCircleRef.current) {
        leafletCircleRef.current = Lmod.circle([pendingCoords.lat, pendingCoords.lng], {
          radius: radiusKm * 1000,
          color: "#EA580C",
          weight: 1.5,
          fillColor: "#EA580C",
          fillOpacity: 0.08,
        }).addTo(map);
      } else {
        leafletCircleRef.current.setLatLng([pendingCoords.lat, pendingCoords.lng]);
        leafletCircleRef.current.setRadius(radiusKm * 1000);
      }
    } else if (leafletCircleRef.current) {
      map.removeLayer(leafletCircleRef.current);
      leafletCircleRef.current = null;
    }
  }, [pendingCoords, radiusKm]);

  // Debounced area / street autocomplete (OpenStreetMap Nominatim, countrycodes=in)
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed.length < 3) {
      setResults([]);
      setIsSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setIsSearching(true);

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=5&addressdetails=1&q=${encodeURIComponent(
            trimmed
          )}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Search failed");
        const data = (await res.json()) as Array<{
          place_id: number;
          display_name: string;
          lat: string;
          lon: string;
          address?: {
            suburb?: string;
            neighbourhood?: string;
            quarter?: string;
            village?: string;
            town?: string;
            city?: string;
            state_district?: string;
            postcode?: string;
          };
        }>;
        if (controller.signal.aborted) return;
        setResults(
          (Array.isArray(data) ? data : []).map((d) => ({
            place_id: d.place_id,
            display_name: d.display_name,
            lat: d.lat,
            lon: d.lon,
            area:
              d.address?.suburb ||
              d.address?.neighbourhood ||
              d.address?.quarter ||
              d.address?.village ||
              d.address?.town ||
              "",
            city: d.address?.city || d.address?.state_district || d.address?.town || "",
            pincode: (d.address?.postcode || "").replace(/\D/g, "").slice(0, 6),
          }))
        );
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      searchAbortRef.current?.abort();
    };
  }, [searchText]);

  // Strict ONE-TIME GPS lookup — triggered ONLY by explicit button click
  const handleUseCurrentLocation = async () => {
    if (isLocatingRef.current) return;

    const seq = ++actionSeqRef.current;
    isLocatingRef.current = true;
    setIsLocating(true);
    setLocalError(null);
    setResults([]);
    setGpsAccuracy(null);

    const res = await getOneTimeCurrentLocation();
    isLocatingRef.current = false;
    setIsLocating(false);

    // Discard stale GPS callback if user searched or moved the map meanwhile
    if (seq !== actionSeqRef.current) return;

    if (!res.ok) {
      setLocalError(res.message);
      return;
    }

    setGpsAccuracy(res.accuracy || null);
    setPendingCoords({ lat: res.lat, lng: res.lng });
    setMapOpen(true);
    moveMapTo(res.lat, res.lng, PINNED_MAP_ZOOM);
    void reverseGeocode(res.lat, res.lng, seq);
  };

  const handleSelectSearchResult = (item: SearchResult) => {
    const seq = ++actionSeqRef.current;
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!hasValidCoords(lat, lng)) return;

    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    setLocalError(null);
    setResults([]);
    setSearchText(item.display_name);
    setPendingCoords({ lat: cleanLat, lng: cleanLng });
    setDetectedAddress(item.display_name);
    if (item.area) setDetectedArea(item.area);
    if (item.city) setDetectedCity(item.city);
    if (item.pincode) setDetectedPincode(item.pincode);
    setMapOpen(true);
    moveMapTo(cleanLat, cleanLng, PINNED_MAP_ZOOM);
    void reverseGeocode(cleanLat, cleanLng, seq);
  };

  const handleResolveMapsLink = async () => {
    const raw = linkInput.trim();
    setLinkError(null);
    if (!raw) {
      setLinkError("Paste a Google Maps link or plain coordinates (e.g. 11.0315, 76.9792).");
      return;
    }
    const seq = ++actionSeqRef.current;
    const direct = parseGoogleMapsCoords(raw);
    if (direct && hasValidCoords(direct.lat, direct.lng)) {
      const lat = Number(direct.lat.toFixed(6));
      const lng = Number(direct.lng.toFixed(6));
      setPendingCoords({ lat, lng });
      setMapOpen(true);
      moveMapTo(lat, lng, PINNED_MAP_ZOOM);
      void reverseGeocode(lat, lng, seq);
      return;
    }

    linkAbortRef.current?.abort();
    const ctrl = new AbortController();
    linkAbortRef.current = ctrl;
    setResolvingLink(true);
    try {
      const res = await fetch(
        `/api/maps?action=resolve_link&url=${encodeURIComponent(raw)}`,
        { cache: "no-store", signal: ctrl.signal }
      );
      const data = (await res.json()) as {
        ok?: boolean;
        lat?: number;
        lng?: number;
        street?: string;
        area?: string;
        city?: string;
        pincode?: string;
        fullAddress?: string;
        error?: string;
      };
      if (ctrl.signal.aborted || seq !== actionSeqRef.current) return;
      if (!res.ok || !data.ok || !hasValidCoords(data.lat, data.lng)) {
        setLinkError(
          data.error ||
            "Could not extract coordinates from that link. Search your area or move the map pin manually."
        );
        return;
      }
      const lat = Number(Number(data.lat).toFixed(6));
      const lng = Number(Number(data.lng).toFixed(6));
      setPendingCoords({ lat, lng });
      if (data.fullAddress || data.street) setDetectedAddress(data.fullAddress || data.street || "");
      if (data.area) setDetectedArea(data.area);
      if (data.city) setDetectedCity(data.city);
      if (data.pincode) setDetectedPincode(data.pincode);
      setMapOpen(true);
      moveMapTo(lat, lng, PINNED_MAP_ZOOM);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setLinkError("Could not read that link right now. Search your area or move the map manually.");
    } finally {
      if (!ctrl.signal.aborted) setResolvingLink(false);
    }
  };

  const handleConfirmLocation = () => {
    if (!pendingCoords || !hasValidCoords(pendingCoords.lat, pendingCoords.lng)) {
      setLocalError("Please search, use Current Location, or move the map pin to your shop first.");
      return;
    }

    const lat = Number(pendingCoords.lat.toFixed(6));
    const lng = Number(pendingCoords.lng.toFixed(6));
    const cur = valueRef.current;

    // Preserve any text the user already typed — ONLY fill empty fields!
    onChangeRef.current({
      lat,
      lng,
      locationConfirmed: true,
      mapsUrl: `https://www.google.com/maps?q=${lat},${lng}`,
      ...(!cur.area.trim() && detectedArea ? { area: detectedArea } : {}),
      ...(!cur.city.trim() && detectedCity ? { city: detectedCity } : {}),
      ...(!cur.pincode.trim() && detectedPincode ? { pincode: detectedPincode } : {}),
      ...(!cur.address.trim() && detectedAddress ? { address: detectedAddress } : {}),
    });
    setMapOpen(false);
    setLocalError(null);
  };

  const handleClearAll = () => {
    actionSeqRef.current += 1;
    setPendingCoords(null);
    setDetectedAddress("");
    setDetectedArea("");
    setDetectedCity("");
    setDetectedPincode("");
    setSearchText("");
    setLinkInput("");
    setGpsAccuracy(null);
    setLocalError(null);
    setLinkError(null);
    setMapOpen(false);
    onChangeRef.current({
      lat: null,
      lng: null,
      locationConfirmed: false,
      mapsUrl: "",
    });
  };

  const handleChangeLocation = () => {
    actionSeqRef.current += 1;
    setPendingCoords(null);
    setGpsAccuracy(null);
    setDetectedAddress("");
    setDetectedArea("");
    setDetectedCity("");
    setDetectedPincode("");
    setLinkInput("");
    setSearchText("");
    setLocalError(null);
    onChangeRef.current({
      lat: null,
      lng: null,
      locationConfirmed: false,
      mapsUrl: "",
    });
    setMapOpen(true);
  };

  const inputCls = isDark
    ? "w-full min-h-[46px] rounded-xl bg-[#061526] px-3.5 py-2.5 text-base sm:text-sm font-medium text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-cyan-400"
    : "w-full min-h-[46px] rounded-xl bg-white px-3.5 py-2.5 text-base sm:text-sm font-semibold text-[#0F2942] ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-[#C2410C]";
  const labelCls = isDark
    ? "block text-xs font-bold text-slate-300 mb-1"
    : "block text-xs sm:text-sm font-bold text-[#0F2942] mb-1";
  const cardCls = isDark
    ? "rounded-2xl bg-[#0A1929] p-4 ring-1 ring-white/10 space-y-3"
    : "rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs";

  const activeError = localError || error;

  return (
    <div id={containerId} className={cardCls}>
      {isConfirmed ? (
        <div
          className={`rounded-xl border p-4 space-y-2 ${
            isDark
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide ${
                  isDark ? "text-emerald-300" : "text-emerald-800"
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Shop Location Confirmed
              </p>
              <p
                className={`text-sm font-bold mt-1 ${
                  isDark ? "text-white" : "text-slate-900"
                }`}
              >
                {value.address ||
                  value.area ||
                  `${Number(value.lat).toFixed(5)}, ${Number(value.lng).toFixed(5)}`}
              </p>
              <p
                className={`font-mono text-xs mt-0.5 ${
                  isDark ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {Number(value.lat).toFixed(5)}, {Number(value.lng).toFixed(5)}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleChangeLocation}
                className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  isDark
                    ? "border-emerald-400/40 bg-white/10 text-emerald-200 hover:bg-white/20"
                    : "border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                Change
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  isDark
                    ? "border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                    : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                }`}
              >
                Clear
              </button>
            </div>
          </div>
          <a
            href={`https://www.google.com/maps?q=${Number(value.lat).toFixed(6)},${Number(value.lng).toFixed(6)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 text-xs font-bold underline ${
              isDark ? "text-cyan-300" : "text-blue-700"
            }`}
          >
            Verify on Google Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className={`text-sm font-extrabold ${isDark ? "text-white" : "text-[#0F2942]"}`}>
              Pin Exact Shop Location <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => void handleUseCurrentLocation()}
              disabled={isLocating}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              {isLocating ? "Detecting once..." : "Use Current Location"}
            </button>
          </div>

          {/* Search input (India-scoped Nominatim, 400ms debounce, no auto default) */}
          <div className="relative">
            <Search
              className={`absolute left-3 top-3.5 h-4 w-4 ${
                isDark ? "text-slate-400" : "text-slate-500"
              }`}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                // Cancel any pending GPS callback the moment the owner starts searching
                actionSeqRef.current += 1;
                setSearchText(e.target.value);
              }}
              placeholder="Search street, area, or landmark..."
              aria-label="Search street, area, or landmark"
              className={`${inputCls} pl-9 pr-9`}
            />
            {isSearching && (
              <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-slate-400" />
            )}
            {results.length > 0 && (
              <ul
                className={`absolute left-0 right-0 z-[1100] mt-1 max-h-56 overflow-y-auto rounded-xl border shadow-xl ${
                  isDark
                    ? "border-white/20 bg-[#061526] text-white"
                    : "border-slate-200 bg-white text-slate-800"
                }`}
              >
                {results.map((item) => (
                  <li key={item.place_id || item.display_name}>
                    <button
                      type="button"
                      onClick={() => handleSelectSearchResult(item)}
                      className={`w-full border-b px-3 py-2.5 text-left text-xs last:border-b-0 cursor-pointer ${
                        isDark
                          ? "border-white/10 hover:bg-white/10"
                          : "border-slate-100 hover:bg-blue-50"
                      }`}
                    >
                      {item.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!mapOpen && (
            <button
              type="button"
              onClick={() => setMapOpen(true)}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed py-2.5 text-xs font-extrabold cursor-pointer ${
                isDark
                  ? "border-white/25 text-slate-200 hover:bg-white/5"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <MapIcon className="h-4 w-4" />
              Select on Map
            </button>
          )}

          {/* Optional Google Maps Link paste */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Link2
                className={`absolute left-3 top-3.5 h-4 w-4 ${
                  isDark ? "text-slate-400" : "text-slate-500"
                }`}
              />
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Or paste Google Maps link (optional)"
                aria-label="Paste Google Maps link"
                className={`${inputCls} pl-9`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleResolveMapsLink()}
              disabled={resolvingLink}
              className={`inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold cursor-pointer disabled:opacity-60 shrink-0 ${
                isDark
                  ? "bg-white/10 text-cyan-200 hover:bg-white/20"
                  : "bg-[#0F2942] text-white hover:bg-[#1a3b5c]"
              }`}
            >
              {resolvingLink ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Reading...
                </>
              ) : (
                "Read Link"
              )}
            </button>
          </div>
          {linkError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              {linkError}
            </p>
          )}

          {activeError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-bold text-rose-800 ring-1 ring-rose-200 flex items-start gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-700" />
              <span>{activeError}</span>
            </div>
          )}

          {mapOpen && (
            <div className="space-y-3">
              <div
                className={`relative w-full overflow-hidden rounded-xl border border-slate-200 z-0 ${
                  compact ? "h-60" : "h-64 sm:h-72"
                }`}
              >
                <div
                  ref={mapContainerRef}
                  className="h-full w-full bg-[#E6F4F9]"
                  aria-label="Pan map to place pin on your shop"
                />

                {/* Fixed Swiggy-style center pin overlay */}
                <div className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] -translate-x-1/2 -translate-y-full">
                  <div className="flex flex-col items-center">
                    <span className="mb-1 rounded-full bg-[#0F2942] px-2 py-0.5 text-[10px] font-extrabold text-white shadow">
                      {pinLabel}
                    </span>
                    <div className="h-7 w-7 rounded-full border-2 border-white bg-orange-600 shadow-lg flex items-center justify-center">
                      <div className="h-2.5 w-2.5 rounded-full bg-white" />
                    </div>
                    <div className="h-3 w-0.5 bg-orange-600" />
                  </div>
                </div>

                <div className="pointer-events-none absolute bottom-2 left-2 z-[1000] rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Move map to place pin on your shop
                </div>
              </div>

              <div
                className={`rounded-xl p-3 text-xs ${
                  isDark ? "bg-[#061526] text-slate-200" : "bg-slate-50 text-slate-700"
                }`}
              >
                {pendingCoords ? (
                  <>
                    <p className={`font-bold ${isDark ? "text-white" : "text-slate-900"}`}>
                      {isReverseGeocoding
                        ? "Finding address..."
                        : detectedAddress ||
                          `${pendingCoords.lat.toFixed(5)}, ${pendingCoords.lng.toFixed(5)}`}
                    </p>
                    <p className="mt-1 font-mono text-[11px] opacity-80">
                      {pendingCoords.lat.toFixed(5)}, {pendingCoords.lng.toFixed(5)}
                      {gpsAccuracy ? ` • GPS accuracy ±${gpsAccuracy}m` : ""}
                    </p>
                  </>
                ) : (
                  <p className="opacity-80">
                    Zoom and move the map onto your shop, or click Use Current Location.
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!pendingCoords}
                onClick={handleConfirmLocation}
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
              >
                Confirm Location
              </button>
            </div>
          )}
        </div>
      )}

      {/* Decoupled manual address fields — NEVER overwritten once the owner types */}
      {showAddressFields && (
        <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-200/60">
          <div className="sm:col-span-2">
            <label className={labelCls}>Door No. / Shop Floor &amp; Street Address *</label>
            <input
              required
              value={value.address}
              onChange={(e) => onChangeRef.current({ address: e.target.value })}
              placeholder="e.g., 42, Sathy Road, Ground Floor"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Area / Locality *</label>
            <input
              required
              value={value.area}
              onChange={(e) => onChangeRef.current({ area: e.target.value })}
              placeholder="e.g., Ganapathy, Peelamedu, RS Puram"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Nearby Landmark (optional)</label>
            <input
              value={value.landmark}
              onChange={(e) => onChangeRef.current({ landmark: e.target.value })}
              placeholder="e.g., Opposite Bus Stop"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>City *</label>
            <input
              required
              value={value.city}
              onChange={(e) => onChangeRef.current({ city: e.target.value })}
              placeholder="Enter city"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>6-Digit Pincode *</label>
            <input
              required
              inputMode="numeric"
              maxLength={6}
              value={value.pincode}
              onChange={(e) =>
                onChangeRef.current({ pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })
              }
              placeholder="Enter 6-digit pincode"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
