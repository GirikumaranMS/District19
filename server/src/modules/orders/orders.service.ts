import { AppError } from "../../utils/api-response.js";
import type { UserRole } from "../auth/auth.types.js";
import type { DesignRepository } from "../designs/designs.repository.js";
import type { OrderRepository, VariantWithProduct } from "./orders.repository.js";
import type { CreateCouponInput, CreateOrderInput, QuoteOrderInput } from "./orders.schema.js";
import type {
  OrderQuoteSummary,
  OrderRecord,
  OrderStatus,
  PricedQuoteLine,
  ShippingAddressSnapshot,
} from "./orders.types.js";
import {
  calculateOrderTotals,
  computeCustomizationSurcharge,
  evaluateCouponDiscount,
  roundInr,
} from "./pricing.js";

export interface OrderActor {
  id: string;
  role: UserRole;
}

export class OrderService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly designRepo?: DesignRepository
  ) {}

  private isStaff(role: UserRole): boolean {
    return role === "admin" || role === "order_staff" || role === "production_staff";
  }

  async quoteCart(
    input: QuoteOrderInput,
    actor?: OrderActor
  ): Promise<OrderQuoteSummary & { couponId: string | null }> {
    const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
    const variants = await this.repo.getVariantsWithProducts(variantIds);
    const variantMap = new Map<string, VariantWithProduct>(variants.map((v) => [v.variantId, v]));

    const lines: PricedQuoteLine[] = [];
    let subtotalInr = 0;

    for (const item of input.items) {
      const v = variantMap.get(item.variantId);
      if (!v || !v.isActive || !v.isPublished) {
        throw new AppError(404, "VARIANT_UNAVAILABLE", "One or more selected products are no longer available.");
      }

      if (v.availableStock < item.quantity) {
        throw new AppError(
          409,
          "INSUFFICIENT_STOCK",
          `Only ${v.availableStock} left for ${v.productName} (${v.colorName} / ${v.size}).`
        );
      }

      let customizationSurchargeInr = 0;
      let designSnapshot: Record<string, unknown> | null = null;

      if (item.itemType === "CUSTOM") {
        if (v.productType !== "CUSTOMIZABLE") {
          throw new AppError(400, "NOT_CUSTOMIZABLE", `${v.productName} cannot be customized.`);
        }
        if (item.designId && this.designRepo) {
          const design = await this.designRepo.findById(item.designId);
          if (!design) {
            throw new AppError(404, "DESIGN_NOT_FOUND", "Referenced custom design was not found.");
          }
          if (actor && design.userId !== actor.id && !this.isStaff(actor.role)) {
            throw new AppError(403, "FORBIDDEN", "You cannot order another customer's private design.");
          }

          const targetVersionId = item.designVersionId ?? design.currentVersionId;
          const version = targetVersionId
            ? await this.designRepo.findVersionById(design.id, targetVersionId)
            : null;

          if (!version) {
            throw new AppError(400, "DESIGN_VERSION_MISSING", "Custom item requires a saved design version.");
          }

          customizationSurchargeInr = computeCustomizationSurcharge(version.viewConfigs);
          designSnapshot = {
            designId: design.id,
            versionId: version.id,
            versionNumber: version.versionNumber,
            title: design.title,
            garmentColor: design.garmentColor,
            garmentSize: design.garmentSize,
            previewUrl: version.previewUrl ?? design.previewUrl,
            viewConfigs: version.viewConfigs,
            printExports: version.printExports,
            dpiWarnings: version.dpiWarnings,
          };
        }
      }

      const baseUnit = v.priceOverrideInr ?? v.basePriceInr;
      const unitPriceInr = roundInr(baseUnit + customizationSurchargeInr);
      const lineTotalInr = roundInr(unitPriceInr * item.quantity);
      subtotalInr = roundInr(subtotalInr + lineTotalInr);

      lines.push({
        productId: v.productId,
        variantId: v.variantId,
        productName: v.productName,
        slug: v.slug,
        sku: v.sku,
        colorName: v.colorName,
        colorHex: v.colorHex,
        size: v.size,
        itemType: item.itemType,
        quantity: item.quantity,
        availableStock: v.availableStock,
        unitPriceInr,
        lineTotalInr,
        designId: item.designId ?? null,
        designVersionId: (designSnapshot?.versionId as string | undefined) ?? item.designVersionId ?? null,
        customizationSurchargeInr,
        imageUrl: v.primaryImageUrl,
        productSnapshot: {
          productId: v.productId,
          variantId: v.variantId,
          name: v.productName,
          slug: v.slug,
          sku: v.sku,
          colorName: v.colorName,
          colorHex: v.colorHex,
          size: v.size,
          gsm: v.gsm,
          material: v.material,
          fit: v.fit,
          basePriceInr: baseUnit,
          imageUrl: v.primaryImageUrl,
        },
        designSnapshot,
      });
    }

    let discountInr = 0;
    let couponCode: string | null = null;
    let couponId: string | null = null;
    let couponMessage: string | null = null;

    if (input.couponCode && input.couponCode.trim().length > 0) {
      const coupon = await this.repo.findCouponByCode(input.couponCode.trim());
      if (!coupon) {
        throw new AppError(404, "COUPON_NOT_FOUND", `Coupon code "${input.couponCode}" does not exist.`);
      }
      discountInr = evaluateCouponDiscount(coupon, subtotalInr);
      couponCode = coupon.code;
      couponId = coupon.id;
      couponMessage = `Saved ₹${discountInr.toLocaleString("en-IN")} with ${coupon.code}`;
    }

    const totals = calculateOrderTotals(subtotalInr, discountInr);

    return {
      items: lines,
      ...totals,
      couponCode,
      couponId,
      couponMessage,
    };
  }

  async validateCoupon(code: string, subtotalInr: number) {
    const coupon = await this.repo.findCouponByCode(code);
    if (!coupon) {
      throw new AppError(404, "COUPON_NOT_FOUND", `Coupon "${code}" not found.`);
    }
    const discountInr = evaluateCouponDiscount(coupon, subtotalInr);
    return {
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountInr,
    };
  }

  listCoupons() {
    return this.repo.listCoupons();
  }

  createCoupon(input: CreateCouponInput) {
    return this.repo.createCoupon({
      code: input.code.toUpperCase(),
      discountType: input.discountType,
      discountValue: input.discountValue,
      minOrderInr: input.minOrderInr,
      maxDiscountInr: input.maxDiscountInr ?? null,
      maxUses: input.maxUses ?? null,
      validFrom: new Date().toISOString(),
      validUntil: input.validUntil ?? null,
      isActive: input.isActive,
    });
  }

  async createOrder(actor: OrderActor, input: CreateOrderInput): Promise<OrderRecord> {
    let shippingAddress: ShippingAddressSnapshot | null = input.shippingAddress ?? null;

    if (!shippingAddress && input.addressId) {
      shippingAddress = await this.repo.findAddressForUser(actor.id, input.addressId);
      if (!shippingAddress) {
        throw new AppError(404, "ADDRESS_NOT_FOUND", "Selected shipping address was not found.");
      }
    }

    if (!shippingAddress) {
      throw new AppError(400, "MISSING_SHIPPING_ADDRESS", "A valid shipping address is required.");
    }

    const quote = await this.quoteCart(
      { items: input.items, couponCode: input.couponCode },
      actor
    );

    return this.repo.createOrderWithItems({
      userId: actor.id,
      shippingAddress,
      notes: input.notes ?? null,
      couponId: quote.couponId,
      couponCode: quote.couponCode,
      subtotalInr: quote.subtotalInr,
      discountInr: quote.discountInr,
      shippingInr: quote.shippingInr,
      taxInr: quote.taxInr,
      totalInr: quote.totalInr,
      lines: quote.items,
    });
  }

  async listOrders(
    actor: OrderActor,
    query: { scope?: "mine" | "all"; status?: OrderStatus; page?: number; limit?: number }
  ) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));
    const showAll = query.scope === "all" && this.isStaff(actor.role);

    return this.repo.listOrders({
      userId: showAll ? undefined : actor.id,
      status: query.status,
      page,
      limit,
    });
  }

  async getOrder(orderId: string, actor: OrderActor): Promise<OrderRecord> {
    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    if (order.userId !== actor.id && !this.isStaff(actor.role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this order.");
    }
    return order;
  }

  async cancelOrder(orderId: string, actor: OrderActor, reason?: string): Promise<OrderRecord> {
    const order = await this.getOrder(orderId, actor);
    const cancellable: OrderStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "DESIGN_REVIEW"];
    if (!cancellable.includes(order.status) && actor.role !== "admin") {
      throw new AppError(
        409,
        "ORDER_NOT_CANCELLABLE",
        `Orders in status ${order.status} cannot be cancelled by customer.`
      );
    }
    return this.repo.cancelOrderAndReleaseStock(
      orderId,
      reason || `Cancelled by ${actor.role} (${actor.id})`
    );
  }

  async updateOrderStatus(
    orderId: string,
    actor: OrderActor,
    status: OrderStatus,
    note?: string
  ): Promise<OrderRecord> {
    if (actor.role !== "admin" && actor.role !== "order_staff") {
      throw new AppError(403, "FORBIDDEN", "Only order staff or admin can update order status.");
    }
    const existing = await this.repo.findOrderById(orderId);
    if (!existing) {
      throw new AppError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    return this.repo.updateOrderStatus(orderId, status, actor.id, note);
  }
}
