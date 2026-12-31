"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";
import {
  DEFAULT_CUSTOMER_ACCESS_POLICY,
  isAuthRequiredForAction,
  type AuthPolicyConfig,
  type ProtectedAction,
} from "@/config/auth-policy";
import {
  clearPendingIntent,
  consumeReturnUrl,
  loadPendingIntent,
  savePendingIntent,
  saveReturnUrl,
  type PendingIntent,
} from "@/lib/store/intent-storage";
import {
  createSupabaseBrowserClient,
  isSupabaseBrowserConfigured,
} from "@/lib/auth/supabase-browser";

const LazyAuthModal = dynamic(
  () => import("@/components/auth/AuthModal").then((m) => m.AuthModal),
  { ssr: false }
);

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  hasPassword?: boolean;
  lastLoginMethod?: string | null;
  role: "SUPER_ADMIN" | "ADMIN" | "MANAGER" | "STAFF" | "CUSTOMER";
  phone?: string;
  avatar?: string;
  twoFactorEnabled?: boolean;
}

export type RequireAuthIntent = Omit<PendingIntent, "action" | "createdAt">;

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  policy: AuthPolicyConfig;
  isAuthModalOpen: boolean;
  requireAuth: (action: ProtectedAction, intent?: RequireAuthIntent) => boolean;
  openAuthModal: (
    action?: ProtectedAction,
    intent?: RequireAuthIntent,
    mode?: "login" | "register"
  ) => void;
  closeAuthModal: (completed?: boolean) => void;
  consumeIntentFor: (action: ProtectedAction) => PendingIntent | null;
  showToast: (message: string) => void;
  login: (
    email: string,
    password: string,
    twoFactorCode?: string,
    recoveryCode?: string
  ) => Promise<{
    success: boolean;
    message?: string;
    code?: string;
    user?: UserProfile;
    requires2FA?: boolean;
  }>;
  adminLogin: (
    email: string,
    password: string,
    twoFactorCode?: string,
    recoveryCode?: string
  ) => Promise<{
    success: boolean;
    message?: string;
    user?: UserProfile;
    requires2FA?: boolean;
  }>;
  refreshUser: () => Promise<void>;
  refreshPolicy: () => Promise<void>;
  startOAuthLogin: (
    provider: "google",
    returnUrl?: string
  ) => Promise<{ success: boolean; message?: string }>;
  register: (
    name: string,
    email: string,
    password: string,
    phone?: string
  ) => Promise<{ success: boolean; message?: string; user?: UserProfile }>;
  logout: (redirectTo?: string) => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function postPromptEvent(trigger: ProtectedAction, outcome: "prompted" | "completed" | "abandoned") {
  fetch("/api/auth/prompt-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ trigger, outcome }),
    keepalive: true,
  }).catch(() => undefined);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [policy, setPolicy] = useState<AuthPolicyConfig>(DEFAULT_CUSTOMER_ACCESS_POLICY);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [hasLoadedAuthModal, setHasLoadedAuthModal] = useState(false);
  const [modalAction, setModalAction] = useState<ProtectedAction>("account");
  const [modalMode, setModalMode] = useState<"login" | "register">("login");

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  }, []);

  const refreshPolicy = useCallback(async () => {
    try {
      const res = await fetch("/api/policy", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.policy) {
          setPolicy(data.policy);
        }
      }
    } catch {
      // Keep config fallback
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error("Failed to check auth state", err);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    Promise.all([refreshUser(), refreshPolicy()]).finally(() => setIsLoading(false));
  }, [refreshUser, refreshPolicy]);

  const openAuthModal = useCallback(
    (
      action: ProtectedAction = "account",
      intent?: RequireAuthIntent,
      mode: "login" | "register" = "login"
    ) => {
      if (typeof window !== "undefined") {
        const currentUrl = `${window.location.pathname}${window.location.search}`;
        savePendingIntent({
          action,
          createdAt: Date.now(),
          returnUrl: intent?.returnUrl || currentUrl,
          scrollY: intent?.scrollY ?? window.scrollY,
          ...intent,
        });
        if (intent?.returnUrl) {
          saveReturnUrl(intent.returnUrl, intent.scrollY ?? window.scrollY);
        }
      }
      setModalAction(action);
      setModalMode(mode);
      setHasLoadedAuthModal(true);
      setIsAuthModalOpen(true);
      postPromptEvent(action, "prompted");
    },
    []
  );

  const closeAuthModal = useCallback(
    (completed = false) => {
      setIsAuthModalOpen(false);
      if (completed) {
        postPromptEvent(modalAction, "completed");
        const ret = consumeReturnUrl();
        if (ret && typeof window !== "undefined") {
          const current = `${window.location.pathname}${window.location.search}`;
          if (ret.url !== current) {
            window.location.assign(ret.url);
          } else if (ret.scrollY > 0) {
            window.setTimeout(() => window.scrollTo(0, ret.scrollY), 80);
          }
        }
      } else {
        postPromptEvent(modalAction, "abandoned");
      }
    },
    [modalAction]
  );

  /**
   * Central authorization gate used by Cart, Wishlist, Custom Studio, Header, and Checkout.
   */
  const requireAuth = useCallback(
    (action: ProtectedAction, intent?: RequireAuthIntent): boolean => {
      if (user) return true;
      if (!isAuthRequiredForAction(action, policy)) return true;
      openAuthModal(action, intent, "login");
      return false;
    },
    [user, policy, openAuthModal]
  );

  const consumeIntentFor = useCallback((action: ProtectedAction): PendingIntent | null => {
    const pending = loadPendingIntent();
    if (!pending || pending.action !== action) return null;
    clearPendingIntent();
    return pending;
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
        router.refresh();
        return { success: true, user: data.user };
      }
      return {
        success: false,
        code: data.code,
        message: data.message || "Invalid credentials",
        requires2FA: data.requires2FA,
      };
    } catch (err: any) {
      return { success: false, message: err.message || "Login failed" };
    }
  };

  const adminLogin = async (
    email: string,
    password: string,
    twoFactorCode?: string,
    recoveryCode?: string
  ) => {
    try {
      const res = await fetch("/api/auth/admin-login", {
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
        router.refresh();
        return { success: true, user: data.user };
      }
      return {
        success: false,
        message: data.message || "Invalid credentials or insufficient access",
        requires2FA: data.requires2FA,
      };
    } catch (err: any) {
      return { success: false, message: err.message || "Login failed" };
    }
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-district19-client": "web",
        },
        body: JSON.stringify({ name, email, password, phone }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.user) {
        setUser(data.user);
        router.refresh();
        return { success: true, user: data.user };
      }
      if (data.code === "CSRF_ORIGIN_INVALID" || data.code === "CSRF_REFERER_INVALID" || data.code === "CSRF_HEADER_MISSING") {
        return { success: false, message: "We couldn't verify this request. Refresh the page and try again." };
      }
      if (res.status >= 500) {
        return {
          success: false,
          message: data.message || "Our registration service is temporarily unavailable. Please try again in a moment.",
        };
      }
      return {
        success: false,
        message: data.message || data.error || "We couldn't create your account right now. Please try again.",
      };
    } catch {
      return { success: false, message: "Network error — check your internet connection and try creating your account again." };
    }
  };

  const startOAuthLogin = async (
    provider: "google",
    returnUrl?: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (typeof window === "undefined") {
      return { success: false, message: "Browser environment required." };
    }
    const rawTarget = returnUrl || `${window.location.pathname}${window.location.search}`;
    let cleanTarget = rawTarget;
    try {
      const parsed = new URL(rawTarget, window.location.origin);
      ["error", "error_code", "error_description", "oauth_error"].forEach((k) =>
        parsed.searchParams.delete(k)
      );
      cleanTarget = `${parsed.pathname}${parsed.search}`;
    } catch {
      cleanTarget = rawTarget;
    }
    const safeTarget =
      cleanTarget.startsWith("/") && !cleanTarget.startsWith("//") && !cleanTarget.startsWith("/\\")
        ? cleanTarget
        : "/account";

    if (isSupabaseBrowserConfigured()) {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeTarget)}`,
          ...(provider === "google"
            ? { queryParams: { access_type: "offline", prompt: "select_account" } }
            : {}),
        },
      });
      if (!error) {
        return { success: true };
      }
      console.error(`Supabase ${provider} OAuth error:`, error.message);
      const message = `Could not launch Google sign-in: ${error.message}`;
      setToastMessage(message);
      return { success: false, message };
    }

    window.location.assign(`/api/auth/oauth/${provider}?redirect=${encodeURIComponent(safeTarget)}`);
    return { success: true };
  };

  const logout = async (redirectTo: string = "/") => {
    const safeRedirect =
      redirectTo.startsWith("/") && !redirectTo.startsWith("//") && !redirectTo.startsWith("/\\")
        ? redirectTo
        : "/";
    try {
      if (isSupabaseBrowserConfigured()) {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut().catch(() => {});
      }
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "x-district19-client": "web" },
      });
    } finally {
      clearPendingIntent();
      setUser(null);
      window.location.href = safeRedirect;
    }
  };

  const isAdmin =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "ADMIN" ||
    user?.role === "MANAGER" ||
    user?.role === "STAFF";

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        policy,
        isAuthModalOpen,
        requireAuth,
        openAuthModal,
        closeAuthModal,
        consumeIntentFor,
        showToast,
        login,
        adminLogin,
        refreshUser,
        refreshPolicy,
        startOAuthLogin,
        register,
        logout,
        isAdmin,
      }}
    >
      {children}

      {hasLoadedAuthModal && (
        <LazyAuthModal
          isOpen={isAuthModalOpen}
          triggerAction={modalAction}
          initialMode={modalMode}
          onClose={closeAuthModal}
          onLogin={login}
          onRegister={register}
        />
      )}

      {/* Global Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="auth-toast"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-2.5 px-4 py-3 bg-[#141414] border border-amber-400/60 text-white text-xs font-mono uppercase tracking-wider rounded shadow-2xl motion-safe:animate-fade-in"
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-neutral-400 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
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
