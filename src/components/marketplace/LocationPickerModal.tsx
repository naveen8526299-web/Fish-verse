"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  MapPin,
  Navigation,
  Search,
  Clock,
  X,
  Check,
  LocateFixed,
  Link2,
  BookmarkCheck,
  Trash2,
  AlertTriangle,
  Home,
  Briefcase,
} from "lucide-react";
import type { CustomerSavedAddress, MarketplaceShop } from "@/lib/marketplace-types";
import {
  calculateEtaAndFee,
  parseGoogleMapsCoords,
} from "@/lib/marketplace-types";
import { InteractivePinMap } from "./InteractivePinMap";
import { getOneTimeCurrentLocation } from "@/lib/browser-gps";

export interface SelectedLocation {
  label: string;
  address: string;
  houseNo?: string;
  street?: string;
  landmark?: string;
  area?: string;
  pincode?: string;
  instructions?: string;
  addressLabel?: "Home" | "Work" | "Other";
  lat: number;
  lng: number;
  mapsUrl?: string;
  slot: "Express Delivery" | "Morning Catch (6–9 AM)" | "Evening Catch (5–8 PM)";
}

const PRESET_NEIGHBORHOODS: Omit<SelectedLocation, "slot">[] = [
  {
    label: "Gandhipuram",
    area: "Gandhipuram, Coimbatore",
    pincode: "641012",
    street: "Cross Cut Road, Gandhipuram, Coimbatore",
    address: "Gandhipuram, Coimbatore, Tamil Nadu 641012",
    addressLabel: "Home",
    lat: 11.01827,
    lng: 76.96777,
    mapsUrl: "https://maps.google.com/?q=11.01827,76.96777",
  },
  {
    label: "RS Puram",
    area: "RS Puram, Coimbatore",
    pincode: "641002",
    street: "DB Road, RS Puram, Coimbatore",
    address: "RS Puram, Coimbatore 641002",
    addressLabel: "Home",
    lat: 11.0082,
    lng: 76.9496,
    mapsUrl: "https://maps.google.com/?q=11.0082,76.9496",
  },
  {
    label: "Peelamedu",
    area: "Peelamedu, Coimbatore",
    pincode: "641004",
    street: "Avinashi Road, Peelamedu, Coimbatore",
    address: "Peelamedu, Coimbatore 641004",
    addressLabel: "Work",
    lat: 11.0289,
    lng: 77.0029,
    mapsUrl: "https://maps.google.com/?q=11.0289,77.0029",
  },
  {
    label: "Saibaba Colony",
    area: "Saibaba Colony, Coimbatore",
    pincode: "641011",
    street: "NSR Road, Saibaba Colony, Coimbatore",
    address: "Saibaba Colony, Coimbatore 641011",
    addressLabel: "Home",
    lat: 11.0273,
    lng: 76.9465,
    mapsUrl: "https://maps.google.com/?q=11.0273,76.9465",
  },
  {
    label: "Singanallur",
    area: "Singanallur, Coimbatore",
    pincode: "641005",
    street: "Trichy Road, Singanallur, Coimbatore",
    address: "Singanallur, Coimbatore 641005",
    addressLabel: "Home",
    lat: 10.9999,
    lng: 77.0287,
    mapsUrl: "https://maps.google.com/?q=10.9999,77.0287",
  },
];

