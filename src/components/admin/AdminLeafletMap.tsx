"use client";

import { useEffect, useRef } from "react";
import { COIMBATORE_CENTER } from "@/lib/admin-types";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  color?: "emerald" | "amber" | "rose" | "cyan";
}

export function AdminLeafletMap({
  markers,
  height = 360,
}: {
  markers: MapMarker[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled) return;

      if (!document.getElementById("leaflet-css-link")) {
        const link = document.createElement("link");
        link.id = "leaflet-css-link";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current).setView(
        [COIMBATORE_CENTER.lat, COIMBATORE_CENTER.lng],
        13
      );
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const palette: Record<string, string> = {
        emerald: "#10B981",
        amber: "#F59E0B",
        rose: "#F43F5E",
        cyan: "#06B6D4",
      };

      for (const m of markers) {
        const color = palette[m.color || "cyan"] || "#06B6D4";
        L.circleMarker([m.lat, m.lng], {
          radius: 9,
          fillColor: color,
          color: "#FFFFFF",
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9,
        })
          .bindPopup(`<strong>${m.label}</strong>${m.sublabel ? `<br/>${m.sublabel}` : ""}`)
          .addTo(map);
      }

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  }, [markers]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full rounded-2xl overflow-hidden ring-1 ring-white/10 bg-[#061526]"
    />
  );
}
