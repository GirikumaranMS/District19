"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/store/auth-context";

interface EmptyCartProps {
  onCloseDrawer?: () => void;
}

export function EmptyCart({ onCloseDrawer }: EmptyCartProps) {
  const { user, policy, openAuthModal } = useAuth();
  const isStrictLoggedOut = !user && policy.AUTH_POLICY === "strict";

  if (isStrictLoggedOut) {
    return (
      <div className="py-10 px-5 text-center space-y-5 max-w-sm mx-auto">
        <div className="w-12 h-12 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-400">
          <Lock className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-black uppercase tracking-tight text-white">
            Sign in to view your bag
          </h2>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Sync your saved items and custom designs across devices.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => {
            onCloseDrawer?.();
            openAuthModal("open_cart");
          }}
          className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 text-black font-black uppercase text-xs tracking-wider"
        >
          Sign in
        </Button>
      </div>
    );
  }

  return (
    <div className="py-10 px-5 text-center space-y-5 max-w-sm mx-auto">
      <div className="w-12 h-12 rounded-full bg-[#171717] border border-[#2A2A2A] flex items-center justify-center mx-auto text-amber-400">
        <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-lg font-black uppercase tracking-tight text-white">
          Your bag is empty
        </h2>
        <p className="text-xs text-neutral-400">Add a tee or design your own.</p>
      </div>

      <div className="space-y-3 pt-1">
        <Link href="/shop" onClick={onCloseDrawer} className="block">
          <Button
            variant="primary"
            size="md"
            className="w-full min-h-[44px] bg-amber-400 hover:bg-amber-300 text-black font-black uppercase text-xs tracking-wider"
          >
            Shop All
          </Button>
        </Link>

        <Link
          href="/customize"
          onClick={onCloseDrawer}
          className="inline-flex min-h-[40px] items-center justify-center text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-amber-400 underline underline-offset-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-2"
        >
          Design your own tee
        </Link>
      </div>
    </div>
  );
}
