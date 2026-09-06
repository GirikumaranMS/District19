"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Star,
  ShoppingBag,
  Ruler,
  Truck,
  RotateCcw,
  ShieldCheck,
  Plus,
  Minus,
  Check,
  ChevronDown,
  MessageCircle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ImageGallery } from "./ImageGallery";
import { SizeGuideModal } from "./SizeGuideModal";
import { ReviewSection } from "./ReviewSection";
import { ProductGrid } from "./ProductGrid";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";

interface ProductDetailsClientProps {
  product: any;
  relatedProducts: any[];
}

export function ProductDetailsClient({ product, relatedProducts }: ProductDetailsClientProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const { toggleWishlist, isInWishlist } = useWishlist();

  // Extract unique colors and sizes
  const uniqueColors = Array.from(
    new Map(
      product.variants.map((v: any) => [v.colorName, { name: v.colorName, hex: v.colorHex }])
    ).values()
  ) as Array<{ name: string; hex: string }>;

  const [selectedColor, setSelectedColor] = useState<string>(
    uniqueColors[0]?.name || "Obsidian Black"
  );
  const [selectedSize, setSelectedSize] = useState<string>("M");
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  // Accordion open states
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    description: true,
    material: false,
    fit: false,
    care: false,
    shipping: false,
  });

  const toggleAccordion = (key: string) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Find matching variant
  const currentVariant = product.variants.find(
    (v: any) => v.colorName === selectedColor && v.size === selectedSize
  );

  const availableStock = currentVariant?.stock || 50;
  const isOutOfStock = availableStock <= 0;

  // Save to Recently Viewed in localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("d19_recently_viewed");
      let recent = stored ? JSON.parse(stored) : [];
      recent = recent.filter((p: any) => p.id !== product.id);
      recent.unshift({
        id: product.id,
        name: product.name,
        slug: product.slug,
        price: product.price,
        compareAtPrice: product.compareAtPrice,
        category: product.category,
        images: product.images,
        variants: product.variants,
      });
      localStorage.setItem("d19_recently_viewed", JSON.stringify(recent.slice(0, 8)));
    } catch (e) {
      console.error(e);
    }
  }, [product]);

  const discountPercent = product.compareAtPrice
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : null;

  const isLiked = isInWishlist(product.id);

  const handleAddToCart = () => {
    if (isOutOfStock) return;

    addItem({
      productId: product.id,
      variantId: currentVariant?.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      compareAtPrice: product.compareAtPrice || undefined,
      color: selectedColor,
      size: selectedSize,
      imageUrl: product.images[0]?.url || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80",
      quantity,
      stock: availableStock,
    });

    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleBuyNow = () => {
    handleAddToCart();
    router.push("/checkout");
  };

  const allSizes = ["XS", "S", "M", "L", "XL", "XXL"];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-16">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-500">
        <Link href="/" className="hover:text-white transition-colors">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-white transition-colors">Shop</Link>
        <span>/</span>
        {product.category && (
          <>
            <Link href={`/category/${product.category.slug}`} className="hover:text-white transition-colors">
              {product.category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-white truncate max-w-[200px] sm:max-w-none">{product.name}</span>
      </nav>

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left Column: Image Gallery (7 cols on desktop) */}
        <div className="lg:col-span-7">
          <ImageGallery images={product.images} productName={product.name} />
        </div>

        {/* Right Column: Product Info & Actions (5 cols on desktop) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Header Title & Badges */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {product.isLimitedDrop && <Badge variant="limited">LIMITED DROP</Badge>}
              {product.isBestSeller && !product.isLimitedDrop && <Badge variant="bestseller">BEST SELLER</Badge>}
              {product.isNew && !product.isLimitedDrop && !product.isBestSeller && <Badge variant="new">NEW ARRIVAL</Badge>}
              {product.category && (
                <span className="text-[11px] font-mono uppercase tracking-widest text-neutral-400">
                  {product.category.name}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
              {product.name}
            </h1>

            {/* Price & Discount */}
            <div className="flex items-center gap-3 font-mono">
              <span className="text-2xl font-black text-white">
                {formatCurrency(product.price)}
              </span>
              {product.compareAtPrice && (
                <span className="text-base text-neutral-500 line-through">
                  {formatCurrency(product.compareAtPrice)}
                </span>
              )}
              {discountPercent && discountPercent > 0 && (
                <span className="text-xs font-bold text-red-400 bg-red-950/80 px-2 py-0.5 border border-red-800 uppercase tracking-wider">
                  {discountPercent}% OFF
                </span>
              )}
            </div>

            <p className="text-xs text-neutral-500 font-mono">
              Tax included. Free express shipping on orders above ₹999.
            </p>
          </div>

          <div className="h-px bg-[#222222]" />

          {/* Color Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs uppercase font-bold tracking-wider">
              <span className="text-neutral-300">Color: <strong className="text-white">{selectedColor}</strong></span>
            </div>
            <div className="flex items-center gap-3">
              {uniqueColors.map((color) => (
                <button
                  key={color.name}
                  onClick={() => setSelectedColor(color.name)}
                  className={`relative p-0.5 border transition-all ${
                    selectedColor === color.name ? "border-white ring-1 ring-white" : "border-[#333] hover:border-neutral-500"
                  }`}
                  title={color.name}
                >
                  <div className="w-8 h-8 flex items-center justify-center" style={{ backgroundColor: color.hex }}>
                    {selectedColor === color.name && (
                      <Check
                        className={`w-4 h-4 ${
                          color.hex.toLowerCase().includes("white") || color.hex.toLowerCase().includes("f7")
                            ? "text-black"
                            : "text-white"
                        }`}
                      />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-neutral-300">
                Select Size: <strong className="text-white">{selectedSize}</strong>
              </span>
              <button
                onClick={() => setIsSizeGuideOpen(true)}
                className="text-neutral-400 hover:text-white uppercase font-mono tracking-wider text-[11px] underline flex items-center gap-1"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Guide</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {allSizes.map((sz) => {
                const varObj = product.variants.find(
                  (v: any) => v.size === sz && v.colorName === selectedColor
                );
                const isSzAvailable = varObj ? varObj.stock > 0 : true;

                return (
                  <button
                    key={sz}
                    disabled={!isSzAvailable}
                    onClick={() => setSelectedSize(sz)}
                    className={`py-3 text-xs font-mono font-bold uppercase border transition-all ${
                      selectedSize === sz
                        ? "bg-white text-black border-white"
                        : isSzAvailable
                        ? "bg-[#141414] hover:bg-[#202020] text-neutral-200 border-[#2a2a2a]"
                        : "bg-[#0c0c0c] text-neutral-600 border-[#1a1a1a] line-through cursor-not-allowed opacity-50"
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>

            {/* Live Stock Alert */}
            <div className="text-[11px] font-mono">
              {availableStock > 0 && availableStock <= 5 ? (
                <span className="text-amber-400 font-bold animate-pulse">
                  ⚡ Only {availableStock} pieces remaining in size {selectedSize}
                </span>
              ) : availableStock > 5 ? (
                <span className="text-emerald-400">
                  ✓ In Stock & Ready to Dispatch
                </span>
              ) : (
                <span className="text-red-400 font-bold">
                  ✕ Out of Stock in this size
                </span>
              )}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex gap-3">
              {/* Quantity Selector */}
              <div className="flex items-center border border-[#2a2a2a] bg-[#141414] px-2">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="p-2 text-neutral-400 hover:text-white transition-colors"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-xs font-mono font-bold text-white">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity(Math.min(availableStock, quantity + 1))}
                  className="p-2 text-neutral-400 hover:text-white transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Add to Cart Button */}
              <Button
                variant="primary"
                size="md"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="flex-1 flex items-center justify-center gap-2 tracking-widest text-xs"
              >
                {isAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>ADDED TO CART</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>ADD TO CART</span>
                  </>
                )}
              </Button>

              {/* Wishlist Button */}
              <button
                onClick={() =>
                  toggleWishlist({
                    productId: product.id,
                    name: product.name,
                    slug: product.slug,
                    price: product.price,
                    compareAtPrice: product.compareAtPrice || undefined,
                    imageUrl: product.images[0]?.url,
                    category: product.category?.name,
                    isNew: product.isNew,
                    isBestSeller: product.isBestSeller,
                  })
                }
                className="p-3 bg-[#141414] border border-[#2a2a2a] hover:border-white text-white transition-colors"
                aria-label="Save to wishlist"
              >
                <Heart className={`w-5 h-5 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
              </button>
            </div>

            {/* Buy Now Direct */}
            <Button
              variant="secondary"
              size="md"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className="w-full tracking-widest text-xs py-3.5 bg-[#181818] border-neutral-700 hover:bg-neutral-800"
            >
              BUY NOW WITH 1-CLICK
            </Button>

            {/* Direct WhatsApp Inquiry (Amazon / Flipkart style deep linking) */}
            <button
              type="button"
              onClick={() => {
                const phone = "919876543210";
                const message = encodeURIComponent(
                  `Hi District19 Team!\n\nI have an inquiry about:\n` +
                  `• Product: ${product.name} (SKU: ${product.sku})\n` +
                  `• Fabric: 240-250 GSM French Terry\n` +
                  `• Color: ${selectedColor} | Size: ${selectedSize}\n` +
                  `• Price: ₹${product.price}\n\n` +
                  `Is this in stock for PAN India express dispatch?`
                );
                window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${message}`, "_blank", "noopener,noreferrer");
              }}
              className="w-full py-3 px-4 bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/50 text-[#25D366] text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition-colors rounded"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>ORDER / CHAT ON WHATSAPP APP</span>
            </button>
          </div>

          {/* Quick Perks Strip */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#222222] text-[11px] font-mono text-neutral-400">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-white" />
              <span>Ships in 24–48 Hours</span>
            </div>
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-white" />
              <span>7-Day Easy Returns</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>240+ GSM Heavyweight</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-white" />
              <span>100% Cotton Bio-Washed</span>
            </div>
          </div>

          {/* Product Information Accordions */}
          <div className="divide-y divide-[#222222] border-t border-b border-[#222222] pt-2">
            {/* Description */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("description")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Product Description</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                    openAccordions.description ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.description && (
                <div className="pt-2 text-xs text-neutral-400 leading-relaxed font-sans animate-fade-in">
                  <p>{product.description}</p>
                </div>
              )}
            </div>

            {/* Material & Specifications */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("material")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Material & Fabric Specs</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                    openAccordions.material ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.material && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-mono animate-fade-in">
                  <p>• <strong>Fabric:</strong> {product.material || "100% Combed Heavyweight Cotton"}</p>
                  <p>• <strong>Weight:</strong> 240 GSM dense knit</p>
                  <p>• <strong>Feel:</strong> Pre-shrunk silicone washed, ultra-soft handfeel</p>
                  <p>• <strong>Collar:</strong> 1.25\" thick reinforced ribbed neckline</p>
                </div>
              )}
            </div>

            {/* Fit & Sizing */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("fit")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Fit & Silhouette</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                    openAccordions.fit ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.fit && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-sans animate-fade-in">
                  <p><strong>{product.fit || "Oversized / Boxy Fit"}</strong> with dropped shoulders and relaxed sleeves. Designed to hang naturally on the body without clinging.</p>
                  <p className="text-[11px] font-mono text-neutral-500">Model is 6&apos;1\" (185 cm) wearing size L.</p>
                </div>
              )}
            </div>

            {/* Care Instructions */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("care")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Care Instructions</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                    openAccordions.care ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.care && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1 font-mono animate-fade-in">
                  <p>• Machine wash cold inside out with like colors</p>
                  <p>• Do not tumble dry high; hang dry recommended</p>
                  <p>• Iron inside out; avoid direct heat on printed graphics</p>
                  <p>• Do not bleach or dry clean</p>
                </div>
              )}
            </div>

            {/* Shipping & Returns */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("shipping")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Shipping & 7-Day Returns</span>
                <ChevronDown
                  className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${
                    openAccordions.shipping ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.shipping && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-sans animate-fade-in">
                  <p>• <strong>Free Shipping:</strong> Automatically applied on all orders over ₹999 across India.</p>
                  <p>• <strong>Dispatch:</strong> Orders are dispatched from Bengaluru warehouse within 24–48 hours.</p>
                  <p>• <strong>Returns:</strong> 7-day doorstep return/exchange policy for unworn items with tags intact.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <ReviewSection productId={product.id} initialReviews={product.reviews || []} />

      {/* Related Products: YOU MAY ALSO LIKE */}
      {relatedProducts && relatedProducts.length > 0 && (
        <div className="space-y-6 pt-10 border-t border-[#222222]">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black uppercase tracking-tight text-white">
              YOU MAY ALSO LIKE
            </h3>
            <Link
              href="/shop"
              className="text-xs uppercase font-mono font-bold text-neutral-400 hover:text-white underline"
            >
              Explore All Pieces
            </Link>
          </div>
          <ProductGrid products={relatedProducts} columns={4} />
        </div>
      )}

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
      />
    </div>
  );
}
