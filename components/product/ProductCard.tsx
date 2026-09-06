"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Star, ShoppingBag, Check } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";

export interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    compareAtPrice?: number | null;
    isNew?: boolean;
    isBestSeller?: boolean;
    isLimitedDrop?: boolean;
    category?: { name: string; slug: string } | null;
    images: Array<{ url: string; alt?: string | null; viewType?: string }>;
    variants?: Array<{
      id: string;
      colorName: string;
      colorHex: string;
      size: string;
      stock: number;
      price: number;
    }>;
    reviews?: Array<{ rating: number }>;
  };
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();
  const [isHovered, setIsHovered] = useState(false);
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [addedSize, setAddedSize] = useState<string | null>(null);

  const isLiked = isInWishlist(product.id);

  // Extract unique colors and sizes from variants
  const uniqueColors = product.variants
    ? Array.from(
        new Map(product.variants.map((v) => [v.colorName, { name: v.colorName, hex: v.colorHex }])).values()
      )
    : [];

  const sizes = ["XS", "S", "M", "L", "XL", "XXL"];

  const primaryImage = product.images[0]?.url || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80";
  const hoverImage = product.images[1]?.url || primaryImage;

  // Calculate discount percentage
  const discountPercent = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : null;

  // Rating average
  const avgRating =
    product.reviews && product.reviews.length > 0
      ? (product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length).toFixed(1)
      : "4.9";

  const handleQuickAdd = (e: React.MouseEvent, size: string) => {
    e.preventDefault();
    e.stopPropagation();

    const selectedColor = uniqueColors[selectedColorIndex]?.name || "Black";
    const matchingVariant = product.variants?.find(
      (v) => v.size === size && v.colorName === selectedColor
    );

    addItem({
      productId: product.id,
      variantId: matchingVariant?.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      compareAtPrice: product.compareAtPrice || undefined,
      color: selectedColor,
      size: size,
      imageUrl: primaryImage,
      quantity: 1,
      stock: matchingVariant?.stock || 50,
    });

    setAddedSize(size);
    setTimeout(() => setAddedSize(null), 1500);
  };

  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      compareAtPrice: product.compareAtPrice || undefined,
      imageUrl: primaryImage,
      category: product.category?.name,
      isNew: product.isNew,
      isBestSeller: product.isBestSeller,
    });
  };

  return (
    <div
      className="group relative flex flex-col bg-[#101010] border border-[#202020] hover:border-[#383838] transition-all duration-300"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Image Container */}
      <Link href={`/product/${product.slug}`} className="relative aspect-[4/5] w-full overflow-hidden bg-[#161616]">
        <Image
          src={isHovered ? hoverImage : primaryImage}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />

        {/* Badges Left */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {product.isLimitedDrop && <Badge variant="limited">LIMITED DROP</Badge>}
          {product.isBestSeller && !product.isLimitedDrop && <Badge variant="bestseller">BEST SELLER</Badge>}
          {product.isNew && !product.isLimitedDrop && !product.isBestSeller && <Badge variant="new">NEW</Badge>}
          {discountPercent && discountPercent > 0 && (
            <Badge variant="sale">-{discountPercent}%</Badge>
          )}
        </div>

        {/* Wishlist Heart Button */}
        <button
          onClick={handleWishlistToggle}
          aria-label={isLiked ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-3 right-3 p-2 rounded-full bg-black/60 hover:bg-black text-white backdrop-blur-sm transition-all duration-200 z-10"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isLiked ? "fill-red-500 text-red-500" : "text-white group-hover:text-neutral-300"
            }`}
          />
        </button>

        {/* Quick Add Size Overlay Bar (Desktop) */}
        <div className="hidden md:block absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 via-black/70 to-transparent translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-10">
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-300 mb-1.5 text-center">
            Quick Add Size
          </p>
          <div className="flex justify-center gap-1.5">
            {sizes.map((sz) => (
              <button
                key={sz}
                onClick={(e) => handleQuickAdd(e, sz)}
                className={`w-7 h-7 text-[11px] font-mono font-bold border transition-colors flex items-center justify-center ${
                  addedSize === sz
                    ? "bg-emerald-500 border-emerald-400 text-black"
                    : "bg-[#181818]/90 hover:bg-white hover:text-black border-neutral-700 text-white"
                }`}
              >
                {addedSize === sz ? <Check className="w-3.5 h-3.5" /> : sz}
              </button>
            ))}
          </div>
        </div>
      </Link>

      {/* Content Container */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-1.5">
          {/* Category & Rating */}
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-mono uppercase tracking-wider text-neutral-500">
              {product.category?.name || "Streetwear"}
            </span>
            <div className="flex items-center gap-1 text-amber-400 font-mono text-[10px]">
              <Star className="w-3 h-3 fill-amber-400" />
              <span>{avgRating}</span>
            </div>
          </div>

          {/* Product Title */}
          <Link href={`/product/${product.slug}`}>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-tight text-white hover:text-neutral-300 line-clamp-1 transition-colors">
              {product.name}
            </h3>
          </Link>
        </div>

        {/* Color Swatches & Price */}
        <div className="flex items-center justify-between pt-1 border-t border-[#1a1a1a]">
          {/* Price */}
          <div className="flex items-baseline gap-2 font-mono">
            <span className="text-sm font-bold text-white">
              {formatCurrency(product.price)}
            </span>
            {product.compareAtPrice && (
              <span className="text-xs text-neutral-500 line-through">
                {formatCurrency(product.compareAtPrice)}
              </span>
            )}
          </div>

          {/* Color Dots */}
          {uniqueColors.length > 0 && (
            <div className="flex items-center gap-1.5">
              {uniqueColors.slice(0, 4).map((color, idx) => (
                <button
                  key={color.name}
                  onClick={() => setSelectedColorIndex(idx)}
                  className={`w-3 h-3 rounded-full border transition-transform ${
                    selectedColorIndex === idx
                      ? "ring-1 ring-white scale-110 border-transparent"
                      : "border-neutral-700 hover:scale-105"
                  }`}
                  style={{ backgroundColor: color.hex }}
                  title={color.name}
                />
              ))}
              {uniqueColors.length > 4 && (
                <span className="text-[9px] font-mono text-neutral-500">
                  +{uniqueColors.length - 4}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Mobile Quick Add Button */}
        <div className="md:hidden pt-1">
          <Link
            href={`/product/${product.slug}`}
            className="w-full py-2 bg-[#1c1c1c] border border-[#2a2a2a] text-white text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
          >
            <ShoppingBag className="w-3 h-3" />
            <span>Select Size</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
