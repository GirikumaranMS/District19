"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type StoreTheme = "dark" | "light";

interface StoreThemeContextValue {
  theme: StoreTheme;
  isLight: boolean;
  setTheme: (theme: StoreTheme) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = "district19-store-theme";

const StoreThemeContext = createContext<StoreThemeContextValue>({
  theme: "dark",
  isLight: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

export function StoreThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<StoreTheme>("dark");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setThemeState(saved);
      }
    } catch {
      // ignore storage errors
    }
    setMounted(true);
  }, []);

  const isLight = mounted ? theme === "light" : false;

  useEffect(() => {
    if (!mounted || typeof document === "undefined") return;
    const root = document.documentElement;
    if (isLight) {
      root.classList.add("store-light-mode");
      root.classList.remove("dark");
    } else {
      root.classList.remove("store-light-mode");
      root.classList.add("dark");
    }
    return () => {
      root.classList.remove("store-light-mode");
      root.classList.add("dark");
    };
  }, [isLight, mounted]);

  const setTheme = (next: StoreTheme) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  return (
    <StoreThemeContext.Provider value={{ theme, isLight, setTheme, toggleTheme }}>
      <div
        className={`flex flex-col min-h-screen transition-colors duration-200 ${
          isLight
            ? "store-light-mode bg-[var(--surface-page)] text-[var(--text-primary)]"
            : "store-dark-mode bg-[var(--surface-page)] text-[var(--text-primary)]"
        }`}
      >
        {children}
      </div>
    </StoreThemeContext.Provider>
  );
}

export function useStoreTheme() {
  return useContext(StoreThemeContext);
}
