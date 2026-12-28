import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminApi } from "@/services/api";

const NEXT_STAGE_OPTIONS: Record<string, string[]> = {
  PENDING: ["DESIGN_REVIEW", "ALLOCATED"],
  DESIGN_REVIEW: ["ALLOCATED"],
  STOCK_RESERVED: ["ALLOCATED"],
  ALLOCATED: ["PRINTING", "PACKING"],
  PRINTING: ["QUALITY_CHECK", "REPRINT_REQUIRED"],
  QUALITY_CHECK: ["APPROVED", "REPRINT_REQUIRED"],
  REPRINT_REQUIRED: ["PRINTING"],
  APPROVED: ["PACKING"],
  PACKING: ["DISPATCHED"],
  DISPATCHED: ["DELIVERED"],
};

export default function AdminProductionPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-production-jobs", filter],
    queryFn: () => adminApi.listProductionJobs(filter || undefined),
  });

  const jobs = data?.data.jobs ?? [];

  async function advance(jobId: string, toStatus: string) {
    try {
      await adminApi.transitionJob(jobId, { toStatus });
      toast.success(`Moved job to ${toStatus.replace(/_/g, " ")}`);
      queryClient.invalidateQueries({ queryKey: ["admin-production-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not advance job.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase text-white">Manufacturing Print Queue</h1>
          <p className="text-xs font-mono text-neutral-400">
            Track DTG / screen print artwork verification, printing, QC approval & packing.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#111111] border border-white/15 text-xs font-mono text-white"
        >
          <option value="">All Job Stages</option>
          {Object.keys(NEXT_STAGE_OPTIONS).map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <div className="py-12 text-xs font-mono text-neutral-400">Loading print queue...</div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-10 text-center text-sm text-neutral-400">
          No production jobs in this stage yet.
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const nextStages = NEXT_STAGE_OPTIONS[job.status] ?? [];
            return (
              <div
                key={job.id}
                className="rounded-xl border border-white/10 bg-[#111111] p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-white">{job.jobNumber}</span>
                    <Badge variant="amber">{job.status.replace(/_/g, " ")}</Badge>
                    <Badge variant={job.qualityStatus === "APPROVED" ? "success" : "neutral"}>
                      QC: {job.qualityStatus}
                    </Badge>
                  </div>
                  <p className="text-xs font-mono text-neutral-400">
                    SKU {job.sku} · {job.colorName} · Size {job.size} · Qty {job.quantity} · Method{" "}
                    {job.printMethod}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {nextStages.map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === "REPRINT_REQUIRED" ? "secondary" : "default"}
                      onClick={() => advance(job.id, next)}
                    >
                      → {next.replace(/_/g, " ")}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
