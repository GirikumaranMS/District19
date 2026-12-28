import { clientEnv } from "@/lib/env";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<ApiEnvelope<T>> {
  const url = path.startsWith("http")
    ? path
    : `${clientEnv.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    credentials: "include",
  });

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || `API request failed (${res.status})`);
  }
  return json;
}

export interface HealthStatus {
  status: string;
  service: string;
  environment: string;
  supabaseConfigured: boolean;
  razorpayConfigured: boolean;
  timestamp: string;
}

export function fetchApiHealth() {
  return apiRequest<HealthStatus>("/health");
}
