"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  Share2,
  Star,
  ShoppingBag,
  Ruler,
  Truck,
  Sparkles,
  ShieldCheck,
  Plus,
  Minus,
  Check,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { InstagramGlyph } from "@/components/ui/BrandSocialGlyphs";
import { InstagramDmLink } from "@/components/ui/InstagramDmProvider";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getDisplayPricing } from "@/lib/pricing-history";
import { ImageGallery } from "./ImageGallery";
import { SizeGuideModal } from "./SizeGuideModal";
import { ReviewSection } from "./ReviewSection";
import siteConfig, { getWhatsAppLink } from "@/config/site";
import { ProductGrid } from "./ProductGrid";
import { useCart } from "@/lib/store/cart-context";
import { useWishlist } from "@/lib/store/wishlist-context";
import { getWeightTierLabel } from "@/config/garments";
import { DISPLAY_PRODUCT_SIZES } from "@/config/sizes";
import { trackStoreEvent } from "@/lib/analytics/client";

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

  const initialColor = uniqueColors[0]?.name || "Obsidian Black";
  const [selectedColor, setSelectedColor] = useState<string>(initialColor);
  const initialVariantForColor =
    product.variants?.find((v: any) => v.colorName === initialColor && v.size === "M" && v.stock > 0) ||
    product.variants?.find((v: any) => v.colorName === initialColor && v.stock > 0) ||
    product.variants?.find((v: any) => v.stock > 0);
  const [selectedSize, setSelectedSize] = useState<string>(
    initialVariantForColor?.size || "M"
  );
  const [quantity, setQuantity] = useState(1);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const ctaBlockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ctaBlockRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (!shareUrl) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: shareUrl });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 1800);
      }
    } catch {
      // Ignore dismissed share sheet
    }
  };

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

  const materialGsmMatch = typeof product.material === "string"
    ? product.material.match(/(\d{3})\s*GSM/i)
    : null;
  const productGsm: number | null =
    currentVariant?.gsm ??
    product.variants?.find((v: any) => typeof v.gsm === "number")?.gsm ??
    (materialGsmMatch ? Number(materialGsmMatch[1]) : null);

  const availableStock = currentVariant ? Math.max(0, currentVariant.stock - (currentVariant.reservedStock || 0)) : 0;
  const isOutOfStock = availableStock <= 0;
  const activeVariantImageUrl =
    currentVariant?.imageUrl ||
    product.variants?.find((v: any) => v.colorName === selectedColor && v.imageUrl)?.imageUrl ||
    product.images[0]?.url ||
    null;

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
    trackStoreEvent({
      eventType: "PRODUCT_VIEW",
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      metadata: {
        category: product.category?.name || null,
        price: product.price,
      },
    });
  }, [product]);

  const pricing = getDisplayPricing({
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    priorPrice: product.priorPrice,
    priceHistory: product.priceHistory,
  });
  const discountPercent = pricing.hasDiscount ? pricing.discountPercent : null;

  const isLiked = isInWishlist(product.id);

  const handleAddToCart = async (): Promise<boolean> => {
    if (isOutOfStock) return false;

    const added = await addItem({
      productId: product.id,
      variantId: currentVariant?.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      compareAtPrice: pricing.priorPrice || undefined,
      color: selectedColor,
      size: selectedSize,
      imageUrl: activeVariantImageUrl || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80",
      quantity,
      stock: availableStock,
    });

    if (added) {
      setIsAdded(true);
      setTimeout(() => setIsAdded(false), 2000);
      return true;
    }
    return false;
  };

  const handleBuyNow = async () => {
    const added = await handleAddToCart();
    if (added) {
      router.push("/checkout");
    }
  };

  const allSizes = DISPLAY_PRODUCT_SIZES;

  return (
    <div className="d19-container py-6 sm:py-8 pb-24 lg:pb-12 space-y-12 sm:space-y-16">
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column: Image Gallery (smaller photo column) */}
        <div className="lg:col-span-5">
          <div className="w-full max-w-[440px] mx-auto lg:mx-0">
            <ImageGallery
              images={product.images}
              productName={product.name}
              activeVariantImageUrl={activeVariantImageUrl}
            />
          </div>
        </div>

        {/* Right Column: Product Info & Actions (wider right panel) */}
        <div className="lg:col-span-7 space-y-6">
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

            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white flex-1 min-w-0">
                {product.name}
              </h1>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void toggleWishlist({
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
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-[#141414] border border-[#2a2a2a] hover:border-white text-white transition-colors"
                  aria-label="Save to wishlist"
                >
                  <Heart className={`w-4 h-4 ${isLiked ? "fill-red-500 text-red-500" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-[#141414] border border-[#2a2a2a] hover:border-white text-white transition-colors"
                  aria-label="Share product"
                  title={shareCopied ? "Link copied" : "Share product"}
                >
                  {shareCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Price & Discount */}
            <div className="flex items-center gap-3">
              <span className="text-2xl sm:text-3xl font-black text-white tabular-nums">
                {formatCurrency(pricing.price)}
              </span>
              {pricing.hasDiscount && pricing.priorPrice && (
                <span className="text-base font-mono text-[#A3A3A3] line-through tabular-nums">
                  {formatCurrency(pricing.priorPrice)}
                </span>
              )}
              {discountPercent && discountPercent > 0 && (
                <Badge variant="discount">-{discountPercent}%</Badge>
              )}
            </div>

            <p className="text-xs text-[#A3A3A3] font-sans">
              Tax included. Free shipping starting at ₹{siteConfig.shipping.freeShippingThreshold}.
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
                  className={`relative p-1 rounded-full border transition-all ${
                    selectedColor === color.name ? "border-white ring-1 ring-white" : "border-[#333] hover:border-neutral-500"
                  }`}
                  title={color.name}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: color.hex }}>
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

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {allSizes.map((sz) => {
                const varObj = product.variants.find(
                  (v: any) => v.size === sz && v.colorName === selectedColor
                );
                const isSzAvailable = varObj ? varObj.stock > 0 : false;

                return (
                  <button
                    key={sz}
                    disabled={!isSzAvailable}
                    onClick={() => setSelectedSize(sz)}
                    className={`py-2.5 sm:py-3 px-0 rounded-full text-[11px] sm:text-xs font-mono font-bold uppercase border transition-all whitespace-nowrap text-center ${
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
                  ✓ In Stock ({availableStock} ready){currentVariant?.sku ? ` · SKU ${currentVariant.sku}` : ""}
                </span>
              ) : (
                <span className="text-red-400 font-bold">
                  ✕ Out of Stock in this size
                </span>
              )}
            </div>
          </div>

          {/* Quantity & Side-by-side CTAs */}
          <div ref={ctaBlockRef} className="space-y-3 pt-2">
            {/* Quantity Row */}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                Quantity
              </span>
              <div className="flex items-center rounded-full border border-[#2a2a2a] bg-[#141414] px-2">
                <button
                  type="button"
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
                  type="button"
                  onClick={() => setQuantity(Math.min(availableStock, quantity + 1))}
                  className="p-2 text-neutral-400 hover:text-white transition-colors"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Side-by-Side ADD TO CART & BUY NOW Pill Row */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Button
                variant="outline"
                size="md"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="w-full flex items-center justify-center gap-2 tracking-widest text-xs"
              >
                {isAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>ADDED</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>ADD TO CART</span>
                  </>
                )}
              </Button>

              <Button
                variant="primary"
                size="md"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className="w-full flex items-center justify-center tracking-widest text-xs"
              >
                <span>BUY NOW</span>
              </Button>
            </div>

            {/* Direct WhatsApp & Instagram DM Inquiry */}
            <a
              href={getWhatsAppLink()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with District19 on WhatsApp, opens in a new tab"
              className="w-full min-h-[44px] py-3 px-4 bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/50 text-[#25D366] text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <WhatsAppIcon variant="solid" size={16} />
              <span>ORDER / CHAT ON WHATSAPP APP</span>
            </a>

            <InstagramDmLink
              aria-label="DM District19 on Instagram, opens in a new tab"
              className="w-full min-h-[44px] py-3 px-4 bg-[#141414] hover:bg-[#1E1E1E] border border-white/20 hover:border-amber-400 text-white text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <InstagramGlyph className="w-4 h-4" />
              <span>DM ON INSTAGRAM</span>
            </InstagramDmLink>
          </div>

          {/* Quick Perks Strip */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#222222] text-[11px] font-mono text-neutral-400">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-white" />
              <span>{siteConfig.shipping.dispatchLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-white" />
              <span>Authentic Streetwear</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-white" />
              <span>
                {productGsm
                  ? `${productGsm} GSM ${getWeightTierLabel(productGsm, product.name)}`
                  : "Quality Cotton Knit"}
              </span>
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
                <span>Product Details</span>
                {openAccordions.description ? (
                  <X className="w-4 h-4 text-neutral-400" />
                ) : (
                  <Plus className="w-4 h-4 text-neutral-400" />
                )}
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
                {openAccordions.material ? (
                  <X className="w-4 h-4 text-neutral-400" />
                ) : (
                  <Plus className="w-4 h-4 text-neutral-400" />
                )}
              </button>
              {openAccordions.material && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-mono animate-fade-in">
                  <p>• <strong>Fabric:</strong> {product.material || "100% Cotton Knit"}</p>
                  {productGsm && (
                    <p>• <strong>Weight:</strong> {productGsm} GSM ({getWeightTierLabel(productGsm, product.name)})</p>
                  )}
                  <p>• <strong>Feel:</strong> Pre-shrunk silicone washed, soft handfeel</p>
                  <p>• <strong>Collar:</strong> 1.25&quot; thick reinforced ribbed neckline</p>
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
                {openAccordions.fit ? (
                  <X className="w-4 h-4 text-neutral-400" />
                ) : (
                  <Plus className="w-4 h-4 text-neutral-400" />
                )}
              </button>
              {openAccordions.fit && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-sans animate-fade-in">
                  <p><strong>{product.fit || "Oversized / Boxy Fit"}</strong> with dropped shoulders and relaxed sleeves. Designed to hang naturally on the body without clinging.</p>
                  <p className="text-[11px] font-mono text-neutral-500">Model is 6&apos;1&quot; (185 cm) wearing size L.</p>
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
                {openAccordions.care ? (
                  <X className="w-4 h-4 text-neutral-400" />
                ) : (
                  <Plus className="w-4 h-4 text-neutral-400" />
                )}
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

            {/* Shipping & Delivery */}
            <div className="py-3">
              <button
                onClick={() => toggleAccordion("shipping")}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-white py-1"
              >
                <span>Shipping & Delivery</span>
                {openAccordions.shipping ? (
                  <X className="w-4 h-4 text-neutral-400" />
                ) : (
                  <Plus className="w-4 h-4 text-neutral-400" />
                )}
              </button>
              {openAccordions.shipping && (
                <div className="pt-2 text-xs text-neutral-400 space-y-1.5 font-sans animate-fade-in">
                  <p>• <strong>Free Shipping:</strong> Automatically applied on all orders of ₹{siteConfig.shipping.freeShippingThreshold} or more across India.</p>
                  <p>• <strong>Delivery Window:</strong> Delivered across India in {siteConfig.shipping.minDays}–{siteConfig.shipping.maxDays} business days with tracking.</p>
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
        <div className="space-y-8 pt-10 border-t border-white/10">
          <SectionHeader
            title="YOU MAY ALSO LIKE"
            viewAllHref="/shop"
            viewAllLabel="View all"
            headingAs="h3"
          />
          <ProductGrid products={relatedProducts} columns={4} />
        </div>
      )}

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
      />

      {/* Mobile Sticky Bottom Add-to-Cart Pill */}
      {showStickyBar && (
        <div
          data-testid="mobile-pdp-sticky-cta"
          className="lg:hidden fixed bottom-3 inset-x-3 z-40"
        >
          <Button
            variant="primary"
            size="lg"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className="w-full h-12 rounded-full shadow-2xl flex items-center justify-center gap-2 tracking-widest text-xs font-extrabold"
          >
            {isOutOfStock ? (
              <span>OUT OF STOCK</span>
            ) : isAdded ? (
              <>
                <Check className="w-4 h-4" />
                <span>ADDED TO CART</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-4 h-4" />
                <span>ADD TO CART · {formatCurrency(pricing.price)}</span>
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
