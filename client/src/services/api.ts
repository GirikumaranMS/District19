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

export interface QuoteSummaryDto {
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    slug: string;
    sku: string;
    colorName: string;
    colorHex: string;
    size: string;
    itemType: "READY_MADE" | "CUSTOM";
    quantity: number;
    availableStock: number;
    unitPriceInr: number;
    lineTotalInr: number;
    designId: string | null;
    designVersionId: string | null;
    customizationSurchargeInr: number;
    imageUrl: string | null;
  }>;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  couponMessage?: string | null;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  userId: string | null;
  status: string;
  paymentStatus: string;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  shippingAddress: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: Array<{
    id: string;
    productId: string;
    variantId: string;
    designId: string | null;
    designVersionId: string | null;
    itemType: "READY_MADE" | "CUSTOM";
    quantity: number;
    unitPriceInr: number;
    lineTotalInr: number;
    productSnapshot: Record<string, unknown>;
    designSnapshot: Record<string, unknown> | null;
  }>;
}

export const ordersApi = {
  quote(payload: {
    items: Array<{
      variantId: string;
      quantity: number;
      itemType: "READY_MADE" | "CUSTOM";
      designId?: string;
      designVersionId?: string;
    }>;
    couponCode?: string | null;
  }) {
    return apiRequest<{ quote: QuoteSummaryDto }>("/orders/quote", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  validateCoupon(code: string, subtotalInr: number) {
    return apiRequest<{ valid: boolean; code: string; discountInr: number }>("/coupons/validate", {
      method: "POST",
      body: JSON.stringify({ code, subtotalInr }),
    });
  },
  createOrder(payload: Record<string, unknown>) {
    return apiRequest<{ order: OrderDto }>("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  listOrders(params: { scope?: "mine" | "all"; status?: string; page?: number; limit?: number } = {}) {
    const sp = new URLSearchParams();
    if (params.scope) sp.set("scope", params.scope);
    if (params.status) sp.set("status", params.status);
    if (params.page) sp.set("page", String(params.page));
    if (params.limit) sp.set("limit", String(params.limit));
    const qs = sp.toString();
    return apiRequest<OrderDto[]>(`/orders${qs ? `?${qs}` : ""}`);
  },
  getOrder(orderId: string) {
    return apiRequest<{ order: OrderDto }>(`/orders/${encodeURIComponent(orderId)}`);
  },
  cancelOrder(orderId: string, reason?: string) {
    return apiRequest<{ order: OrderDto }>(`/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },
};

export const paymentsApi = {
  createRazorpayOrder(orderId: string) {
    return apiRequest<{
      keyId: string;
      orderId: string;
      orderNumber: string;
      razorpayOrderId: string;
      amountPaise: number;
      amountInr: number;
      currency: string;
    }>("/payments/create-order", {
      method: "POST",
      body: JSON.stringify({ orderId }),
    });
  },
  verifyPayment(payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    return apiRequest<{
      verified: boolean;
      orderId: string;
      orderNumber: string;
      alreadyProcessed: boolean;
      productionJobsCreated: number;
    }>("/payments/verify", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export interface AdminDashboardDto {
  kpis: {
    totalOrders: number;
    paidOrders: number;
    totalRevenueInr: number;
    activeProductionJobs: number;
    lowStockSkuCount: number;
    lowStockMaterialCount: number;
  };
  ordersByStatus: Record<string, number>;
  lowStockSkus: Array<Record<string, unknown>>;
  lowStockMaterials: Array<Record<string, unknown>>;
}

export const adminApi = {
  getDashboard() {
    return apiRequest<AdminDashboardDto>("/reports/dashboard");
  },
  getCustomers() {
    return apiRequest<{
      customers: Array<{
        id: string;
        email: string;
        fullName: string;
        phone: string | null;
        role: string;
        isActive: boolean;
        createdAt: string;
        orderCount: number;
        spentInr: number;
      }>;
    }>("/reports/customers");
  },
  getAuditLogs() {
    return apiRequest<{ logs: Array<Record<string, unknown>> }>("/reports/audit-logs");
  },
  listInventory() {
    return apiRequest<{
      items: Array<{
        id: string;
        variantId: string;
        sku: string;
        productName: string;
        colorName: string;
        size: string;
        onHand: number;
        reserved: number;
        available: number;
        damaged: number;
        reorderLevel: number;
        lowStock: boolean;
      }>;
    }>("/inventory");
  },
  adjustInventory(inventoryId: string, payload: { movementType: string; quantityDelta: number; notes: string }) {
    return apiRequest<{ item: Record<string, unknown> }>(
      `/inventory/${encodeURIComponent(inventoryId)}/adjust`,
      { method: "POST", body: JSON.stringify(payload) }
    );
  },
  listMaterials() {
    return apiRequest<{
      materials: Array<{
        id: string;
        sku: string;
        name: string;
        category: string;
        unit: string;
        onHand: number;
        reserved: number;
        reorderLevel: number;
        unitCostInr: number;
        lowStock: boolean;
      }>;
    }>("/materials");
  },
  listProductionJobs(status?: string) {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest<{
      jobs: Array<{
        id: string;
        jobNumber: string;
        orderId: string;
        sku: string;
        size: string;
        colorName: string;
        quantity: number;
        printMethod: string;
        frontPrintFile: string | null;
        backPrintFile: string | null;
        status: string;
        qualityStatus: string;
        createdAt: string;
      }>;
    }>(`/production/jobs${qs}`);
  },
  transitionJob(jobId: string, payload: { toStatus: string; notes?: string }) {
    return apiRequest<{ job: Record<string, unknown> }>(
      `/production/jobs/${encodeURIComponent(jobId)}/transition`,
      { method: "PATCH", body: JSON.stringify(payload) }
    );
  },
  listShipments() {
    return apiRequest<{
      shipments: Array<{
        id: string;
        orderId: string;
        provider: string;
        carrierName: string | null;
        trackingNumber: string | null;
        status: string;
        trackingUrl: string | null;
        createdAt: string;
      }>;
    }>("/shipments");
  },
  createShipment(payload: {
    orderId: string;
    provider: "MANUAL" | "SHIPROCKET";
    carrierName: string;
    trackingNumber?: string;
    trackingUrl?: string;
  }) {
    return apiRequest<{ shipment: Record<string, unknown> }>("/shipments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateOrderStatus(orderId: string, status: string, note?: string) {
    return apiRequest<{ order: OrderDto }>(
      `/orders/${encodeURIComponent(orderId)}/status`,
      { method: "PATCH", body: JSON.stringify({ status, note }) }
    );
  },
  refundOrder(orderId: string, reason: string) {
    return apiRequest<{ payment: Record<string, unknown> }>(
      `/payments/${encodeURIComponent(orderId)}/refund`,
      { method: "POST", body: JSON.stringify({ reason }) }
    );
  },
  togglePublishProduct(id: string, isPublished: boolean) {
    return apiRequest<{ product: Product }>(`/products/${encodeURIComponent(id)}/publish`, {
      method: "PATCH",
      body: JSON.stringify({ isPublished }),
    });
  },
  updateUserRole(userId: string, role: string) {
    return apiRequest<{ user: UserProfile }>(`/auth/users/${encodeURIComponent(userId)}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    });
  },
};



