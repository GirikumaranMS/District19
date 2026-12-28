import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApi, registerAuthTokenGetter } from "@/services/api";
import type { UserProfile } from "@/types/domain";

interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  setSession: (accessToken: string, user: UserProfile) => void;
  clearSession: () => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      setSession: (accessToken, user) => set({ accessToken, user }),
      clearSession: () => set({ accessToken: null, user: null }),
      refreshUser: async () => {
        try {
          const res = await authApi.me();
          set({ user: res.data.user });
        } catch {
          set({ accessToken: null, user: null });
        }
      },
      logout: async () => {
        try {
          await authApi.logout();
        } catch {
          // Always clear local session on sign out
        } finally {
          set({ accessToken: null, user: null });
        }
      },
    }),
    {
      name: "d19_v2_auth",
      partialize: (state) => ({ accessToken: state.accessToken, user: state.user }),
    }
  )
);

registerAuthTokenGetter(() => useAuthStore.getState().accessToken);
