import React from "react";
import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md space-y-6 animate-fade-in">
        <div className="w-20 h-20 bg-[#121212] border border-[#262626] rounded-full flex items-center justify-center mx-auto text-neutral-500">
          <Compass className="w-10 h-10 animate-spin-slow" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-mono font-bold tracking-widest text-neutral-400 uppercase">
            404 Error
          </span>
          <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
            LOST IN THE DISTRICT.
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-sm mx-auto">
            The page or piece you&apos;re looking for has either moved to the archive vault or doesn&apos;t exist.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link href="/" className="w-full sm:w-auto">
            <Button variant="primary" size="md" className="w-full sm:w-auto text-xs tracking-widest px-6">
              GO TO HOMEPAGE
            </Button>
          </Link>
          <Link href="/shop" className="w-full sm:w-auto">
            <Button variant="outline" size="md" className="w-full sm:w-auto text-xs tracking-widest px-6">
              BROWSE CATALOG
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
