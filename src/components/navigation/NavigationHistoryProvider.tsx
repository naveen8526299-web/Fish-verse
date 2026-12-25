"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";

interface OverlayEntry {
  id: string;
  close: () => void;
  hasPushedHistory: boolean;
}

interface NavHistoryCtx {
  inAppDepth: number;
  registerOverlay: (id: string, close: () => void) => void;
  unregisterOverlay: (id: string, poppedByPopstate?: boolean) => void;
  closeTopOverlay: () => boolean;
  saveScroll: (key: string) => void;
  restoreScroll: (key: string) => void;
}

const NavigationHistoryContext = createContext<NavHistoryCtx | null>(null);

export function NavigationHistoryProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const prevPathRef = useRef<string | null>(null);
  const [inAppDepth, setInAppDepth] = useState(0);

  const stackRef = useRef<OverlayEntry[]>([]);
  const ignoringPopCountRef = useRef(0);
  const scrollMapRef = useRef<Map<string, number>>(new Map());

  // Track genuine in-app route navigation depth (NOT window.history.length)
  useEffect(() => {
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setInAppDepth((d) => d + 1);
    }
  }, [pathname]);

  // Global LIFO popstate interceptor for history-synced overlays
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      if (ignoringPopCountRef.current > 0) {
        ignoringPopCountRef.current -= 1;
        return;
      }
      const stack = stackRef.current;
      if (stack.length > 0) {
        const top = stack.pop()!;
        // Close ONLY the topmost overlay without unloading underlying page/form state
        top.close();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const registerOverlay = useCallback((id: string, close: () => void) => {
    // Guard against React StrictMode duplicate pushes for the same overlay id
    if (stackRef.current.some((e) => e.id === id)) return;
    let hasPushedHistory = false;
    try {
      if (typeof window !== "undefined") {
        window.history.pushState(
          { ...(window.history.state || {}), fissoOverlayId: id },
          ""
        );
        hasPushedHistory = true;
      }
    } catch {
      // Fallback: state-only overlay stack still works
    }
    stackRef.current.push({ id, close, hasPushedHistory });
  }, []);

  const unregisterOverlay = useCallback(
    (id: string, poppedByPopstate = false) => {
      const idx = stackRef.current.findIndex((e) => e.id === id);
      if (idx === -1) return;
      const [removed] = stackRef.current.splice(idx, 1);
      if (
        !poppedByPopstate &&
        removed?.hasPushedHistory &&
        typeof window !== "undefined"
      ) {
        const curState = window.history.state as { fissoOverlayId?: string } | null;
        if (curState?.fissoOverlayId === id) {
          ignoringPopCountRef.current += 1;
          window.history.back();
        }
      }
    },
    []
  );

  const closeTopOverlay = useCallback((): boolean => {
    const stack = stackRef.current;
    if (stack.length === 0) return false;
    const top = stack.pop()!;
    if (top.hasPushedHistory && typeof window !== "undefined") {
      const curState = window.history.state as { fissoOverlayId?: string } | null;
      if (curState?.fissoOverlayId === top.id) {
        ignoringPopCountRef.current += 1;
        window.history.back();
      }
    }
    top.close();
    return true;
  }, []);

  const saveScroll = useCallback((key: string) => {
    if (typeof window === "undefined") return;
    scrollMapRef.current.set(key, window.scrollY);
  }, []);

  const restoreScroll = useCallback((key: string) => {
    if (typeof window === "undefined") return;
    const y = scrollMapRef.current.get(key);
    if (typeof y === "number") {
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, behavior: "auto" });
      });
    }
  }, []);

  return (
    <NavigationHistoryContext.Provider
      value={{
        inAppDepth,
        registerOverlay,
        unregisterOverlay,
        closeTopOverlay,
        saveScroll,
        restoreScroll,
      }}
    >
      {children}
    </NavigationHistoryContext.Provider>
  );
}

export function useNavigationHistory() {
  return useContext(NavigationHistoryContext);
}

/**
 * Smart Back hook:
 * 1) Closes ONLY the topmost overlay/modal/drawer if one is open.
 * 2) Else if user navigated inside FissoFish (inAppDepth > 0), calls router.back().
 * 3) Else (e.g. direct WhatsApp deep link), replaces cleanly to fallbackPath so Back
 *    never kicks the user out of the site prematurely.
 */
export function useSmartBack(fallbackPath = "/") {
  const router = useRouter();
  const ctx = useNavigationHistory();

  return useCallback(() => {
    if (ctx?.closeTopOverlay()) return;
    if (ctx && ctx.inAppDepth > 0) {
      router.back();
      return;
    }
    router.replace(fallbackPath);
  }, [ctx, fallbackPath, router]);
}

/**
 * Syncs any React-state modal, drawer, bottom sheet, or lightbox with browser/phone Back.
 * Supports optional unsaved-changes confirmation guard.
 */
export function useHistoryOverlay(
  open: boolean,
  onClose: () => void,
  overlayId: string,
  options?: { isDirty?: boolean; confirmMessage?: string }
) {
  const ctx = useNavigationHistory();
  const closeRef = useRef(onClose);
  const dirtyRef = useRef(Boolean(options?.isDirty));
  const msgRef = useRef(
    options?.confirmMessage ||
      "Go back? Unsaved changes will be lost.\nபின்செல்லவா? சேமிக்காத தகவல்கள் நீங்கும்."
  );

  closeRef.current = onClose;
  dirtyRef.current = Boolean(options?.isDirty);
  if (options?.confirmMessage) msgRef.current = options.confirmMessage;

  useEffect(() => {
    if (!open || !ctx) return;
    const handleClose = () => {
      if (dirtyRef.current && typeof window !== "undefined") {
        const ok = window.confirm(msgRef.current);
        if (!ok) {
          // Re-push history marker so user remains safely inside overlay
          try {
            window.history.pushState(
              { ...(window.history.state || {}), fissoOverlayId: overlayId },
              ""
            );
          } catch {
            // ignore
          }
          ctx.registerOverlay(overlayId, handleClose);
          return;
        }
      }
      closeRef.current();
    };
    ctx.registerOverlay(overlayId, handleClose);
    return () => {
      ctx.unregisterOverlay(overlayId, false);
    };
  }, [open, ctx, overlayId]);
}
