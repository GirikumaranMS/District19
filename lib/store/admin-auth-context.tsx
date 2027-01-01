"use client";

import React, { createContext, useCallback, useContext, useState } from "react";

export type AdminRoleType = "ADMIN" | "MANAGER";

export interface AdminUserProfile {
  id: string;
  name: string;
  email: string;
  role: AdminRoleType;
  twoFactorEnabled?: boolean;
}

interface AdminAuthContextType {
  adminUser: AdminUserProfile | null;
  setAdminUser: (u: AdminUserProfile | null) => void;
  refreshAdminUser: () => Promise<AdminUserProfile | null>;
  logoutAdmin: (redirectTo?: string) => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export function AdminAuthProvider({
  initialAdmin,
  children,
}: {
  initialAdmin: AdminUserProfile | null;
  children: React.ReactNode;
}) {
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(initialAdmin);

  const refreshAdminUser = useCallback(async (): Promise<AdminUserProfile | null> => {
    try {
      const res = await fetch("/api/admin/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setAdminUser(null);
        return null;
      }
      const data = await res.json();
      const user = data?.user || null;
      setAdminUser(user);
      return user;
    } catch {
      return null;
    }
  }, []);

  const logoutAdmin = useCallback(async (redirectTo = "/admin/login") => {
    try {
      await fetch("/api/admin/auth/logout", {
        method: "POST",
        headers: { "x-district19-client": "admin" },
      });
    } finally {
      setAdminUser(null);
      window.location.href = redirectTo;
    }
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{ adminUser, setAdminUser, refreshAdminUser, logoutAdmin }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextType {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  }
  return ctx;
}
