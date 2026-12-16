"use client";

import { useState } from "react";
import { MapPin, Navigation, Search, Clock, X, Check } from "lucide-react";
import type { MarketplaceShop } from "@/lib/marketplace-types";
import { calculateEtaAndFee } from "@/lib/marketplace-types";

export interface SelectedLocation {
  label: string;
  address: string;
  lat: number;
  lng: number;
  slot: "Express Delivery" | "Morning Catch (6–9 AM)" | "Evening Catch (5–8 PM)";
}

const PRESET_NEIGHBORHOODS: Omit<SelectedLocation, "slot">[] = [
  {
    label: "Besant Nagar",
    address: "3rd Avenue, Besant Nagar, Chennai 600090",
    lat: 13.0012,
    lng: 80.2681,
  },
  {
    label: "Adyar",
    address: "Gandhi Nagar 2nd Main Rd, Adyar, Chennai 600020",
    lat: 13.0068,
    lng: 80.2564,
  },
  {
    label: "Thiruvanmiyur",
    address: "Kalakshetra Colony, Thiruvanmiyur, Chennai 600041",
    lat: 12.9876,
    lng: 80.2598,
  },
  {
    label: "Mylapore",
    address: "Luz Church Road, Mylapore, Chennai 600004",
    lat: 13.0342,
    lng: 80.2672,
  },
  {
    label: "Velachery",
    address: "100 Feet Bypass Rd, Velachery, Chennai 600042",
    lat: 12.9784,
    lng: 80.2216,
  },
];

// Bounds for interactive Chennai coastal map simulator
const LAT_MIN = 12.965;
const LAT_MAX = 13.05;
const LNG_MIN = 80.205;
const LNG_MAX = 80.285;

export function LocationPickerModal({
  open,
  onClose,
  location,
  onSelect,
  shops,
}: {
  open: boolean;
  onClose: () => void;
  location: SelectedLocation;
  onSelect: (loc: SelectedLocation) => void;
  shops: MarketplaceShop[];
}) {
  const [draft, setDraft] = useState<SelectedLocation>(location);
  const [searchText, setSearchText] = useState("");

  if (!open) return null;

  const pinX = Math.min(94, Math.max(6, ((draft.lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 100));
  const pinY = Math.min(92, Math.max(8, (1 - (draft.lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 100));

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ry = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const lng = Number((LNG_MIN + rx * (LNG_MAX - LNG_MIN)).toFixed(4));
    const lat = Number((LAT_MAX - ry * (LAT_MAX - LAT_MIN)).toFixed(4));
    setDraft((prev) => ({
      ...prev,
      lat,
      lng,
      label: "Custom Map Pin",
      address: `Pinned location (${lat.toFixed(4)}, ${lng.toFixed(4)}), Chennai`,
    }));
  };

  const filteredPresets = PRESET_NEIGHBORHOODS.filter(
    (p) =>
      p.label.toLowerCase().includes(searchText.toLowerCase()) ||
      p.address.toLowerCase().includes(searchText.toLowerCase())
  );

  const primaryShop = shops[0];
  const previewEta = primaryShop
    ? calculateEtaAndFee(primaryShop, draft.lat, draft.lng)
    : { distanceKm: 2.1, etaMins: 24, deliveryFee: 34 };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Google Maps Location & ETA Picker"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 max-h-[90dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019]/15 text-[#FC8019]">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F2942]">
                Choose Delivery Location
              </h2>
              <p className="text-xs text-slate-500">
                Google Maps ETA &amp; Distance Matrix (Live Simulator)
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

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search neighborhood (Besant Nagar, Adyar, Mylapore, Velachery)..."
              className="w-full rounded-2xl bg-slate-50 pl-10 pr-4 py-2.5 text-sm text-[#0F2942] ring-1 ring-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FC8019]"
            />
          </div>

          {/* Interactive Clickable Map Canvas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Tap anywhere on the map to drop your delivery pin</span>
              <span className="font-mono text-[#0F2942]">
                {draft.lat.toFixed(4)}, {draft.lng.toFixed(4)}
              </span>
            </div>
            <div
              onClick={handleMapClick}
              className="relative h-52 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#E6F4F9] via-[#EEF7FA] to-[#D8EEF7] ring-1 ring-slate-200 cursor-crosshair select-none"
            >
              {/* Stylized Map Grid & Coastline */}
              <svg viewBox="0 0 600 220" className="h-full w-full" aria-hidden="true">
                <path
                  d="M0 45 H600 M0 110 H600 M0 175 H600 M120 0 V220 M260 0 V220 M400 0 V220 M520 0 V220"
                  stroke="#CBD5E1"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <path
                  d="M490 0 C505 70, 520 140, 540 220 L600 220 L600 0 Z"
                  fill="#BAE6FD"
                  opacity="0.7"
                />
                <text x="530" y="115" fill="#0369A1" fontSize="11" fontWeight="700">
                  Bay of
                </text>
                <text x="526" y="130" fill="#0369A1" fontSize="11" fontWeight="700">
                  Bengal
                </text>
              </svg>

              {/* Shop Pins */}
              {shops.map((s) => {
                const sx = Math.min(92, Math.max(8, ((s.lng - LNG_MIN) / (LNG_MAX - LNG_MIN)) * 100));
                const sy = Math.min(
                  90,
                  Math.max(10, (1 - (s.lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * 100)
                );
                return (
                  <div
                    key={s.id}
                    style={{ left: `${sx}%`, top: `${sy}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <span className="rounded-full bg-[#0F2942] px-2 py-0.5 text-[9px] font-bold text-white shadow">
                      {s.name.split(" ")[0]}
                    </span>
                  </div>
                );
              })}

              {/* Customer Pin */}
              <div
                style={{ left: `${pinX}%`, top: `${pinY}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-full transition-all duration-150"
              >
                <div className="flex flex-col items-center">
                  <span className="rounded-full bg-[#FC8019] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-md">
                    Deliver Here
                  </span>
                  <MapPin className="h-6 w-6 fill-[#FC8019] text-white drop-shadow" />
                </div>
              </div>
            </div>
          </div>

          {/* Detected ETA Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <div className="flex items-center gap-3">
              <Navigation className="h-5 w-5 text-[#16A34A]" />
              <div>
                <p className="text-sm font-bold text-[#0F2942]">
                  Detected ETA: {previewEta.etaMins} mins via fastest route
                </p>
                <p className="text-xs text-slate-600">
                  {previewEta.distanceKm} km from nearest shop • Est. delivery ₹{previewEta.deliveryFee}
                </p>
              </div>
            </div>
          </div>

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
          <div className="grid gap-2 sm:grid-cols-2">
            {filteredPresets.map((preset) => {
              const selected = draft.label === preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      ...preset,
                    }))
                  }
                  className={`flex items-start justify-between rounded-2xl p-3 text-left ring-1 transition-all cursor-pointer ${
                    selected
                      ? "bg-[#FC8019]/8 ring-[#FC8019]"
                      : "bg-white ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#0F2942]">{preset.label}</p>
                    <p className="text-[11px] text-slate-500">{preset.address}</p>
                  </div>
                  {selected && <Check className="h-4 w-4 text-[#FC8019] shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 flex justify-end gap-3">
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
              onSelect(draft);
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
