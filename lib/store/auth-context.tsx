"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "STAFF" | "CUSTOMER";
  phone?: string;
  avatar?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  login: (
    email: string,
    password: string,
    twoFactorCode?: string,
    recoveryCode?: string
  ) => Promise<{
    success: boolean;
    message?: string;
    user?: UserProfile;
    requires2FA?: boolean;
    requires2FASetup?: boolean;
    setupToken?: string;
  }>;
  ssoLogin: (provider: "google" | "github", profile?: { email?: string; name?: string; avatar?: string }) => Promise<{ success: boolean; message?: string; user?: UserProfile }>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check current session from API
  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
          }
        }
      } catch (err) {
        console.error("Failed to check auth state", err);
      } finally {
        setIsLoading(false);
      }
    }
    checkAuth();
  }, []);

  const login = async (
    email: string,
    password: string,
    twoFactorCode?: string,
    recoveryCode?: string
  ) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ email, password, twoFactorCode, recoveryCode }),
      });

      const data = await res.json();

      if (res.ok && data.user) {
        setUser(data.user);
        return { success: true, user: data.user };
      } else {
        return {
          success: false,
          message: data.message || "Invalid credentials",
          requires2FA: data.requires2FA,
          requires2FASetup: data.requires2FASetup,
          setupToken: data.setupToken,
        };
      }
    } catch (err: any) {
      return { success: false, message: err.message || "Login failed" };
    }
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, phone }),
      });

      const data = await res.json();

      if (res.ok && data.user) {
        setUser(data.user);
        return { success: true };
      } else {
        return { success: false, message: data.message || "Registration failed" };
      }
    } catch (err: any) {
      return { success: false, message: err.message || "Registration failed" };
    }
  };

  const ssoLogin = async (
    provider: "google" | "github",
    profile?: { email?: string; name?: string; avatar?: string }
  ) => {
    return {
      success: false,
      message: `${provider.toUpperCase()} Single Sign-On is currently disabled pending production OAuth 2.0 verification. Please sign in with email and password.`,
    };
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "x-district19-client": "web" },
      });
    } finally {
      setUser(null);
      window.location.href = "/";
    }
  };

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" || user?.role === "STAFF";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        ssoLogin,
        register,
        logout,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
