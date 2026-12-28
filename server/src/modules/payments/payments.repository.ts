import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: "RAZORPAY";
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  razorpaySignature: string | null;
  amountInr: number;
  currency: string;
  status: "CREATED" | "AUTHORIZED" | "CAPTURED" | "FAILED" | "REFUNDED";
  refundId: string | null;
  refundAmountInr: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRepository {
  createPaymentAttempt(input: {
    orderId: string;
    razorpayOrderId: string;
    amountInr: number;
    rawPayload: Record<string, unknown>;
  }): Promise<PaymentRecord>;
  findByOrderId(orderId: string): Promise<PaymentRecord | null>;
  findByRazorpayOrderId(razorpayOrderId: string): Promise<PaymentRecord | null>;
  confirmOrderPaidAtomic(input: {
    orderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string | null;
    eventId?: string | null;
  }): Promise<{ alreadyProcessed: boolean; jobsCreated: number }>;
  markPaymentFailed(orderId: string, rawPayload: Record<string, unknown>): Promise<void>;
  markRefundProcessed(input: {
    paymentId: string;
    orderId: string;
    refundId: string;
    refundAmountInr: number;
    actorId: string;
    reason: string;
  }): Promise<PaymentRecord>;
}

function mapPayment(row: Record<string, unknown>): PaymentRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    provider: "RAZORPAY",
    razorpayOrderId: (row.razorpay_order_id as string | null) ?? null,
    razorpayPaymentId: (row.razorpay_payment_id as string | null) ?? null,
    razorpaySignature: (row.razorpay_signature as string | null) ?? null,
    amountInr: Number(row.amount_inr),
    currency: String(row.currency ?? "INR"),
    status: row.status as PaymentRecord["status"],
    refundId: (row.refund_id as string | null) ?? null,
    refundAmountInr: row.refund_amount_inr !== null ? Number(row.refund_amount_inr) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export class SupabasePaymentRepository implements PaymentRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    }
    return supabase;
  }

  async createPaymentAttempt(input: {
    orderId: string;
    razorpayOrderId: string;
    amountInr: number;
    rawPayload: Record<string, unknown>;
  }): Promise<PaymentRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("payments")
      .insert({
        order_id: input.orderId,
        razorpay_order_id: input.razorpayOrderId,
        amount_inr: input.amountInr,
        currency: "INR",
        status: "CREATED",
        raw_payload: input.rawPayload,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(500, "PAYMENT_RECORD_FAILED", error?.message || "Could not record payment.");
    }
    return mapPayment(data as Record<string, unknown>);
  }

  async findByOrderId(orderId: string): Promise<PaymentRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("payments")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "PAYMENT_QUERY_FAILED", error.message);
    }
    return data ? mapPayment(data as Record<string, unknown>) : null;
  }

  async findByRazorpayOrderId(razorpayOrderId: string): Promise<PaymentRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("payments")
      .select("*")
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "PAYMENT_QUERY_FAILED", error.message);
    }
    return data ? mapPayment(data as Record<string, unknown>) : null;
  }

  async confirmOrderPaidAtomic(input: {
    orderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string | null;
    eventId?: string | null;
  }): Promise<{ alreadyProcessed: boolean; jobsCreated: number }> {
    const supabase = this.requireClient();
    const { data, error } = await supabase.rpc("d19_confirm_paid_order", {
      p_order_id: input.orderId,
      p_razorpay_payment_id: input.razorpayPaymentId,
      p_event_id: input.eventId ?? null,
    });

    if (error) {
      throw new AppError(500, "PAYMENT_CONFIRM_FAILED", error.message);
    }

    if (input.razorpaySignature) {
      await supabase
        .from("payments")
        .update({ razorpay_signature: input.razorpaySignature })
        .eq("order_id", input.orderId);
    }

    const resObj = (data as Record<string, unknown>) ?? {};
    return {
      alreadyProcessed: Boolean(resObj.already_processed),
      jobsCreated: Number(resObj.jobs_created ?? 0),
    };
  }

  async markPaymentFailed(orderId: string, rawPayload: Record<string, unknown>): Promise<void> {
    const supabase = this.requireClient();
    await supabase
      .from("payments")
      .update({ status: "FAILED", raw_payload: rawPayload })
      .eq("order_id", orderId)
      .neq("status", "CAPTURED");

    await supabase
      .from("orders")
      .update({ payment_status: "FAILED" })
      .eq("id", orderId)
      .eq("payment_status", "PENDING");
  }

  async markRefundProcessed(input: {
    paymentId: string;
    orderId: string;
    refundId: string;
    refundAmountInr: number;
    actorId: string;
    reason: string;
  }): Promise<PaymentRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("payments")
      .update({
        status: "REFUNDED",
        refund_id: input.refundId,
        refund_amount_inr: input.refundAmountInr,
      })
      .eq("id", input.paymentId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(500, "REFUND_UPDATE_FAILED", error?.message || "Could not persist refund.");
    }

    await supabase
      .from("orders")
      .update({ payment_status: "REFUNDED", status: "REFUNDED" })
      .eq("id", input.orderId);

    await supabase.from("audit_logs").insert({
      actor_user_id: input.actorId,
      action: "PAYMENT_REFUNDED",
      entity_type: "PAYMENT",
      entity_id: input.paymentId,
      new_values: {
        orderId: input.orderId,
        refundId: input.refundId,
        refundAmountInr: input.refundAmountInr,
        reason: input.reason,
      },
    });

    return mapPayment(data as Record<string, unknown>);
  }
}
