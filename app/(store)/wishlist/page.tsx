"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useWishlist } from "@/lib/store/wishlist-context";
import { useCart } from "@/lib/store/cart-context";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

export default function WishlistPage() {
  const { items, removeFromWishlist } = useWishlist();
  const { addItem } = useCart();

  const handleMoveToCart = (item: any) => {
    addItem({
      productId: item.productId,
      name: item.name,
      slug: item.slug,
      price: item.price,
      compareAtPrice: item.compareAtPrice,
      color: "Black",
      size: "L",
      imageUrl: item.imageUrl,
      quantity: 1,
    });
    removeFromWishlist(item.productId);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="border-b border-[#222222] pb-6">
        <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
          Saved Pieces
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">
          MY WISHLIST ({items.length})
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-20 bg-[#0E0E0E] border border-[#222222] p-8 space-y-4 max-w-xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#181818] border border-[#2a2a2a] flex items-center justify-center mx-auto text-neutral-500">
            <Heart className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black uppercase text-white">
              NOTHING SAVED YET
            </h3>
            <p className="text-xs text-neutral-400">
              Save your favorite oversized, graphic and minimal streetwear drops here.
            </p>
          </div>
          <Link href="/shop" className="inline-block pt-2">
            <Button variant="primary" size="md">
              EXPLORE PRODUCTS
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {items.map((item) => (
            <div
              key={item.productId}
              className="group flex flex-col bg-[#101010] border border-[#222222] hover:border-[#383838] transition-colors"
            >
              <div className="relative aspect-[4/5] bg-[#161616] overflow-hidden">
                <Image
                  src={item.imageUrl}
                  alt={item.name}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <button
                  onClick={() => removeFromWishlist(item.productId)}
                  className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-black text-neutral-300 hover:text-red-400 backdrop-blur-sm transition-colors"
                  aria-label="Remove from wishlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <Link href={`/product/${item.slug}`}>
                    <h3 className="text-xs sm:text-sm font-bold uppercase text-white hover:text-neutral-300 line-clamp-1">
                      {item.name}
                    </h3>
                  </Link>
                  <div className="flex items-baseline gap-2 mt-1 font-mono">
                    <span className="text-sm font-bold text-white">
                      {formatCurrency(item.price)}
                    </span>
                    {item.compareAtPrice && (
                      <span className="text-xs text-neutral-500 line-through">
                        {formatCurrency(item.compareAtPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleMoveToCart(item)}
                  className="w-full flex items-center justify-center gap-1.5 text-[11px]"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>MOVE TO CART</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
