"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MarketplaceShop } from "@/lib/marketplace-types";

interface InteractivePinMapProps {
  lat: number;
  lng: number;
  pinLabel?: string;
  heightClass?: string;
  shops?: MarketplaceShop[];
  radiusKm?: number;
  pinSet?: boolean;
  zoom?: number;
  onChange: (lat: number, lng: number) => void;
}

interface GoogleMapsGlobal {
  maps?: {
    Map: new (
      el: HTMLElement,
      opts: Record<string, unknown>
    ) => {
      panTo: (pos: { lat: number; lng: number }) => void;
      setZoom?: (zoom: number) => void;
      addListener: (
        event: string,
        cb: (e: { latLng?: { lat: () => number; lng: () => number } }) => void
      ) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      setPosition: (pos: { lat: number; lng: number }) => void;
      getPosition: () => { lat: () => number; lng: () => number } | null;
      addListener: (event: string, cb: () => void) => void;
      setMap: (map: unknown) => void;
    };
    Circle: new (opts: Record<string, unknown>) => {
      setCenter: (pos: { lat: number; lng: number }) => void;
      setRadius: (r: number) => void;
      setMap: (map: unknown) => void;
    };
  };
}

function getClientGoogleMapsKey(): string {
  return (
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    ""
  ).trim();
}

