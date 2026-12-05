"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";
type ThemeState = { theme: Theme; setTheme: (theme: Theme) => void };
const ThemeContext = createContext<ThemeState | undefined>(undefined);

function useThemeState(enabled: boolean): ThemeState {
  // The server and first client render agree. Prepaint DOM styling remains in
  // place until this state adopts it after hydration.
  const [theme, updateTheme] = useState<Theme>("light");
  const [ready, setReady] = useState(false);
  const explicit = useRef(false);
  const setTheme = useCallback((next: Theme) => {
    explicit.current = true;
    updateTheme(next);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const prepaint = document.documentElement.dataset.theme;
    if (!explicit.current)
      updateTheme(
        prepaint === "dark" || prepaint === "light"
          ? prepaint
          : media?.matches
            ? "dark"
            : "light",
      );
    setReady(true);
    const change = (event: MediaQueryListEvent) => {
      if (!explicit.current) updateTheme(event.matches ? "dark" : "light");
    };
    media?.addEventListener("change", change);
    return () => media?.removeEventListener("change", change);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !ready) return;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [enabled, ready, theme]);

  return { theme, setTheme };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const state = useThemeState(true);
  return (
    <ThemeContext.Provider value={state}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeState {
  const shared = useContext(ThemeContext);
  const fallback = useThemeState(shared === undefined);
  return shared ?? fallback;
}
