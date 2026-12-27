"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type DashboardTheme = "light" | "dark";

interface DashboardThemeContextValue {
  theme: DashboardTheme;
  setTheme: (next: DashboardTheme) => void;
  toggleTheme: () => void;
}

const DashboardThemeContext = createContext<DashboardThemeContextValue>({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
});

export function DashboardThemeProvider({
  storageKey,
  defaultTheme = "light",
  children,
}: {
  storageKey: string;
  defaultTheme?: DashboardTheme;
  children: React.ReactNode;
}) {
  const [theme, setThemeState] = useState<DashboardTheme>(defaultTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, [storageKey]);

  const setTheme = useCallback(
    (next: DashboardTheme) => {
      setThemeState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        // Ignore storage write errors
      }
    },
    [storageKey]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <DashboardThemeContext.Provider value={value}>
      <div
        data-dash-theme={theme}
        className="dash-surface min-h-screen transition-colors duration-200"
      >
        {children}
      </div>
    </DashboardThemeContext.Provider>
  );
}

export function useDashboardTheme(): DashboardThemeContextValue {
  return useContext(DashboardThemeContext);
}
