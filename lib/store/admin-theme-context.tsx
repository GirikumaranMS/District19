"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

type AdminTheme = "dark" | "light";

interface AdminThemeContextType {
  theme: AdminTheme;
  toggleTheme: () => void;
  setTheme: (theme: AdminTheme) => void;
  isLight: boolean;
}

const AdminThemeContext = createContext<AdminThemeContextType>({
  theme: "light",
  toggleTheme: () => {},
  setTheme: () => {},
  isLight: true,
});

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("district19-admin-theme") as AdminTheme | null;
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
      }
    } catch {
      // ignore
    }
    setMounted(true);
  }, []);

  const setTheme = (newTheme: AdminTheme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem("district19-admin-theme", newTheme);
    } catch {
      // ignore
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const isLight = mounted ? theme === "light" : true;

  return (
    <AdminThemeContext.Provider value={{ theme, toggleTheme, setTheme, isLight }}>
      <div
        className={`min-h-screen font-sans antialiased transition-colors duration-200 ${
          isLight
            ? "admin-light-mode bg-[var(--admin-bg)] text-[var(--admin-text)]"
            : "admin-dark-mode bg-[var(--admin-bg)] text-[var(--admin-text)]"
        }`}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}