async function loadGoogleMapsJs(apiKey: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { google?: GoogleMapsGlobal };
  if (w.google?.maps?.Map) return true;

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-fv-gmaps="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(w.google?.maps?.Map)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.dataset.fvGmaps = "true";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&libraries=places`;
    script.async = true;
    script.onload = () => resolve(Boolean(w.google?.maps?.Map));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

/**
 * Interactive Draggable Pin Map.
 * Uses live Google Maps JS SDK when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set,
 * and falls back smoothly to Leaflet + OpenStreetMap when unconfigured.
 */
export function InteractivePinMap({
  lat,
  lng,
  pinLabel = "Deliver Here",
  heightClass = "h-56",
  shops = [],
  radiusKm,
  pinSet = true,
  zoom = 14,
  onChange,
}: InteractivePinMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkerRef = useRef<L.Marker | null>(null);
  const leafletCircleRef = useRef<L.Circle | null>(null);

  const gMapsApiRef = useRef<NonNullable<GoogleMapsGlobal["maps"]> | null>(null);
  const gMapRef = useRef<InstanceType<NonNullable<GoogleMapsGlobal["maps"]>["Map"]> | null>(null);
  const gMarkerRef = useRef<InstanceType<NonNullable<GoogleMapsGlobal["maps"]>["Marker"]> | null>(
    null
  );
  const gCircleRef = useRef<InstanceType<NonNullable<GoogleMapsGlobal["maps"]>["Circle"]> | null>(
    null
  );

  const onChangeRef = useRef(onChange);
  const pinLabelRef = useRef(pinLabel);
  const googleKey = getClientGoogleMapsKey();

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    pinLabelRef.current = pinLabel;
  }, [pinLabel]);

  useEffect(() => {
    let active = true;
    const el = containerRef.current;
    if (!el) return;

    (async () => {
      if (googleKey) {
        const gOk = await loadGoogleMapsJs(googleKey);
        const w = window as unknown as { google?: GoogleMapsGlobal };
        if (active && gOk && w.google?.maps) {
          const mapsApi = w.google.maps;
          gMapsApiRef.current = mapsApi;
          const map = new mapsApi.Map(el, {
            center: { lat, lng },
            zoom,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: false,
            gestureHandling: "cooperative",
          });
          const createGMarker = (pos: { lat: number; lng: number }) => {
            const m = new mapsApi.Marker({
              position: pos,
              map,
              draggable: true,
              title: pinLabelRef.current,
            });
            m.addListener("dragend", () => {
              const p = m.getPosition();
              if (p) {
                onChangeRef.current(
                  Number(p.lat().toFixed(6)),
                  Number(p.lng().toFixed(6))
                );
              }
            });
            return m;
          };
          if (pinSet) {
            gMarkerRef.current = createGMarker({ lat, lng });
            if (radiusKm && radiusKm > 0) {
              gCircleRef.current = new mapsApi.Circle({
                map,
                center: { lat, lng },
                radius: radiusKm * 1000,
                strokeColor: "#FC8019",
                strokeWeight: 1.5,
                fillColor: "#FC8019",
                fillOpacity: 0.1,
              });
            }
          }
          map.addListener("click", (e) => {
            if (e.latLng) {
              const next = {
                lat: Number(e.latLng.lat().toFixed(6)),
                lng: Number(e.latLng.lng().toFixed(6)),
              };
              if (!gMarkerRef.current) {
                gMarkerRef.current = createGMarker(next);
              } else {
                gMarkerRef.current.setPosition(next);
              }
              onChangeRef.current(next.lat, next.lng);
            }
          });
          shops.forEach((shop) => {
            new mapsApi.Marker({
              position: { lat: shop.lat, lng: shop.lng },
              map,
              title: shop.name,
              label: shop.name.slice(0, 1),
            });
          });
          gMapRef.current = map;
          return;
        }
      }

      const leaflet = (await import("leaflet")).default;
      if (!active || !el) return;
      leafletRef.current = leaflet;

      const map = leaflet.map(el, {
        center: [lat, lng],
        zoom,
        zoomControl: true,
        attributionControl: false,
        scrollWheelZoom: false,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        })
        .addTo(map);

      const makeMainIcon = () =>
        leaflet.divIcon({
          className: "fv-map-pin",
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <span style="background:#FC8019;color:#fff;font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.22);margin-bottom:2px;">${pinLabelRef.current}</span>
            <span style="width:18px;height:18px;border-radius:999px;background:#FC8019;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);"></span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

      const createLeafletMarker = (targetLat: number, targetLng: number) => {
        const m = leaflet.marker([targetLat, targetLng], {
          icon: makeMainIcon(),
          draggable: true,
        }).addTo(map);
        m.on("dragend", () => {
          const pos = m.getLatLng();
          onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
        return m;
      };

      if (pinSet) {
        leafletMarkerRef.current = createLeafletMarker(lat, lng);
        if (radiusKm && radiusKm > 0) {
          leafletCircleRef.current = leaflet
            .circle([lat, lng], {
              radius: radiusKm * 1000,
              color: "#FC8019",
              weight: 1.5,
              fillColor: "#FC8019",
              fillOpacity: 0.08,
            })
            .addTo(map);
        }
      }

      map.on("click", (e: L.LeafletMouseEvent) => {
        if (!leafletMarkerRef.current) {
          leafletMarkerRef.current = createLeafletMarker(e.latlng.lat, e.latlng.lng);
        } else {
          leafletMarkerRef.current.setLatLng(e.latlng);
        }
        onChangeRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });

      shops.forEach((shop) => {
        const shopIcon = leaflet.divIcon({
          className: "fv-shop-pin",
          html: `<div style="transform:translate(-50%,-50%);background:#0F2942;color:#fff;font-size:9px;font-weight:800;padding:2px 7px;border-radius:999px;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${shop.name.split(" ")[0]}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        leaflet.marker([shop.lat, shop.lng], { icon: shopIcon, interactive: false }).addTo(map);
      });

      leafletMapRef.current = map;
    })();

    return () => {
      active = false;
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletMarkerRef.current = null;
        leafletCircleRef.current = null;
        leafletRef.current = null;
      }
      gMapRef.current = null;
      gMarkerRef.current = null;
      gCircleRef.current = null;
      gMapsApiRef.current = null;
    };
    // Initialize map once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gMapRef.current && gMapsApiRef.current) {
      const mapsApi = gMapsApiRef.current;
      if (pinSet) {
        if (!gMarkerRef.current) {
          const m = new mapsApi.Marker({
            position: { lat, lng },
            map: gMapRef.current,
            draggable: true,
            title: pinLabelRef.current,
          });
          m.addListener("dragend", () => {
            const p = m.getPosition();
            if (p) {
              onChangeRef.current(
                Number(p.lat().toFixed(6)),
                Number(p.lng().toFixed(6))
              );
            }
          });
          gMarkerRef.current = m;
          gMapRef.current.panTo({ lat, lng });
          gMapRef.current.setZoom?.(zoom);
        } else {
          const p = gMarkerRef.current.getPosition();
          if (!p || Math.abs(p.lat() - lat) > 0.00005 || Math.abs(p.lng() - lng) > 0.00005) {
            gMarkerRef.current.setPosition({ lat, lng });
            gMapRef.current.panTo({ lat, lng });
            gMapRef.current.setZoom?.(zoom);
          }
        }
        if (radiusKm && radiusKm > 0) {
          if (!gCircleRef.current) {
            gCircleRef.current = new mapsApi.Circle({
              map: gMapRef.current,
              center: { lat, lng },
              radius: radiusKm * 1000,
              strokeColor: "#FC8019",
              strokeWeight: 1.5,
              fillColor: "#FC8019",
              fillOpacity: 0.1,
            });
          } else {
            gCircleRef.current.setCenter({ lat, lng });
            gCircleRef.current.setRadius(radiusKm * 1000);
          }
        }
      } else if (gMarkerRef.current) {
        gMarkerRef.current.setMap(null);
        gMarkerRef.current = null;
        gCircleRef.current?.setMap(null);
        gCircleRef.current = null;
      }
      return;
    }

    const map = leafletMapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;

    if (pinSet) {
      if (!leafletMarkerRef.current) {
        const icon = leaflet.divIcon({
          className: "fv-map-pin",
          html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
            <span style="background:#FC8019;color:#fff;font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.22);margin-bottom:2px;">${pinLabelRef.current}</span>
            <span style="width:18px;height:18px;border-radius:999px;background:#FC8019;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);"></span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const m = leaflet.marker([lat, lng], { icon, draggable: true }).addTo(map);
        m.on("dragend", () => {
          const pos = m.getLatLng();
          onChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
        leafletMarkerRef.current = m;
        map.setView([lat, lng], zoom, { animate: true });
      } else {
        const current = leafletMarkerRef.current.getLatLng();
        if (Math.abs(current.lat - lat) > 0.00005 || Math.abs(current.lng - lng) > 0.00005) {
          leafletMarkerRef.current.setLatLng([lat, lng]);
          map.setView([lat, lng], Math.max(map.getZoom(), zoom), { animate: true });
        }
      }
      if (radiusKm && radiusKm > 0) {
        if (!leafletCircleRef.current) {
          leafletCircleRef.current = leaflet
            .circle([lat, lng], {
              radius: radiusKm * 1000,
              color: "#FC8019",
              weight: 1.5,
              fillColor: "#FC8019",
              fillOpacity: 0.08,
            })
            .addTo(map);
        } else {
          leafletCircleRef.current.setLatLng([lat, lng]);
          leafletCircleRef.current.setRadius(radiusKm * 1000);
        }
      }
    } else if (leafletMarkerRef.current) {
      map.removeLayer(leafletMarkerRef.current);
      leafletMarkerRef.current = null;
      if (leafletCircleRef.current) {
        map.removeLayer(leafletCircleRef.current);
        leafletCircleRef.current = null;
      }
    }
  }, [lat, lng, radiusKm, pinSet, zoom]);

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className={`relative w-full ${heightClass} overflow-hidden rounded-2xl bg-[#E6F4F9] ring-1 ring-slate-200 z-0`}
        aria-label={googleKey ? "Interactive Google Maps Pin Picker" : "Interactive OpenStreetMap Pin Picker"}
      />
      <span className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0F2942] shadow ring-1 ring-slate-200">
        {googleKey ? "Google Maps Live" : "OSM Map + Fallback"}
      </span>
    </div>
  );
}
