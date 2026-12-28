import { getSupabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../utils/api-response.js";

export type MovementType =
  | "OPENING"
  | "PURCHASE"
  | "ADJUSTMENT"
  | "RESERVATION"
  | "RELEASE"
  | "CONSUMPTION"
  | "DAMAGED"
  | "RETURN";

export interface InventoryItemRecord {
  id: string;
  variantId: string;
  sku: string;
  productName: string;
  colorName: string;
  size: string;
  openingStock: number;
  onHand: number;
  reserved: number;
  available: number;
  damaged: number;
  reorderLevel: number;
  lowStock: boolean;
}

export interface MaterialRecord {
  id: string;
  sku: string;
  name: string;
  category: "BLANK_GARMENT" | "PRINT_MATERIAL" | "PACKAGING";
  unit: string;
  onHand: number;
  reserved: number;
  reorderLevel: number;
  unitCostInr: number;
  lowStock: boolean;
}

export interface InventoryRepository {
  listInventory(): Promise<InventoryItemRecord[]>;
  adjustInventory(input: {
    inventoryId: string;
    movementType: MovementType;
    quantityDelta: number;
    notes: string;
    actorId: string;
  }): Promise<InventoryItemRecord>;
  listInventoryMovements(inventoryId: string): Promise<Array<Record<string, unknown>>>;
  listMaterials(): Promise<MaterialRecord[]>;
  createMaterial(input: {
    sku: string;
    name: string;
    category: "BLANK_GARMENT" | "PRINT_MATERIAL" | "PACKAGING";
    unit: string;
    onHand: number;
    reorderLevel: number;
    unitCostInr: number;
  }): Promise<MaterialRecord>;
  adjustMaterial(input: {
    materialId: string;
    movementType: MovementType;
    quantityDelta: number;
    notes: string;
    actorId: string;
  }): Promise<MaterialRecord>;
}

export class SupabaseInventoryRepository implements InventoryRepository {
  private requireClient() {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      throw new AppError(503, "SERVICE_UNAVAILABLE", "Supabase backend is not configured.");
    }
    return supabase;
  }

  async listInventory(): Promise<InventoryItemRecord[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("inventory")
      .select(
        "*, variant:product_variants!inner(color_name, size, product:products!inner(name))"
      )
      .order("sku", { ascending: true });

    if (error) throw new AppError(500, "INVENTORY_QUERY_FAILED", error.message);

    return (data ?? []).map((row: Record<string, unknown>) => {
      const variant = row.variant as Record<string, unknown>;
      const product = variant.product as Record<string, unknown>;
      const onHand = Number(row.on_hand);
      const reserved = Number(row.reserved);
      const available = Math.max(0, onHand - reserved);
      const reorderLevel = Number(row.reorder_level);
      return {
        id: String(row.id),
        variantId: String(row.variant_id),
        sku: String(row.sku),
        productName: String(product.name),
        colorName: String(variant.color_name),
        size: String(variant.size),
        openingStock: Number(row.opening_stock),
        onHand,
        reserved,
        available,
        damaged: Number(row.damaged),
        reorderLevel,
        lowStock: available <= reorderLevel,
      };
    });
  }

  async adjustInventory(input: {
    inventoryId: string;
    movementType: MovementType;
    quantityDelta: number;
    notes: string;
    actorId: string;
  }): Promise<InventoryItemRecord> {
    const supabase = this.requireClient();
    const { data: current, error: fetchErr } = await supabase
      .from("inventory")
      .select("*")
      .eq("id", input.inventoryId)
      .maybeSingle();

    if (fetchErr || !current) {
      throw new AppError(404, "INVENTORY_NOT_FOUND", "Inventory SKU record not found.");
    }

    const nextOnHand = Number(current.on_hand) + input.quantityDelta;
    if (nextOnHand < Number(current.reserved)) {
      throw new AppError(
        409,
        "BELOW_RESERVED",
        `Cannot reduce on-hand stock (${nextOnHand}) below reserved quantity (${current.reserved}).`
      );
    }

    const nextDamaged =
      input.movementType === "DAMAGED"
        ? Number(current.damaged) + Math.abs(input.quantityDelta)
        : Number(current.damaged);

    const { error: updErr } = await supabase
      .from("inventory")
      .update({ on_hand: nextOnHand, damaged: nextDamaged })
      .eq("id", input.inventoryId);

    if (updErr) throw new AppError(500, "INVENTORY_UPDATE_FAILED", updErr.message);

    await supabase.from("inventory_movements").insert({
      inventory_id: input.inventoryId,
      movement_type: input.movementType,
      quantity_delta: input.quantityDelta,
      reference_type: "ADMIN_ADJUSTMENT",
      notes: input.notes,
      created_by: input.actorId,
    });

    await supabase.from("audit_logs").insert({
      actor_id: input.actorId,
      action: "INVENTORY_ADJUSTED",
      entity_type: "INVENTORY",
      entity_id: input.inventoryId,
      before_state: { onHand: current.on_hand, damaged: current.damaged },
      after_state: { onHand: nextOnHand, damaged: nextDamaged, movementType: input.movementType },
    });

    const all = await this.listInventory();
    return all.find((i) => i.id === input.inventoryId)!;
  }

  async listInventoryMovements(inventoryId: string): Promise<Array<Record<string, unknown>>> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("inventory_movements")
      .select("*")
      .eq("inventory_id", inventoryId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw new AppError(500, "MOVEMENT_QUERY_FAILED", error.message);
    return (data ?? []) as Array<Record<string, unknown>>;
  }

  async listMaterials(): Promise<MaterialRecord[]> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("materials")
      .select("*")
      .eq("is_active", true)
      .order("name", { ascending: true });

    if (error) throw new AppError(500, "MATERIALS_QUERY_FAILED", error.message);
    return (data ?? []).map((r: Record<string, unknown>) => {
      const onHand = Number(r.on_hand);
      const reorderLevel = Number(r.reorder_level);
      return {
        id: String(r.id),
        sku: String(r.sku),
        name: String(r.name),
        category: r.category as MaterialRecord["category"],
        unit: String(r.unit),
        onHand,
        reserved: Number(r.reserved),
        reorderLevel,
        unitCostInr: Number(r.unit_cost_inr),
        lowStock: onHand <= reorderLevel,
      };
    });
  }

  async createMaterial(input: {
    sku: string;
    name: string;
    category: "BLANK_GARMENT" | "PRINT_MATERIAL" | "PACKAGING";
    unit: string;
    onHand: number;
    reorderLevel: number;
    unitCostInr: number;
  }): Promise<MaterialRecord> {
    const supabase = this.requireClient();
    const { data, error } = await supabase
      .from("materials")
      .insert({
        sku: input.sku,
        name: input.name,
        category: input.category,
        unit: input.unit,
        on_hand: input.onHand,
        reorder_level: input.reorderLevel,
        unit_cost_inr: input.unitCostInr,
      })
      .select("*")
      .single();

    if (error || !data) throw new AppError(400, "MATERIAL_CREATE_FAILED", error?.message || "Failed.");
    return {
      id: String(data.id),
      sku: String(data.sku),
      name: String(data.name),
      category: data.category as MaterialRecord["category"],
      unit: String(data.unit),
      onHand: Number(data.on_hand),
      reserved: Number(data.reserved),
      reorderLevel: Number(data.reorder_level),
      unitCostInr: Number(data.unit_cost_inr),
      lowStock: Number(data.on_hand) <= Number(data.reorder_level),
    };
  }

  async adjustMaterial(input: {
    materialId: string;
    movementType: MovementType;
    quantityDelta: number;
    notes: string;
    actorId: string;
  }): Promise<MaterialRecord> {
    const supabase = this.requireClient();
    const { data: current, error: fetchErr } = await supabase
      .from("materials")
      .select("*")
      .eq("id", input.materialId)
      .maybeSingle();

    if (fetchErr || !current) {
      throw new AppError(404, "MATERIAL_NOT_FOUND", "Material not found.");
    }

    const nextOnHand = Number(current.on_hand) + input.quantityDelta;
    if (nextOnHand < 0) {
      throw new AppError(409, "NEGATIVE_MATERIAL", "Material stock cannot drop below zero.");
    }

    const { data: updated, error: updErr } = await supabase
      .from("materials")
      .update({ on_hand: nextOnHand })
      .eq("id", input.materialId)
      .select("*")
      .single();

    if (updErr || !updated) throw new AppError(500, "MATERIAL_UPDATE_FAILED", updErr?.message || "Failed.");

    await supabase.from("material_movements").insert({
      material_id: input.materialId,
      movement_type: input.movementType,
      quantity_delta: input.quantityDelta,
      reference_type: "ADMIN_ADJUSTMENT",
      notes: input.notes,
      created_by: input.actorId,
    });

    return {
      id: String(updated.id),
      sku: String(updated.sku),
      name: String(updated.name),
      category: updated.category as MaterialRecord["category"],
      unit: String(updated.unit),
      onHand: Number(updated.on_hand),
      reserved: Number(updated.reserved),
      reorderLevel: Number(updated.reorder_level),
      unitCostInr: Number(updated.unit_cost_inr),
      lowStock: Number(updated.on_hand) <= Number(updated.reorder_level),
    };
  }
}

export class InventoryService {
  constructor(private readonly repo: InventoryRepository) {}

  listInventory() {
    return this.repo.listInventory();
  }

  adjustInventory(input: {
    inventoryId: string;
    movementType: MovementType;
    quantityDelta: number;
    notes: string;
    actorId: string;
  }) {
    if (input.quantityDelta === 0) {
      throw new AppError(400, "ZERO_DELTA", "Quantity delta must be non-zero.");
    }
    return this.repo.adjustInventory(input);
  }

  listInventoryMovements(inventoryId: string) {
    return this.repo.listInventoryMovements(inventoryId);
  }

  listMaterials() {
    return this.repo.listMaterials();
  }

  createMaterial(input: Parameters<InventoryRepository["createMaterial"]>[0]) {
    return this.repo.createMaterial(input);
  }

  adjustMaterial(input: Parameters<InventoryRepository["adjustMaterial"]>[0]) {
    if (input.quantityDelta === 0) {
      throw new AppError(400, "ZERO_DELTA", "Quantity delta must be non-zero.");
    }
    return this.repo.adjustMaterial(input);
  }
}
