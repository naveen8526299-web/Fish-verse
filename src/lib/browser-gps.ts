"use client";

export type BrowserGpsResult =
  | {
      ok: true;
      lat: number;
      lng: number;
      accuracy: number;
      usedFallback: boolean;
    }
  | {
      ok: false;
      code: "unsupported" | "insecure" | "denied" | "unavailable" | "timeout";
      message: string;
    };

function readPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function messageForDenied(): string {
  return "Location permission is blocked. Android Chrome: Tap 🔒/Tune beside URL → Permissions → Location → Allow. iPhone Safari: Settings → Privacy & Security → Location Services → Safari Websites → While Using. Mac: System Settings → Privacy & Security → Location Services.";
}

/**
 * Strict ONE-TIME geolocation lookup (call ONLY inside a button click handler).
 * Tries high-accuracy GPS first, then falls back once to Wi-Fi/network location
 * if high-accuracy times out or is unavailable indoors / on desktops.
 */
export async function getOneTimeCurrentLocation(): Promise<BrowserGpsResult> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      ok: false,
      code: "unsupported",
      message: "Location detection is unavailable in this environment.",
    };
  }
  if (!window.isSecureContext) {
    return {
      ok: false,
      code: "insecure",
      message: "Live location requires HTTPS (open https://fissofish.in).",
    };
  }
  if (!navigator.geolocation) {
    return {
      ok: false,
      code: "unsupported",
      message: "GPS is not supported in this browser. Search your area or move the map pin manually.",
    };
  }

  try {
    const pos = await readPosition({
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 30000,
    });
    return {
      ok: true,
      lat: Number(pos.coords.latitude.toFixed(6)),
      lng: Number(pos.coords.longitude.toFixed(6)),
      accuracy: Math.round(pos.coords.accuracy || 0),
      usedFallback: false,
    };
  } catch (firstErr) {
    const err = firstErr as GeolocationPositionError;
    if (err?.code === 1) {
      return {
        ok: false,
        code: "denied",
        message: messageForDenied(),
      };
    }

    // High-accuracy failed (timeout / indoor / desktop) — retry once with Wi-Fi/network positioning
    try {
      const pos = await readPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
      return {
        ok: true,
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracy: Math.round(pos.coords.accuracy || 0),
        usedFallback: true,
      };
    } catch (secondErr) {
      const err2 = secondErr as GeolocationPositionError;
      if (err2?.code === 1) {
        return {
          ok: false,
          code: "denied",
          message: messageForDenied(),
        };
      }
      if (err2?.code === 3) {
        return {
          ok: false,
          code: "timeout",
          message:
            "GPS timed out. Please turn on device Location / Wi-Fi, or search your area / move the map pin manually.",
        };
      }
      return {
        ok: false,
        code: "unavailable",
        message:
          "Could not get your live location right now. Turn on device Location Services, or search your area / move the map pin manually.",
      };
    }
  }
}
