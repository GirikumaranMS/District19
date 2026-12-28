import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/services/api";

export default function AdminShippingPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    orderId: "",
    provider: "MANUAL" as "MANUAL" | "SHIPROCKET",
    carrierName: "BlueDart Express",
    trackingNumber: "",
    trackingUrl: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["admin-shipments"],
    queryFn: () => adminApi.listShipments(),
  });

  async function handleDispatch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await adminApi.createShipment({
        orderId: form.orderId.trim(),
        provider: form.provider,
        carrierName: form.carrierName.trim(),
        trackingNumber: form.trackingNumber.trim() || undefined,
        trackingUrl: form.trackingUrl.trim() || undefined,
      });
      toast.success("Shipment created / updated.");
      setForm({ ...form, orderId: "", trackingNumber: "", trackingUrl: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-shipments"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not dispatch shipment.");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black uppercase text-white">Shipping & Dispatch</h1>

      <form
        onSubmit={handleDispatch}
        className="rounded-xl border border-white/10 bg-[#111111] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <input
          required
          placeholder="Order UUID"
          value={form.orderId}
          onChange={(e) => setForm({ ...form, orderId: e.target.value })}
          className="px-3 py-2 rounded bg-[#0A0A0A] border border-white/15 text-xs font-mono text-white"
        />
        <select
          value={form.provider}
          onChange={(e) => setForm({ ...form, provider: e.target.value as "MANUAL" | "SHIPROCKET" })}
          className="px-3 py-2 rounded bg-[#0A0A0A] border border-white/15 text-xs font-mono text-white"
        >
          <option value="MANUAL">Manual Courier</option>
          <option value="SHIPROCKET">Shiprocket Adapter</option>
        </select>
        <input
          required
          placeholder="Carrier (e.g. Delhivery)"
          value={form.carrierName}
          onChange={(e) => setForm({ ...form, carrierName: e.target.value })}
          className="px-3 py-2 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white"
        />
        <input
          placeholder="Tracking / AWB #"
          value={form.trackingNumber}
          onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })}
          className="px-3 py-2 rounded bg-[#0A0A0A] border border-white/15 text-xs font-mono text-white"
        />
        <Button type="submit" size="sm">
          Create Dispatch
        </Button>
      </form>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading shipments...</div>
      ) : (
        <div className="space-y-3">
          {(data?.data.shipments ?? []).map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs font-mono text-white">
                  Order: {s.orderId} · <span className="text-amber-400">{s.provider}</span>
                </p>
                <p className="text-xs text-neutral-400">
                  {s.carrierName || "Courier"} · Tracking: {s.trackingNumber || "Pending"}
                </p>
              </div>
              <Badge variant="amber">{s.status}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
