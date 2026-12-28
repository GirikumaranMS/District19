import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi, catalogApi } from "@/services/api";

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-products"],
    queryFn: () => catalogApi.listProducts({ limit: 50 }),
  });

  const products = data?.data ?? [];

  async function togglePublish(id: string, nextVal: boolean) {
    try {
      await adminApi.togglePublishProduct(id, nextVal);
      toast.success(nextVal ? "Product published." : "Product unpublished.");
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update publish flag.");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black uppercase text-white">Catalog & Garments</h1>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading catalog...</div>
      ) : (
        <div className="space-y-3">
          {products.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <img
                  src={p.images[0]?.url || "/assets/garments/tee-black.png"}
                  alt={p.name}
                  className="w-12 h-14 object-contain rounded bg-[#181818] p-1 border border-white/10"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{p.name}</span>
                    <Badge variant={p.productType === "CUSTOMIZABLE" ? "amber" : "neutral"}>
                      {p.productType}
                    </Badge>
                  </div>
                  <p className="text-xs font-mono text-neutral-400">
                    {p.sku} · {p.gsm} GSM · {p.variants.length} variants · ₹{p.basePriceInr}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant={p.isPublished ? "success" : "neutral"}>
                  {p.isPublished ? "PUBLISHED" : "DRAFT"}
                </Badge>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => togglePublish(p.id, !p.isPublished)}
                >
                  {p.isPublished ? "Unpublish" : "Publish"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
