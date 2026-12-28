import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";
import type {
  CouponRecord,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PricedQuoteLine,
  ShippingAddressSnapshot,
} from "./orders.types.js";

export interface VariantWithProduct {
  variantId: string;
  productId: string;
  productName: string;
  slug: string;
  sku: string;
  productType: "READY_MADE" | "CUSTOMIZABLE";
  isPublished: boolean;
  basePriceInr: number;
  priceOverrideInr: number | null;
  colorName: string;
  colorHex: string;
  size: string;
  gsm: number;
  material: string;
  fit: string;
  availableStock: number;
  isActive: boolean;
  primaryImageUrl: string | null;
}

export interface OrderRepository {
  getVariantsWithProducts(variantIds: string[]): Promise<VariantWithProduct[]>;
  findCouponByCode(code: string): Promise<CouponRecord | null>;
  listCoupons(): Promise<CouponRecord[]>;
  createCoupon(input: Omit<CouponRecord, "id" | "usedCount">): Promise<CouponRecord>;
  findAddressForUser(userId: string, addressId: string): Promise<ShippingAddressSnapshot | null>;
  createOrderWithItems(input: {
    userId: string;
    shippingAddress: ShippingAddressSnapshot;
    notes: string | null;
    couponId: string | null;
    couponCode: string | null;
    subtotalInr: number;
    discountInr: number;
    shippingInr: number;
    taxInr: number;
    totalInr: number;
    lines: PricedQuoteLine[];
  }): Promise<OrderRecord>;
  listOrders(filters: {
    userId?: string;
    status?: OrderStatus;
    page: number;
    limit: number;
  }): Promise<{ orders: OrderRecord[]; total: number }>;
  findOrderById(orderId: string): Promise<OrderRecord | null>;
  cancelOrderAndReleaseStock(orderId: string, note: string): Promise<OrderRecord>;
  updateOrderStatus(orderId: string, status: OrderStatus, actorId: string, note?: string): Promise<OrderRecord>;
}

function mapCoupon(row: Record<string, unknown>): CouponRecord {
  return {
    id: String(row.id),
    code: String(row.code),
    discountType: row.discount_type as "PERCENTAGE" | "FIXED_INR",
    discountValue: Number(row.discount_value),
    minOrderInr: Number(row.min_order_inr ?? 0),
    maxDiscountInr: row.max_discount_inr !== null ? Number(row.max_discount_inr) : null,
    maxUses: row.max_uses !== null ? Number(row.max_uses) : null,
    usedCount: Number(row.used_count ?? 0),
    validFrom: String(row.valid_from),
    validUntil: (row.valid_until as string | null) ?? null,
    isActive: Boolean(row.is_active),
  };
}

function mapOrderItem(row: Record<string, unknown>): OrderItemRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    productId: String(row.product_id),
    variantId: String(row.variant_id),
    designId: (row.design_id as string | null) ?? null,
    designVersionId: (row.design_version_id as string | null) ?? null,
    itemType: row.item_type as "READY_MADE" | "CUSTOM",
    quantity: Number(row.quantity),
    unitPriceInr: Number(row.unit_price_inr),
    lineTotalInr: Number(row.line_total_inr),
    productSnapshot: (row.product_snapshot as Record<string, unknown>) ?? {},
    designSnapshot: (row.design_snapshot as Record<string, unknown> | null) ?? null,
    createdAt: String(row.created_at),
  };
}

function mapOrder(row: Record<string, unknown>, items?: OrderItemRecord[]): OrderRecord {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    userId: (row.user_id as string | null) ?? null,
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as OrderRecord["paymentStatus"],
    subtotalInr: Number(row.subtotal_inr),
    discountInr: Number(row.discount_inr),
    shippingInr: Number(row.shipping_inr),
    taxInr: Number(row.tax_inr),
    totalInr: Number(row.total_inr),
    couponCode: (row.coupon_code as string | null) ?? null,
    shippingAddress: row.shipping_address as ShippingAddressSnapshot,
    notes: (row.notes as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    ...(items ? { items } : {}),
  };
}

