import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, Palette, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchApiHealth } from "@/services/api";

export function HomePage() {
  const { data: health, isError, isLoading } = useQuery({
    queryKey: ["api-health"],
    queryFn: fetchApiHealth,
    retry: false,
  });

  return (
    <div className="d19-container py-16 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <Badge variant="amber">PHASE 1 · PLATFORM FOUNDATION READY</Badge>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tight leading-[1.02] text-white">
            YOUR FIT. YOUR STORY. <span className="text-amber-400">YOUR DISTRICT.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A3A3A3] max-w-xl leading-relaxed">
            District19 full-stack custom streetwear platform — React, Vite, Fabric.js Design Studio,
            Express API, Supabase PostgreSQL with RLS, Razorpay, and in-house manufacturing workflows.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button size="lg" asChild>
              <Link to="/shop">
                Explore Catalog
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/design/oversized-tee">Open Design Studio</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#111111] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-white">
              Backend API Status
            </span>
            {isLoading ? (
              <Badge variant="neutral">Checking</Badge>
            ) : isError ? (
              <Badge variant="neutral">Offline (Start server/)</Badge>
            ) : (
              <Badge variant="success">{health?.data.status}</Badge>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 text-xs text-[#A3A3A3]">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-[#161616] border border-white/10">
              <Palette className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Fabric.js Studio, ready-made drops & INR pricing pipeline</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-[#161616] border border-white/10">
              <Layers className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Manufacturing job queue, blank garments & materials inventory</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-[#161616] border border-white/10">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Supabase Auth/RLS, Razorpay verification & audit trail</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
