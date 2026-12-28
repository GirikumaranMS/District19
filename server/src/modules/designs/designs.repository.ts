import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";
import type {
  DesignAssetRef,
  DesignDpiWarning,
  DesignPrintExport,
  DesignRecord,
  DesignVersionRecord,
} from "./designs.types.js";

export interface DesignRepository {
  listByUser(userId: string): Promise<DesignRecord[]>;
  findById(designId: string): Promise<DesignRecord | null>;
  listVersions(designId: string): Promise<DesignVersionRecord[]>;
  findVersionById(designId: string, versionId: string): Promise<DesignVersionRecord | null>;
  createDesign(input: {
    userId: string;
    productId: string;
    title: string;
    garmentColor: string;
    garmentSize: string;
    previewUrl: string | null;
  }): Promise<DesignRecord>;
  updateDesign(
    designId: string,
    patch: Partial<
      Pick<DesignRecord, "title" | "garmentColor" | "garmentSize" | "previewUrl" | "currentVersionId" | "isArchived">
    >
  ): Promise<DesignRecord>;
  deleteDesign(designId: string): Promise<void>;
  createVersion(input: {
    designId: string;
    schemaVersion: number;
    canvasJson: Record<string, unknown>;
    viewConfigs: Record<string, unknown>;
    assetRefs: DesignAssetRef[];
    dpiWarnings: DesignDpiWarning[];
    previewUrl: string | null;
    createdBy: string;
  }): Promise<DesignVersionRecord>;
  updateVersionExports(
    versionId: string,
    printExports: Record<string, DesignPrintExport>,
    isValidated: boolean
  ): Promise<DesignVersionRecord>;
}

function mapVersion(row: Record<string, unknown>): DesignVersionRecord {
  return {
    id: String(row.id),
    designId: String(row.design_id),
    versionNumber: Number(row.version_number),
    schemaVersion: Number(row.schema_version ?? 1),
    canvasJson: (row.canvas_json as Record<string, unknown>) ?? {},
    viewConfigs: (row.view_configs as Record<string, unknown>) ?? {},
    assetRefs: (row.asset_refs as DesignAssetRef[]) ?? [],
    printExports: (row.print_exports as Record<string, DesignPrintExport> | null) ?? null,
    previewUrl: (row.preview_url as string | null) ?? null,
    dpiWarnings: (row.dpi_warnings as DesignDpiWarning[]) ?? [],
    isValidated: Boolean(row.is_validated),
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
  };
}

function mapDesign(
  row: Record<string, unknown>,
  currentVersion?: DesignVersionRecord | null
): DesignRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    productId: String(row.product_id),
    title: String(row.title),
    garmentColor: String(row.garment_color),
    garmentSize: String(row.garment_size),
    currentVersionId: (row.current_version_id as string | null) ?? null,
    previewUrl: (row.preview_url as string | null) ?? null,
    isArchived: Boolean(row.is_archived),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    ...(currentVersion !== undefined ? { currentVersion } : {}),
  };
}

