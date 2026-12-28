import { clientEnv } from "@/lib/env";
import type { Address, Category, Product, UserProfile } from "@/types/domain";

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    [key: string]: unknown;
  };
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

let accessTokenGetter: () => string | null = () => null;

export function registerAuthTokenGetter(fn: () => string | null) {
  accessTokenGetter = fn;
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<ApiEnvelope<T>> {
  const url = path.startsWith("http")
    ? path
    : `${clientEnv.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const token = accessTokenGetter();
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  };

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: "include",
  });

  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json?.success) {
    throw new Error(json?.error?.message || `Request failed (${res.status})`);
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

export const catalogApi = {
  listCategories() {
    return apiRequest<{ categories: Category[] }>("/categories");
  },
  listProducts(params: Record<string, string | number | boolean | undefined> = {}) {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== "all") {
        sp.set(k, String(v));
      }
    });
    const qs = sp.toString();
    return apiRequest<Product[]>(`/products${qs ? `?${qs}` : ""}`);
  },
  getProduct(slugOrId: string) {
    return apiRequest<{ product: Product; related: Product[] }>(
      `/products/${encodeURIComponent(slugOrId)}`
    );
  },
};

export const authApi = {
  register(payload: { email: string; password: string; fullName: string; phone?: string }) {
    return apiRequest<{ profile: UserProfile; verificationRequired: boolean }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return apiRequest<{
      accessToken: string;
      refreshToken: string;
      expiresAt: number | null;
      user: UserProfile;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" });
  },
  forgotPassword(email: string) {
    return apiRequest<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },
  me() {
    return apiRequest<{ user: UserProfile }>("/auth/me");
  },
  updateMe(payload: { fullName?: string; phone?: string | null }) {
    return apiRequest<{ user: UserProfile }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  listAddresses() {
    return apiRequest<{ addresses: Address[] }>("/auth/addresses");
  },
  createAddress(payload: Omit<Address, "id">) {
    return apiRequest<{ address: Address }>("/auth/addresses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteAddress(addressId: string) {
    return apiRequest<{ deleted: boolean }>(`/auth/addresses/${encodeURIComponent(addressId)}`, {
      method: "DELETE",
    });
  },
};

export interface DesignVersionDto {
  id: string;
  designId: string;
  versionNumber: number;
  schemaVersion: number;
  canvasJson: Record<string, unknown>;
  viewConfigs: Record<string, unknown>;
  assetRefs: Array<{
    path: string;
    bucket: string;
    url: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    originalName: string;
  }>;
  printExports: Record<string, unknown> | null;
  previewUrl: string | null;
  dpiWarnings: Array<{
    objectId: string;
    surface: string;
    effectiveDpi: number;
    recommendedDpi: number;
    severity: "warning" | "critical";
    message: string;
  }>;
  isValidated: boolean;
  createdAt: string;
}

export interface DesignDto {
  id: string;
  userId: string;
  productId: string;
  title: string;
  garmentColor: string;
  garmentSize: string;
  currentVersionId: string | null;
  previewUrl: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
  currentVersion?: DesignVersionDto | null;
}

export const designsApi = {
  uploadArtwork(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<{
      asset: {
        bucket: string;
        path: string;
        signedUrl: string;
        mimeType: string;
        byteSize: number;
        width: number | null;
        height: number | null;
        hasAlpha: boolean;
        originalName: string;
      };
    }>("/designs/upload", {
      method: "POST",
      body: formData,
    });
  },
  listDesigns() {
    return apiRequest<{ designs: DesignDto[] }>("/designs");
  },
  getDesign(designId: string) {
    return apiRequest<{ design: DesignDto; versions: DesignVersionDto[] }>(
      `/designs/${encodeURIComponent(designId)}`
    );
  },
  createDesign(payload: Record<string, unknown>) {
    return apiRequest<{ design: DesignDto; version: DesignVersionDto }>("/designs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  saveVersion(designId: string, payload: Record<string, unknown>) {
    return apiRequest<{ design: DesignDto; version: DesignVersionDto }>(
      `/designs/${encodeURIComponent(designId)}/versions`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },
  exportProduction(
    designId: string,
    payload: {
      versionId?: string;
      surfaces: Array<{
        surface: string;
        pngDataUrl: string;
        widthCm: number;
        heightCm: number;
        dpi: number;
      }>;
    }
  ) {
    return apiRequest<{ version: DesignVersionDto; exports: Record<string, unknown> }>(
      `/designs/${encodeURIComponent(designId)}/export`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },
  deleteDesign(designId: string) {
    return apiRequest<{ deleted: boolean }>(`/designs/${encodeURIComponent(designId)}`, {
      method: "DELETE",
    });
  },
};