export class SupabaseOrderRepository implements OrderRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    }
    return supabase;
  }

  async getVariantsWithProducts(variantIds: string[]): Promise<VariantWithProduct[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("product_variants")
      .select(
        `
        id, sku, color_name, color_hex, size, gsm, price_override_inr, is_active,
        product:products!inner(id, name, slug, product_type, is_published, base_price_inr, material, fit, product_images(url, is_primary)),
        inventory(on_hand, reserved)
      `
      )
      .in("id", variantIds);

    if (error) {
      throw new AppError(500, "VARIANT_LOOKUP_FAILED", error.message);
    }

    return (data ?? []).map((row: Record<string, unknown>) => {
      const prod = row.product as Record<string, unknown>;
      const imgs = (prod.product_images as Array<{ url: string; is_primary: boolean }>) ?? [];
      const primary = imgs.find((i) => i.is_primary)?.url ?? imgs[0]?.url ?? null;
      const invArr = row.inventory as Array<{ on_hand: number; reserved: number }> | { on_hand: number; reserved: number } | null;
      const inv = Array.isArray(invArr) ? invArr[0] : invArr;
      const onHand = Number(inv?.on_hand ?? 0);
      const reserved = Number(inv?.reserved ?? 0);

      return {
        variantId: String(row.id),
        productId: String(prod.id),
        productName: String(prod.name),
        slug: String(prod.slug),
        sku: String(row.sku),
        productType: prod.product_type as "READY_MADE" | "CUSTOMIZABLE",
        isPublished: Boolean(prod.is_published),
        basePriceInr: Number(prod.base_price_inr),
        priceOverrideInr: row.price_override_inr !== null ? Number(row.price_override_inr) : null,
        colorName: String(row.color_name),
        colorHex: String(row.color_hex),
        size: String(row.size),
        gsm: Number(row.gsm),
        material: String(prod.material),
        fit: String(prod.fit),
        availableStock: Math.max(0, onHand - reserved),
        isActive: Boolean(row.is_active),
        primaryImageUrl: primary,
      };
    });
  }

  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .ilike("code", code.trim())
      .maybeSingle();

    if (error) {
      throw new AppError(500, "COUPON_QUERY_FAILED", error.message);
    }
    return data ? mapCoupon(data as Record<string, unknown>) : null;
  }

  async listCoupons(): Promise<CouponRecord[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError(500, "COUPON_QUERY_FAILED", error.message);
    }
    return (data ?? []).map((r) => mapCoupon(r as Record<string, unknown>));
  }

  async createCoupon(input: Omit<CouponRecord, "id" | "usedCount">): Promise<CouponRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        code: input.code.toUpperCase(),
        discount_type: input.discountType,
        discount_value: input.discountValue,
        min_order_inr: input.minOrderInr,
        max_discount_inr: input.maxDiscountInr,
        max_uses: input.maxUses,
        valid_from: input.validFrom,
        valid_until: input.validUntil,
        is_active: input.isActive,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(400, "COUPON_CREATE_FAILED", error?.message || "Could not create coupon.");
    }
    return mapCoupon(data as Record<string, unknown>);
  }

  async findAddressForUser(
    userId: string,
    addressId: string
  ): Promise<ShippingAddressSnapshot | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("addresses")
      .select("*")
      .eq("id", addressId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "ADDRESS_LOOKUP_FAILED", error.message);
    }
    if (!data) return null;
    return {
      fullName: String(data.full_name),
      phone: String(data.phone),
      addressLine1: String(data.address_line1),
      addressLine2: (data.address_line2 as string | null) ?? null,
      city: String(data.city),
      state: String(data.state),
      postalCode: String(data.postal_code),
      country: String(data.country ?? "India"),
    };
  }

  async createOrderWithItems(input: {
    userId: string;
    shippingAddress: ShippingAddressSnapshot;
    notes: string | null;
    couponId: string | null;
    couponCode: string | null;
    subtotalInr: number;
    discountInr: number;
    shippingInr: number;
    taxInr: number;
    totalInr: number;
    lines: PricedQuoteLine[];
  }): Promise<OrderRecord> {
    const supabase = this.requireClient();

    const { data: orderRow, error: orderErr } = await supabase
      .from("orders")
      .insert({
        user_id: input.userId,
        subtotal_inr: input.subtotalInr,
        discount_inr: input.discountInr,
        shipping_inr: input.shippingInr,
        tax_inr: input.taxInr,
        total_inr: input.totalInr,
        coupon_code: input.couponCode,
        shipping_address: input.shippingAddress,
        notes: input.notes,
      })
      .select("*")
      .single();

    if (orderErr || !orderRow) {
      throw new AppError(500, "ORDER_CREATE_FAILED", orderErr?.message || "Failed to create order.");
    }

    const orderId = String(orderRow.id);

    const { data: itemRows, error: itemErr } = await supabase
      .from("order_items")
      .insert(
        input.lines.map((line) => ({
          order_id: orderId,
          product_id: line.productId,
          variant_id: line.variantId,
          design_id: line.designId,
          design_version_id: line.designVersionId,
          item_type: line.itemType,
          quantity: line.quantity,
          unit_price_inr: line.unitPriceInr,
          line_total_inr: line.lineTotalInr,
          product_snapshot: line.productSnapshot,
          design_snapshot: line.designSnapshot,
        }))
      )
      .select("*");

    if (itemErr) {
      await supabase.from("orders").delete().eq("id", orderId);
      throw new AppError(500, "ORDER_ITEMS_FAILED", itemErr.message);
    }

    const { error: reserveErr } = await supabase.rpc("d19_reserve_order_stock", {
      p_order_id: orderId,
    });

    if (reserveErr) {
      await supabase.from("orders").delete().eq("id", orderId);
      throw new AppError(409, "INSUFFICIENT_STOCK", reserveErr.message);
    }

    if (input.couponId && input.discountInr > 0) {
      await supabase.from("coupon_redemptions").insert({
        coupon_id: input.couponId,
        order_id: orderId,
        user_id: input.userId,
        discount_applied_inr: input.discountInr,
      });
      const coupon = input.couponCode ? await this.findCouponByCode(input.couponCode) : null;
      if (coupon) {
        await supabase
          .from("coupons")
          .update({ used_count: coupon.usedCount + 1 })
          .eq("id", coupon.id);
      }
    }

    return mapOrder(
      orderRow as Record<string, unknown>,
      (itemRows ?? []).map((r) => mapOrderItem(r as Record<string, unknown>))
    );
  }

  async listOrders(filters: {
    userId?: string;
    status?: OrderStatus;
    page: number;
    limit: number;
  }): Promise<{ orders: OrderRecord[]; total: number }> {
    const supabase = this.requireClient();
    const from = (filters.page - 1) * filters.limit;
    const to = from + filters.limit - 1;

    let query = supabase
      .from("orders")
      .select("*, order_items(*)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);

    if (filters.userId) query = query.eq("user_id", filters.userId);
    if (filters.status) query = query.eq("status", filters.status);

    const { data, count, error } = await query;
    if (error) {
      throw new AppError(500, "ORDER_QUERY_FAILED", error.message);
    }

    const orders = (data ?? []).map((row: Record<string, unknown>) => {
      const itemsRaw = (row.order_items as Record<string, unknown>[]) ?? [];
      return mapOrder(row, itemsRaw.map(mapOrderItem));
    });

    return { orders, total: count ?? orders.length };
  }

  async findOrderById(orderId: string): Promise<OrderRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("id", orderId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "ORDER_QUERY_FAILED", error.message);
    }
    if (!data) return null;
    const itemsRaw = ((data as Record<string, unknown>).order_items as Record<string, unknown>[]) ?? [];
    return mapOrder(data as Record<string, unknown>, itemsRaw.map(mapOrderItem));
  }

  async cancelOrderAndReleaseStock(orderId: string, note: string): Promise<OrderRecord> {
    const supabase = this.requireClient();

    // Release active reservations back to inventory
    const { data: reservations } = await supabase
      .from("stock_reservations")
      .select("*")
      .eq("order_id", orderId)
      .eq("status", "RESERVED");

    for (const res of reservations ?? []) {
      if (res.inventory_id) {
        const { data: inv } = await supabase
          .from("inventory")
          .select("id, reserved")
          .eq("id", res.inventory_id)
          .single();
        if (inv) {
          await supabase
            .from("inventory")
            .update({ reserved: Math.max(0, Number(inv.reserved) - Number(res.quantity)) })
            .eq("id", inv.id);

          await supabase.from("inventory_movements").insert({
            inventory_id: inv.id,
            movement_type: "RELEASE",
            quantity_delta: Number(res.quantity),
            reference_type: "ORDER_CANCEL",
            reference_id: orderId,
            notes: note,
          });
        }
      }
      await supabase.from("stock_reservations").update({ status: "RELEASED" }).eq("id", res.id);
    }

    const { data, error } = await supabase
      .from("orders")
      .update({ status: "CANCELLED" })
      .eq("id", orderId)
      .select("*, order_items(*)")
      .single();

    if (error || !data) {
      throw new AppError(500, "ORDER_CANCEL_FAILED", error?.message || "Failed to cancel order.");
    }
    const itemsRaw = ((data as Record<string, unknown>).order_items as Record<string, unknown>[]) ?? [];
    return mapOrder(data as Record<string, unknown>, itemsRaw.map(mapOrderItem));
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    actorId: string,
    note?: string
  ): Promise<OrderRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("orders")
      .update({ status })
      .eq("id", orderId)
      .select("*, order_items(*)")
      .single();

    if (error || !data) {
      throw new AppError(500, "ORDER_UPDATE_FAILED", error?.message || "Failed to update order status.");
    }

    await supabase.from("audit_logs").insert({
      actor_user_id: actorId,
      action: "ORDER_STATUS_UPDATED",
      entity_type: "ORDER",
      entity_id: orderId,
      new_values: { status, note: note ?? null },
    });

    const itemsRaw = ((data as Record<string, unknown>).order_items as Record<string, unknown>[]) ?? [];
    return mapOrder(data as Record<string, unknown>, itemsRaw.map(mapOrderItem));
  }
}
