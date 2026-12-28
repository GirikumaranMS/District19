import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export function ModuleRoutePlaceholder({
  title,
  phase,
}: {
  title: string;
  phase: string;
}) {
  return (
    <div className="d19-container py-20 text-center space-y-4 max-w-lg">
      <p className="text-xs font-mono uppercase tracking-widest text-amber-400">{phase}</p>
      <h1 className="text-2xl font-black uppercase text-white">{title}</h1>
      <p className="text-sm text-[#A3A3A3]">
        Route scaffolded in Phase 1. Database integration and interactive module views follow in the scheduled implementation phase.
      </p>
      <div className="pt-2">
        <Button asChild variant="secondary">
          <Link to="/">Back to Home</Link>
        </Button>
      </div>
    </div>
  );
}