export class SupabaseDesignRepository implements DesignRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    }
    return supabase;
  }

  async listByUser(userId: string): Promise<DesignRecord[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("designs")
      .select("*")
      .eq("user_id", userId)
      .eq("is_archived", false)
      .order("updated_at", { ascending: false });

    if (error) {
      throw new AppError(500, "DESIGN_QUERY_FAILED", error.message);
    }
    return (data ?? []).map((row) => mapDesign(row as Record<string, unknown>));
  }

  async findById(designId: string): Promise<DesignRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("designs")
      .select("*")
      .eq("id", designId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "DESIGN_QUERY_FAILED", error.message);
    }
    if (!data) return null;

    let currentVersion: DesignVersionRecord | null = null;
    if (data.current_version_id) {
      currentVersion = await this.findVersionById(designId, String(data.current_version_id));
    }
    return mapDesign(data as Record<string, unknown>, currentVersion);
  }

  async listVersions(designId: string): Promise<DesignVersionRecord[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("design_versions")
      .select("*")
      .eq("design_id", designId)
      .order("version_number", { ascending: false });

    if (error) {
      throw new AppError(500, "DESIGN_VERSION_QUERY_FAILED", error.message);
    }
    return (data ?? []).map((row) => mapVersion(row as Record<string, unknown>));
  }

  async findVersionById(designId: string, versionId: string): Promise<DesignVersionRecord | null> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("design_versions")
      .select("*")
      .eq("design_id", designId)
      .eq("id", versionId)
      .maybeSingle();

    if (error) {
      throw new AppError(500, "DESIGN_VERSION_QUERY_FAILED", error.message);
    }
    return data ? mapVersion(data as Record<string, unknown>) : null;
  }

  async createDesign(input: {
    userId: string;
    productId: string;
    title: string;
    garmentColor: string;
    garmentSize: string;
    previewUrl: string | null;
  }): Promise<DesignRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("designs")
      .insert({
        user_id: input.userId,
        product_id: input.productId,
        title: input.title,
        garment_color: input.garmentColor,
        garment_size: input.garmentSize,
        preview_url: input.previewUrl,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(500, "DESIGN_CREATE_FAILED", error?.message || "Failed to create design.");
    }
    return mapDesign(data as Record<string, unknown>, null);
  }

  async updateDesign(
    designId: string,
    patch: Partial<
      Pick<DesignRecord, "title" | "garmentColor" | "garmentSize" | "previewUrl" | "currentVersionId" | "isArchived">
    >
  ): Promise<DesignRecord> {
    const supabase = this.requireClient();
    const updates: Record<string, unknown> = {};
    if (patch.title !== undefined) updates.title = patch.title;
    if (patch.garmentColor !== undefined) updates.garment_color = patch.garmentColor;
    if (patch.garmentSize !== undefined) updates.garment_size = patch.garmentSize;
    if (patch.previewUrl !== undefined) updates.preview_url = patch.previewUrl;
    if (patch.currentVersionId !== undefined) updates.current_version_id = patch.currentVersionId;
    if (patch.isArchived !== undefined) updates.is_archived = patch.isArchived;

    const { data, error } = await supabase
      .from("designs")
      .update(updates)
      .eq("id", designId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(500, "DESIGN_UPDATE_FAILED", error?.message || "Failed to update design.");
    }
    return mapDesign(data as Record<string, unknown>);
  }

  async deleteDesign(designId: string): Promise<void> {
    const supabase = this.requireClient();
    const { error } = await supabase.from("designs").delete().eq("id", designId);
    if (error) {
      // If referenced by order_items ON DELETE SET NULL is on designs, wait: delete is safe,
      // or soft archive if DB constraint blocks
      throw new AppError(500, "DESIGN_DELETE_FAILED", error.message);
    }
  }

  async createVersion(input: {
    designId: string;
    schemaVersion: number;
    canvasJson: Record<string, unknown>;
    viewConfigs: Record<string, unknown>;
    assetRefs: DesignAssetRef[];
    dpiWarnings: DesignDpiWarning[];
    previewUrl: string | null;
    createdBy: string;
  }): Promise<DesignVersionRecord> {
    const supabase = this.requireClient();
    const { data: latestRow } = await supabase
      .from("design_versions")
      .select("version_number")
      .eq("design_id", input.designId)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVersion = Number(latestRow?.version_number ?? 0) + 1;

    const { data, error } = await supabase
      .from("design_versions")
      .insert({
        design_id: input.designId,
        version_number: nextVersion,
        schema_version: input.schemaVersion,
        canvas_json: input.canvasJson,
        view_configs: input.viewConfigs,
        asset_refs: input.assetRefs,
        dpi_warnings: input.dpiWarnings,
        preview_url: input.previewUrl,
        is_validated: false,
        created_by: input.createdBy,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        500,
        "DESIGN_VERSION_CREATE_FAILED",
        error?.message || "Failed to save design version."
      );
    }
    return mapVersion(data as Record<string, unknown>);
  }

  async updateVersionExports(
    versionId: string,
    printExports: Record<string, DesignPrintExport>,
    isValidated: boolean
  ): Promise<DesignVersionRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("design_versions")
      .update({
        print_exports: printExports,
        is_validated: isValidated,
      })
      .eq("id", versionId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        500,
        "DESIGN_EXPORT_UPDATE_FAILED",
        error?.message || "Failed to save production export metadata."
      );
    }
    return mapVersion(data as Record<string, unknown>);
  }
}
