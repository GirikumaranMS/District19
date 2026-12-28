import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { adminApi } from "@/services/api";
import { useAuthStore } from "@/stores/auth-store";

const ROLES = ["customer", "order_staff", "production_staff", "admin"];

export default function AdminCustomersPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-customers"],
    queryFn: () => adminApi.getCustomers(),
  });

  async function handleRoleChange(targetId: string, role: string) {
    try {
      await adminApi.updateUserRole(targetId, role);
      toast.success(`Role updated to ${role}`);
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change user role.");
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black uppercase text-white">Customers & Staff Access</h1>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading directory...</div>
      ) : (
        <div className="space-y-3">
          {(data?.data.customers ?? []).map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{c.fullName}</span>
                  <Badge variant={c.role === "customer" ? "neutral" : "amber"}>{c.role}</Badge>
                </div>
                <p className="text-xs font-mono text-neutral-400">
                  {c.email} · Orders: {c.orderCount} · Paid Spend: ₹
                  {c.spentInr.toLocaleString("en-IN")}
                </p>
              </div>

              {user?.role === "admin" && c.id !== user.id && (
                <select
                  aria-label={`Assign role for ${c.email}`}
                  value={c.role}
                  onChange={(e) => handleRoleChange(c.id, e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-[#181818] border border-white/15 text-xs font-mono text-white"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
