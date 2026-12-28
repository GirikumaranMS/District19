import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/services/api";

export default function AdminInventoryPage() {
  const [tab, setTab] = useState<"blanks" | "materials">("blanks");
  const queryClient = useQueryClient();

  const { data: invRes, isLoading: invLoading } = useQuery({
    queryKey: ["admin-inventory"],
    queryFn: () => adminApi.listInventory(),
  });

  const { data: matRes, isLoading: matLoading } = useQuery({
    queryKey: ["admin-materials"],
    queryFn: () => adminApi.listMaterials(),
  });

  async function adjustSku(id: string, delta: number, movementType: string) {
    try {
      await adminApi.adjustInventory(id, {
        movementType,
        quantityDelta: delta,
        notes: delta > 0 ? "Warehouse stock restock" : "Quality/damage deduction",
      });
      toast.success("Inventory ledger updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not adjust stock.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-black uppercase text-white">Inventory & Raw Materials</h1>
        <div className="flex rounded-lg border border-white/15 bg-[#111111] p-1">
          <button
            type="button"
            onClick={() => setTab("blanks")}
            className={`px-3 py-1.5 rounded text-xs font-mono uppercase ${
              tab === "blanks" ? "bg-amber-400 text-black font-bold" : "text-neutral-300"
            }`}
          >
            Garment SKUs
          </button>
          <button
            type="button"
            onClick={() => setTab("materials")}
            className={`px-3 py-1.5 rounded text-xs font-mono uppercase ${
              tab === "materials" ? "bg-amber-400 text-black font-bold" : "text-neutral-300"
            }`}
          >
            Inks & Packaging
          </button>
        </div>
      </div>

      {tab === "blanks" ? (
        invLoading ? (
          <div className="py-12 text-xs font-mono text-neutral-400">Loading SKU inventory...</div>
        ) : (
          <div className="space-y-3">
            {(invRes?.data.items ?? []).map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-white">{item.sku}</span>
                    {item.lowStock && <Badge variant="amber">LOW STOCK</Badge>}
                  </div>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {item.productName} · {item.colorName} · Size {item.size}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                  <span>On Hand: {item.onHand}</span>
                  <span className="text-neutral-400">Reserved: {item.reserved}</span>
                  <span className="text-amber-400 font-bold">Avail: {item.available}</span>
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => adjustSku(item.id, 10, "PURCHASE")}
                    >
                      +10 Stock
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => adjustSku(item.id, -1, "DAMAGED")}
                    >
                      -1 Dmg
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : matLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading materials...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(matRes?.data.materials ?? []).map((mat) => (
            <div
              key={mat.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{mat.name}</span>
                <Badge variant={mat.lowStock ? "amber" : "neutral"}>{mat.category}</Badge>
              </div>
              <p className="text-xs font-mono text-neutral-400">SKU: {mat.sku}</p>
              <div className="flex justify-between text-xs font-mono pt-1">
                <span>
                  On Hand: {mat.onHand} {mat.unit}
                </span>
                <span className="text-amber-400">Cost: ₹{mat.unitCostInr}/{mat.unit}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
