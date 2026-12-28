import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";

export type ProductionJobStatus =
  | "PENDING"
  | "DESIGN_REVIEW"
  | "STOCK_RESERVED"
  | "ALLOCATED"
  | "PRINTING"
  | "QUALITY_CHECK"
  | "REPRINT_REQUIRED"
  | "APPROVED"
  | "PACKING"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELLED";

export interface ProductionJobRecord {
  id: string;
  jobNumber: string;
  orderId: string;
  orderItemId: string;
  productId: string;
  variantId: string;
  sku: string;
  size: string;
  colorName: string;
  quantity: number;
  printMethod: string;
  frontPrintFile: string | null;
  backPrintFile: string | null;
  sleevePrintFiles: Record<string, unknown>;
  productionNotes: string | null;
  assignedTo: string | null;
  status: ProductionJobStatus;
  qualityStatus: "PENDING" | "APPROVED" | "REJECTED";
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ALLOWED_JOB_TRANSITIONS: Record<ProductionJobStatus, ProductionJobStatus[]> = {
  PENDING: ["DESIGN_REVIEW", "STOCK_RESERVED", "ALLOCATED", "CANCELLED"],
  DESIGN_REVIEW: ["STOCK_RESERVED", "ALLOCATED", "CANCELLED"],
  STOCK_RESERVED: ["ALLOCATED", "CANCELLED"],
  ALLOCATED: ["PRINTING", "PACKING", "CANCELLED"],
  PRINTING: ["QUALITY_CHECK", "REPRINT_REQUIRED", "CANCELLED"],
  QUALITY_CHECK: ["APPROVED", "REPRINT_REQUIRED"],
  REPRINT_REQUIRED: ["PRINTING", "CANCELLED"],
  APPROVED: ["PACKING"],
  PACKING: ["DISPATCHED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export interface ProductionRepository {
  listJobs(status?: ProductionJobStatus): Promise<ProductionJobRecord[]>;
  findJobById(jobId: string): Promise<{
    job: ProductionJobRecord;
    events: Array<Record<string, unknown>>;
    materials: Array<Record<string, unknown>>;
  } | null>;
  transitionJob(input: {
    jobId: string;
    toStatus: ProductionJobStatus;
    qualityStatus?: "PENDING" | "APPROVED" | "REJECTED";
    notes?: string;
    assignedTo?: string | null;
    actorId: string;
  }): Promise<ProductionJobRecord>;
  recordMaterialUsage(input: {
    jobId: string;
    materialId: string;
    quantityUsed: number;
    notes?: string;
    actorId: string;
  }): Promise<Record<string, unknown>>;
}

function mapJob(row: Record<string, unknown>): ProductionJobRecord {
  return {
    id: String(row.id),
    jobNumber: String(row.job_number),
    orderId: String(row.order_id),
    orderItemId: String(row.order_item_id),
    productId: String(row.product_id),
    variantId: String(row.variant_id),
    sku: String(row.sku),
    size: String(row.size),
    colorName: String(row.color_name),
    quantity: Number(row.quantity),
    printMethod: String(row.print_method),
    frontPrintFile: (row.front_print_file as string | null) ?? null,
    backPrintFile: (row.back_print_file as string | null) ?? null,
    sleevePrintFiles: (row.sleeve_print_files as Record<string, unknown>) ?? {},
    productionNotes: (row.production_notes as string | null) ?? null,
    assignedTo: (row.assigned_to as string | null) ?? null,
    status: row.status as ProductionJobStatus,
    qualityStatus: row.quality_status as ProductionJobRecord["qualityStatus"],
    startedAt: (row.started_at as string | null) ?? null,
    completedAt: (row.completed_at as string | null) ?? null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export class SupabaseProductionRepository implements ProductionRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    }
    return supabase;
  }

  async listJobs(status?: ProductionJobStatus): Promise<ProductionJobRecord[]> {
    const supabase = this.requireClient();
    let query = supabase
      .from("production_jobs")
      .select("*")
      .order("created_at", { ascending: false });
    if (status) query = query.eq("status", status);

    const { data, error } = await query;
    if (error) throw new AppError(500, "PRODUCTION_QUERY_FAILED", error.message);
    return (data ?? []).map((r) => mapJob(r as Record<string, unknown>));
  }

  async findJobById(jobId: string) {
    const supabase = this.requireClient();
    const { data: jobRow, error } = await supabase
      .from("production_jobs")
      .select("*")
      .eq("id", jobId)
      .maybeSingle();

    if (error) throw new AppError(500, "PRODUCTION_QUERY_FAILED", error.message);
    if (!jobRow) return null;

    const [{ data: events }, { data: materials }] = await Promise.all([
      supabase
        .from("production_job_events")
        .select("*")
        .eq("production_job_id", jobId)
        .order("created_at", { ascending: true }),
      supabase
        .from("production_materials")
        .select("*, material:materials(sku, name, unit)")
        .eq("production_job_id", jobId)
        .order("created_at", { ascending: false }),
    ]);

    return {
      job: mapJob(jobRow as Record<string, unknown>),
      events: (events ?? []) as Array<Record<string, unknown>>,
      materials: (materials ?? []) as Array<Record<string, unknown>>,
    };
  }

  async transitionJob(input: {
    jobId: string;
    toStatus: ProductionJobStatus;
    qualityStatus?: "PENDING" | "APPROVED" | "REJECTED";
    notes?: string;
    assignedTo?: string | null;
    actorId: string;
  }): Promise<ProductionJobRecord> {
    const supabase = this.requireClient();
    const found = await this.findJobById(input.jobId);
    if (!found) {
      throw new AppError(404, "JOB_NOT_FOUND", "Production job not found.");
    }

    const fromStatus = found.job.status;
    const allowed = ALLOWED_JOB_TRANSITIONS[fromStatus] ?? [];
    if (!allowed.includes(input.toStatus)) {
      throw new AppError(
        409,
        "INVALID_JOB_TRANSITION",
        `Cannot transition production job from ${fromStatus} to ${input.toStatus}.`
      );
    }

    const patch: Record<string, unknown> = { status: input.toStatus };
    if (input.qualityStatus) patch.quality_status = input.qualityStatus;
    else if (input.toStatus === "APPROVED") patch.quality_status = "APPROVED";
    else if (input.toStatus === "REPRINT_REQUIRED") patch.quality_status = "REJECTED";

    if (input.assignedTo !== undefined) patch.assigned_to = input.assignedTo;
    if (input.notes) patch.production_notes = input.notes;
    if (input.toStatus === "PRINTING" && !found.job.startedAt) {
      patch.started_at = new Date().toISOString();
    }
    if (input.toStatus === "DELIVERED" || input.toStatus === "DISPATCHED") {
      patch.completed_at = new Date().toISOString();
    }

    const { data: updated, error } = await supabase
      .from("production_jobs")
      .update(patch)
      .eq("id", input.jobId)
      .select("*")
      .single();

    if (error || !updated) {
      throw new AppError(500, "PRODUCTION_UPDATE_FAILED", error?.message || "Failed to update job.");
    }

    await supabase.from("production_job_events").insert({
      production_job_id: input.jobId,
      from_status: fromStatus,
      to_status: input.toStatus,
      quality_status: String(patch.quality_status ?? found.job.qualityStatus),
      notes: input.notes ?? null,
      actor_id: input.actorId,
    });

    // Reflect high-level stage onto parent order status cleanly
    const orderStatusMap: Partial<Record<ProductionJobStatus, string>> = {
      PRINTING: "IN_PRODUCTION",
      QUALITY_CHECK: "QUALITY_CHECK",
      PACKING: "PACKED",
      DISPATCHED: "DISPATCHED",
      DELIVERED: "DELIVERED",
    };
    const nextOrderStatus = orderStatusMap[input.toStatus];
    if (nextOrderStatus) {
      await supabase
        .from("orders")
        .update({ status: nextOrderStatus })
        .eq("id", found.job.orderId);
    }

    return mapJob(updated as Record<string, unknown>);
  }

  async recordMaterialUsage(input: {
    jobId: string;
    materialId: string;
    quantityUsed: number;
    notes?: string;
    actorId: string;
  }): Promise<Record<string, unknown>> {
    const supabase = this.requireClient();
    const { data: mat } = await supabase
      .from("materials")
      .select("id, on_hand")
      .eq("id", input.materialId)
      .maybeSingle();

    if (!mat) {
      throw new AppError(404, "MATERIAL_NOT_FOUND", "Material record not found.");
    }
    const nextOnHand = Number(mat.on_hand) - input.quantityUsed;
    if (nextOnHand < 0) {
      throw new AppError(409, "INSUFFICIENT_MATERIAL", "Not enough material stock on hand.");
    }

    await supabase
      .from("materials")
      .update({ on_hand: nextOnHand })
      .eq("id", input.materialId);

    const { data: row, error } = await supabase
      .from("production_materials")
      .insert({
        production_job_id: input.jobId,
        material_id: input.materialId,
        quantity_used: input.quantityUsed,
        notes: input.notes ?? null,
        recorded_by: input.actorId,
      })
      .select("*")
      .single();

    if (error || !row) throw new AppError(500, "MATERIAL_USAGE_FAILED", error?.message || "Failed.");

    await supabase.from("material_movements").insert({
      material_id: input.materialId,
      movement_type: "CONSUMPTION",
      quantity_delta: -input.quantityUsed,
      reference_type: "PRODUCTION_JOB",
      reference_id: input.jobId,
      notes: input.notes ?? "Consumed on production job",
      created_by: input.actorId,
    });

    return row as Record<string, unknown>;
  }
}

export class ProductionService {
  constructor(private readonly repo: ProductionRepository) {}

  listJobs(status?: ProductionJobStatus) {
    return this.repo.listJobs(status);
  }

  async getJob(jobId: string) {
    const found = await this.repo.findJobById(jobId);
    if (!found) {
      throw new AppError(404, "JOB_NOT_FOUND", "Production job not found.");
    }
    return found;
  }

  transitionJob(input: Parameters<ProductionRepository["transitionJob"]>[0]) {
    return this.repo.transitionJob(input);
  }

  recordMaterialUsage(input: Parameters<ProductionRepository["recordMaterialUsage"]>[0]) {
    return this.repo.recordMaterialUsage(input);
  }
}
