export type OrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "DESIGN_REVIEW"
  | "IN_PRODUCTION"
  | "QUALITY_CHECK"
  | "PACKED"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELLED"
  | "REFUNDED";

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUND_PENDING" | "REFUNDED";

export interface CouponRecord {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED_INR";
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  maxUses: number | null;
  usedCount: number;
  validFrom: string;
  validUntil: string | null;
  isActive: boolean;
}

export interface ShippingAddressSnapshot {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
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
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  shippingAddress: ShippingAddressSnapshot;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItemRecord[];
}

export interface PricedQuoteLine {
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
  productSnapshot: Record<string, unknown>;
  designSnapshot: Record<string, unknown> | null;
}

export interface OrderQuoteSummary {
  items: PricedQuoteLine[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  taxInr: number;
  totalInr: number;
  couponCode: string | null;
  couponMessage?: string | null;
}
