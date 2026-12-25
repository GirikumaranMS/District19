"use client";

import React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useWishlist } from "@/lib/store/wishlist-context";
import { useAuth } from "@/lib/store/auth-context";
import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ProductCard } from "@/components/product/ProductCard";

export default function WishlistPage() {
  const { items } = useWishlist();
  const { user, openAuthModal } = useAuth();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <SectionHeader
        eyebrow="Saved pieces"
        title={`MY WISHLIST (${items.length})`}
        headingAs="h1"
      />

      {items.length === 0 ? (
        <div className="text-center py-20 bg-[#111111] border border-white/10 rounded-[8px] p-8 space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#161616] border border-white/10 flex items-center justify-center mx-auto text-[#A3A3A3]">
            <Heart className="w-8 h-8" strokeWidth={1.75} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold uppercase text-[#F5F5F5]">
              {user ? "Nothing saved yet" : "Sign in to view your wishlist"}
            </h2>
            <p className="text-sm font-sans text-[#A3A3A3]">
              {user
                ? "Save your favorite oversized, graphic, and minimal streetwear drops here."
                : "Sign in to save drops and sync your wishlist across devices."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!user && (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => openAuthModal("wishlist", { returnUrl: "/wishlist" })}
              >
                SIGN IN
              </Button>
            )}
            <Link href="/shop" className="inline-block">
              <Button variant={user ? "primary" : "secondary"} size="md">
                EXPLORE PRODUCTS
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5">
          {items.map((item) => (
            <ProductCard
              key={item.productId}
              product={{
                id: item.productId,
                name: item.name,
                slug: item.slug,
                price: item.price,
                compareAtPrice: item.compareAtPrice,
                priorPrice: item.compareAtPrice ?? null,
                images: [{ url: item.imageUrl, viewType: "front" }],
                variants: [],
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