async function reverseGeocode(lat: number, lng: number): Promise<{ street: string; city: string } | null> {
  try {
    const res = await fetch(
      `/api/maps?action=reverse_geocode&lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      result?: { street?: string; city?: string } | null;
    };
    if (data.result?.street) {
      return { street: data.result.street, city: data.result.city || "" };
    }
    return null;
  } catch {
    return null;
  }
}

export function LocationPickerModal({
  open,
  onClose,
  location,
  onSelect,
  shops,
  savedAddresses = [],
  customerPhone = "",
  onAddressesUpdated,
}: {
  open: boolean;
  onClose: () => void;
  location: SelectedLocation;
  onSelect: (loc: SelectedLocation) => void;
  shops: MarketplaceShop[];
  savedAddresses?: CustomerSavedAddress[];
  customerPhone?: string;
  onAddressesUpdated?: (addrs: CustomerSavedAddress[]) => void;
}) {
  const [draft, setDraft] = useState<SelectedLocation>(location);
  const [houseNo, setHouseNo] = useState(location.houseNo || "");
  const [street, setStreet] = useState(location.street || "");
  const [landmark, setLandmark] = useState(location.landmark || "");
  const cleanInitialLabel =
    location.label && location.label !== "Choose your location" ? location.label : "";
  const [area, setArea] = useState(location.area || cleanInitialLabel);
  const [pincode, setPincode] = useState(location.pincode || "");
  const [instructions, setInstructions] = useState(location.instructions || "");
  const [addressLabel, setAddressLabel] = useState<"Home" | "Work" | "Other">(
    location.addressLabel || "Home"
  );
  const [mapsLinkInput, setMapsLinkInput] = useState(location.mapsUrl || "");
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [locating, setLocating] = useState(false);
  const [locationBlockedReason, setLocationBlockedReason] = useState<"denied" | "unavailable" | null>(null);
  const [searching, setSearching] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!open) return null;

  const updateCoords = async (lat: number, lng: number, explicitUrl?: string) => {
    const mapsUrl = explicitUrl || `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
    setDraft((prev) => ({ ...prev, lat, lng, mapsUrl, label: area || addressLabel }));
    setMapsLinkInput(mapsUrl);
    const rev = await reverseGeocode(lat, lng);
    if (rev) {
      const detectedArea = rev.street.split(",")[0]?.trim() || rev.city;
      setStreet((prev) => prev || `${rev.street}, ${rev.city}`);
      setArea((prev) => prev || detectedArea);
      setDraft((prev) => ({
        ...prev,
        lat,
        lng,
        mapsUrl,
        label: detectedArea || addressLabel,
        area: detectedArea,
      }));
    }
  };

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setLocationBlockedReason(null);
    const gps = await getOneTimeCurrentLocation();
    if (!gps.ok) {
      setLocating(false);
      setLocationBlockedReason(gps.code === "denied" ? "denied" : "unavailable");
      toast.info(gps.message);
      return;
    }
    await updateCoords(gps.lat, gps.lng);
    setLocating(false);
    toast.success("Map pin updated from your live location! Confirm address below.");
  };

  const handleSearchAddress = async () => {
    const q = searchText.trim();
    if (!q) return;
    setSearching(true);
    try {
      const res = await fetch(
        `/api/maps?action=autocomplete&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            fullAddress: string;
            lat?: number;
            lng?: number;
          }>;
        };
        const mapped = (data.results || [])
          .filter((r) => typeof r.lat === "number" && typeof r.lng === "number")
          .map((r) => ({
            display_name: r.fullAddress,
            lat: String(r.lat),
            lon: String(r.lng),
          }));
        setSearchResults(mapped);
      }
    } catch {
      // Fall back to preset filter only
    } finally {
      setSearching(false);
    }
  };

  const handleParseMapsLink = (val: string) => {
    setMapsLinkInput(val);
    const parsed = parseGoogleMapsCoords(val);
    if (parsed) {
      updateCoords(parsed.lat, parsed.lng, parsed.mapsUrl);
      toast.success("Extracted pin coordinates from Google Maps link!");
    }
  };

  const buildCompleteLocation = (): SelectedLocation | null => {
    const cleanPin = pincode.replace(/\D/g, "").slice(0, 6);
    if (!houseNo.trim() || !street.trim() || !landmark.trim() || !area.trim()) {
      toast.error("Please enter House/Flat No., Street, Landmark, and Area.");
      return null;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      toast.error("Please enter a valid 6-digit Pincode.");
      return null;
    }
    const fullAddress = `${houseNo.trim()}, ${street.trim()}, ${area.trim()} - ${cleanPin} (Near ${landmark.trim()})`;
    const mapsUrl =
      mapsLinkInput.trim() || `https://maps.google.com/?q=${draft.lat.toFixed(6)},${draft.lng.toFixed(6)}`;
    return {
      ...draft,
      label: area.trim(),
      address: fullAddress,
      houseNo: houseNo.trim(),
      street: street.trim(),
      landmark: landmark.trim(),
      area: area.trim(),
      pincode: cleanPin,
      instructions: instructions.trim() || undefined,
      addressLabel,
      mapsUrl,
    };
  };

  const handleSaveAddress = async () => {
    const built = buildCompleteLocation();
    if (!built) return;
    setSavingAddr(true);
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_address",
          id: editingId,
          customerPhone,
          label: addressLabel,
          houseNo: built.houseNo,
          street: built.street,
          landmark: built.landmark,
          area: built.area,
          pincode: built.pincode,
          instructions: built.instructions,
          lat: built.lat,
          lng: built.lng,
          mapsUrl: built.mapsUrl,
          isDefault: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save address.");
        return;
      }
      onAddressesUpdated?.(data.addresses || []);
      setEditingId(null);
      toast.success(`Saved "${addressLabel}" delivery address!`);
    } catch {
      toast.error("Network error saving address.");
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      const res = await fetch("/api/marketplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_address", addressId }),
      });
      const data = await res.json();
      if (res.ok) {
        onAddressesUpdated?.(data.addresses || []);
        toast.success("Address deleted.");
      }
    } catch {
      toast.error("Could not remove address.");
    }
  };

  const hasDraftPin =
    Number.isFinite(draft.lat) &&
    Number.isFinite(draft.lng) &&
    !(draft.lat === 0 && draft.lng === 0);
  const primaryShop = shops[0];
  const previewEta =
    hasDraftPin && primaryShop
      ? calculateEtaAndFee(primaryShop, draft.lat, draft.lng)
      : { distanceKm: 0, etaMins: 0, deliveryFee: 0, outOfZone: false, freeDeliveryApplied: false };

  const filteredPresets = PRESET_NEIGHBORHOODS.filter(
    (p) =>
      p.label.toLowerCase().includes(searchText.toLowerCase()) ||
      p.address.toLowerCase().includes(searchText.toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Set Delivery Location"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/65 sm:p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[92dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019]/15 text-[#FC8019]">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Set Delivery Location
              </h2>
              <p className="text-xs text-slate-500">
                Drop pin on OpenStreetMap or paste Google Maps link for live shop distance &amp; ETA
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close location modal"
            onClick={onClose}
            className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* GPS + Search Row */}
          <div className="grid gap-2.5 sm:grid-cols-[1fr_auto]">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearchAddress()}
                  placeholder="Search area, street or pincode (e.g. Gandhipuram, RS Puram)..."
                  className="w-full rounded-2xl bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
                />
              </div>
              <button
                type="button"
                onClick={handleSearchAddress}
                disabled={searching}
                className="rounded-2xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer"
              >
                {searching ? "..." : "Find"}
              </button>
            </div>

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#FC8019]/10 px-4 py-2.5 text-xs font-bold text-[#C2410C] ring-1 ring-[#FC8019]/30 hover:bg-[#FC8019]/15 cursor-pointer"
            >
              <LocateFixed className="h-4 w-4" />
              {locating ? "Detecting GPS..." : "Use my current location"}
            </button>
          </div>

          {locationBlockedReason && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-950 space-y-1.5">
              <p className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-[#C2410C] shrink-0" />
                {locationBlockedReason === "denied"
                  ? "Location permission is blocked in your browser"
                  : "Could not auto-detect your GPS location"}
              </p>
              <p className="text-[11px] leading-relaxed">
                Search your area above or pick a zone below to continue browsing — or turn Location back on:
              </p>
              <ul className="list-disc list-inside text-[11px] space-y-0.5 text-amber-900">
                <li>
                  <strong>Android Chrome:</strong> Tap the Tune/Lock icon in the address bar →{" "}
                  <strong>Permissions</strong> → <strong>Location → Allow</strong>.
                </li>
                <li>
                  <strong>iPhone Safari:</strong> Open <strong>Settings → Privacy &amp; Security → Location Services → Safari Websites</strong> → select <strong>While Using the App</strong>.
                </li>
              </ul>
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="rounded-2xl bg-slate-50 p-2 ring-1 ring-slate-200 space-y-1">
              {searchResults.map((res, idx) => (
                <button
                  key={`${res.lat}-${idx}`}
                  type="button"
                  onClick={() => {
                    updateCoords(Number(res.lat), Number(res.lon));
                    setStreet(res.display_name.split(",").slice(0, 3).join(", "));
                    setSearchResults([]);
                  }}
                  className="w-full text-left rounded-xl px-3 py-2 text-xs text-[#0F2942] hover:bg-white cursor-pointer"
                >
                  {res.display_name}
                </button>
              ))}
            </div>
          )}

          {/* Google Maps Link Paste */}
          <div className="relative">
            <Link2 className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={mapsLinkInput}
              onChange={(e) => handleParseMapsLink(e.target.value)}
              placeholder="Optional: Paste Google Maps location link (parses @lat,lng pin automatically)..."
              className="w-full rounded-2xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
            />
          </div>

          {/* Interactive Leaflet Map */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Drag the orange pin or tap anywhere on the map</span>
              <span className="font-mono text-[#0F2942]">
                {hasDraftPin ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}` : "No pin selected yet"}
              </span>
            </div>
            <InteractivePinMap
              lat={hasDraftPin ? draft.lat : primaryShop?.lat ?? 11.0}
              lng={hasDraftPin ? draft.lng : primaryShop?.lng ?? 76.98}
              pinSet={hasDraftPin}
              pinLabel="Deliver Here"
              shops={shops}
              onChange={(newLat, newLng) => updateCoords(newLat, newLng)}
            />
          </div>

          {/* Live ETA + Radius Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ring-1 ${
              !hasDraftPin
                ? "bg-slate-50 ring-slate-200"
                : previewEta.outOfZone
                ? "bg-rose-50 ring-rose-200"
                : "bg-emerald-50 ring-emerald-200"
            }`}
          >
            <div className="flex items-center gap-3">
              {!hasDraftPin ? (
                <MapPin className="h-5 w-5 text-[#205651] shrink-0" />
              ) : previewEta.outOfZone ? (
                <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
              ) : (
                <Navigation className="h-5 w-5 text-[#16A34A] shrink-0" />
              )}
              <div>
                <p className="text-sm font-bold text-[#0F2942]">
                  {!hasDraftPin
                    ? "Choose a zone, tap GPS, or drop a map pin"
                    : previewEta.outOfZone
                    ? `Outside ${primaryShop?.name ?? "Shop"} delivery zone (${previewEta.distanceKm} km)`
                    : `Detected ETA: ${previewEta.etaMins} mins • ${previewEta.distanceKm} km`}
                </p>
                <p className="text-xs text-slate-600">
                  {!hasDraftPin
                    ? "Exact shop distance, ETA, and delivery fee appear after selecting your location."
                    : primaryShop
                    ? `Radius: ${primaryShop.maxDeliveryRadiusKm} km • Base ₹${primaryShop.deliveryBaseFee} + ₹${primaryShop.deliveryPerKmFee}/km • Free above ₹${primaryShop.freeDeliveryMinBill}`
                    : `Est. delivery ₹${previewEta.deliveryFee}`}
                </p>
              </div>
            </div>
          </div>

          {/* Swiggy-Style Detailed Address Form */}
          <div className="rounded-2xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                Complete Address Details (Required)
              </p>
              <div className="flex items-center gap-1.5">
                {(["Home", "Work", "Other"] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setAddressLabel(tag)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                      addressLabel === tag
                        ? "bg-[#FC8019] text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {tag === "Home" && <Home className="h-3 w-3" />}
                    {tag === "Work" && <Briefcase className="h-3 w-3" />}
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={houseNo}
                onChange={(e) => setHouseNo(e.target.value)}
                placeholder="House / Flat / Door No. *"
                required
                className="rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
              <input
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Nearby Landmark * (e.g. Opp. Water Tank)"
                required
                className="rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
            </div>

            <input
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street / Building *"
              required
              className="w-full rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
            />

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Area / Locality * (e.g. Gandhipuram)"
                required
                className="rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6-Digit Pincode * (e.g. 641012)"
                inputMode="numeric"
                maxLength={6}
                required
                className="rounded-xl bg-white px-3.5 py-2.5 text-xs font-mono text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Delivery Instructions (e.g. Call at gate, Leave with security)"
                className="flex-1 rounded-xl bg-white px-3.5 py-2.5 text-xs text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
              />
              {editingId && (
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 cursor-pointer shrink-0"
                >
                  + Save as New
                </button>
              )}
              <button
                type="button"
                disabled={savingAddr}
                onClick={handleSaveAddress}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F2942] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#193b5c] cursor-pointer shrink-0"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                {savingAddr ? "Saving..." : editingId ? "Update Address" : "Save Address"}
              </button>
            </div>
          </div>

          {/* Saved Addresses */}
          {savedAddresses.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Saved Addresses ({savedAddresses.length})
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {savedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="flex items-start justify-between gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200 hover:ring-[#FC8019]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setHouseNo(addr.houseNo);
                        setStreet(addr.street);
                        setLandmark(addr.landmark);
                        setArea(addr.area || addr.street.split(",")[0] || "");
                        setPincode(addr.pincode || "");
                        setInstructions(addr.instructions || "");
                        setAddressLabel(addr.label);
                        setMapsLinkInput(addr.mapsUrl);
                        setEditingId(addr.id);
                        setDraft((prev) => ({
                          ...prev,
                          lat: addr.lat,
                          lng: addr.lng,
                          label: addr.area || addr.street.split(",")[0] || addr.label,
                          address: addr.fullAddress,
                          houseNo: addr.houseNo,
                          street: addr.street,
                          landmark: addr.landmark,
                          area: addr.area,
                          pincode: addr.pincode,
                          instructions: addr.instructions,
                          addressLabel: addr.label,
                          mapsUrl: addr.mapsUrl,
                        }));
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="inline-block rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#FC8019]">
                        {addr.label}
                      </span>
                      <p className="mt-1 text-xs font-bold text-[#0F2942] truncate">
                        {addr.houseNo}, {addr.street}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Near {addr.landmark}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete saved address"
                      onClick={() => handleDeleteAddress(addr.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Delivery Slot */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#FC8019]" /> Preferred Delivery Slot
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  "Express Delivery",
                  "Morning Catch (6–9 AM)",
                  "Evening Catch (5–8 PM)",
                ] as const
              ).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, slot }))}
                  className={`rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    draft.slot === slot
                      ? "bg-[#0F2942] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Neighborhoods */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Quick Coimbatore Catch Zones
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredPresets.map((preset) => {
                const selected = draft.lat === preset.lat && draft.lng === preset.lng;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setStreet(preset.street || "");
                      setArea(preset.area || preset.label);
                      setPincode(preset.pincode || "");
                      setAddressLabel(preset.addressLabel || "Home");
                      setMapsLinkInput(preset.mapsUrl || "");
                      setDraft((prev) => ({
                        ...prev,
                        ...preset,
                      }));
                    }}
                    className={`flex items-start justify-between rounded-2xl p-3 text-left ring-1 transition-all cursor-pointer ${
                      selected
                        ? "bg-[#FC8019]/8 ring-[#FC8019]"
                        : "bg-white ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[#0F2942]">{preset.label}</p>
                      <p className="text-[11px] text-slate-500">{preset.street}</p>
                    </div>
                    {selected && <Check className="h-4 w-4 text-[#FC8019] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-5 sm:px-6 py-4 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              const built = buildCompleteLocation();
              if (!built) return;
              onSelect(built);
              onClose();
            }}
            className="rounded-xl bg-[#FC8019] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#e8700d] cursor-pointer"
          >
            Confirm Location &amp; ETA
          </button>
        </div>
      </div>
    </div>
  );
}
