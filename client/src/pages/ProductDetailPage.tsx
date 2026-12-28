import React, { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Minus, Palette, Plus, Ruler, ShoppingBag, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/products/ProductCard";
import { formatInr } from "@/lib/utils";
import { catalogApi } from "@/services/api";
import { useCartStore } from "@/stores/cart-store";

export function ProductDetailPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const addItem = useCartStore((s) => s.addItem);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["product-detail", slug],
    queryFn: () => catalogApi.getProduct(slug),
    enabled: Boolean(slug),
    retry: false,
  });

  const product = data?.data.product;
  const related = data?.data.related || [];

  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product?.variants.length) return;
    const active = product.variants.filter((v) => v.isActive);
    const first = active[0] || product.variants[0];
    setSelectedColor(first.colorName);
    setSelectedSize(first.size);
    setActiveImageIdx(0);
  }, [product]);

  if (isLoading) {
    return (
      <div className="d19-container py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-[4/5] rounded-2xl bg-[#111111] animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 bg-[#111111] rounded animate-pulse" />
          <div className="h-24 bg-[#111111] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="d19-container py-20 text-center space-y-4">
        <h1 className="text-2xl font-black uppercase text-white">Product Not Found</h1>
        <Button asChild variant="secondary">
          <Link to="/shop">Back to Shop</Link>
        </Button>
      </div>
    );
  }

  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: "fallback",
            url: "/assets/garments/tee-black.png",
            altText: product.name,
            viewType: "front" as const,
            isPrimary: true,
            sortOrder: 0,
          },
        ];

  const colors = Array.from(
    new Map(product.variants.map((v) => [v.colorName, v])).values()
  );
  const sizesForColor = product.variants.filter(
    (v) => v.colorName === selectedColor && v.isActive
  );
  const activeVariant =
    sizesForColor.find((v) => v.size === selectedSize) || sizesForColor[0] || product.variants[0];

  const unitPrice = activeVariant?.priceOverrideInr ?? product.basePriceInr;
  const stockAvailable = activeVariant?.stockAvailable ?? 0;

  const handleAddToCart = () => {
    if (!activeVariant) {
      toast.error("Select a colour and size first.");
      return;
    }
    if (stockAvailable < quantity) {
      toast.error("Requested quantity exceeds available stock.");
      return;
    }
    addItem({
      productId: product.id,
      variantId: activeVariant.id,
      slug: product.slug,
      name: product.name,
      itemType: product.productType === "CUSTOMIZABLE" ? "CUSTOM" : "READY_MADE",
      colorName: activeVariant.colorName,
      colorHex: activeVariant.colorHex,
      size: activeVariant.size,
      quantity,
      unitPriceInr: unitPrice,
      imageUrl: images[0].url,
    });
    toast.success(`Added ${product.name} (${activeVariant.size}) to bag.`);
  };

  return (
    <div className="d19-container py-10 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-white/10 bg-[#111111]">
            <img
              src={images[activeImageIdx]?.url || images[0].url}
              alt={images[activeImageIdx]?.altText || product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 h-24 rounded-lg overflow-hidden border ${
                    idx === activeImageIdx ? "border-amber-400" : "border-white/15 opacity-70"
                  }`}
                >
                  <img src={img.url} alt={img.viewType} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Variants */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-2 border-b border-white/10 pb-5">
            <div className="flex items-center gap-2">
              <Badge variant={product.productType === "CUSTOMIZABLE" ? "amber" : "neutral"}>
                {product.productType === "CUSTOMIZABLE" ? "CUSTOMIZABLE BLANK" : "READY-MADE"}
              </Badge>
              <span className="text-[11px] font-mono text-[#A3A3A3]">{product.gsm} GSM</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              {product.name}
            </h1>
            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-mono font-black text-white">
                {formatInr(unitPrice)}
              </span>
              {product.compareAtPriceInr && product.compareAtPriceInr > unitPrice && (
                <span className="text-sm font-mono text-neutral-500 line-through">
                  {formatInr(product.compareAtPriceInr)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-neutral-300 leading-relaxed">{product.description}</p>

          {/* Colors */}
          {colors.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-mono font-bold uppercase text-neutral-400">
                Colour: <span className="text-white">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {colors.map((v) => (
                  <button
                    key={v.colorName}
                    type="button"
                    onClick={() => {
                      setSelectedColor(v.colorName);
                      const firstForColor = product.variants.find(
                        (item) => item.colorName === v.colorName && item.isActive
                      );
                      if (firstForColor) setSelectedSize(firstForColor.size);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${
                      selectedColor === v.colorName
                        ? "border-amber-400 bg-amber-400/10 text-white"
                        : "border-white/15 bg-[#111111] text-neutral-300"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/30"
                      style={{ backgroundColor: v.colorHex }}
                    />
                    <span>{v.colorName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sizes + Size Guide */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-neutral-400">
                Size ({stockAvailable} in stock)
              </span>
              <Dialog.Root>
                <Dialog.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-mono text-amber-400 hover:underline"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Guide</span>
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-white/15 bg-[#111111] p-6 text-white space-y-4">
                    <div className="flex items-center justify-between">
                      <Dialog.Title className="text-sm font-black uppercase">
                        Oversized Size Chart (Inches)
                      </Dialog.Title>
                      <Dialog.Close asChild>
                        <button type="button" aria-label="Close" className="text-neutral-400 hover:text-white">
                          <X className="w-4 h-4" />
                        </button>
                      </Dialog.Close>
                    </div>
                    <div className="text-xs font-mono divide-y divide-white/10">
                      <div className="grid grid-cols-3 py-2 text-amber-400 font-bold">
                        <span>Size</span>
                        <span>Chest</span>
                        <span>Length</span>
                      </div>
                      {[
                        ["S", "42\"", "27.5\""],
                        ["M", "44\"", "28.5\""],
                        ["L", "46\"", "29.5\""],
                        ["XL", "48\"", "30.5\""],
                        ["XXL", "50\"", "31.5\""],
                      ].map(([sz, ch, len]) => (
                        <div key={sz} className="grid grid-cols-3 py-2 text-neutral-300">
                          <span>{sz}</span>
                          <span>{ch}</span>
                          <span>{len}</span>
                        </div>
                      ))}
                    </div>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </div>

            <div className="flex flex-wrap gap-2">
              {sizesForColor.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stockAvailable <= 0}
                  onClick={() => setSelectedSize(v.size)}
                  className={`min-w-[48px] h-10 px-3 rounded-lg border text-xs font-mono font-bold transition-colors ${
                    selectedSize === v.size
                      ? "border-amber-400 bg-amber-400 text-black"
                      : v.stockAvailable > 0
                        ? "border-white/15 bg-[#111111] text-white hover:border-white/40"
                        : "border-white/10 bg-[#0d0d0d] text-neutral-600 line-through"
                  }`}
                >
                  {v.size}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center border border-white/15 rounded-lg bg-[#111111]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-neutral-300 hover:text-white"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-xs font-mono font-bold text-white">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="p-2.5 text-neutral-300 hover:text-white"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <span className="text-xs font-mono text-[#A3A3A3] inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-amber-400" /> Dispatched in 7–10 business days
              </span>
            </div>

            {product.productType === "CUSTOMIZABLE" && (
              <Button size="lg" className="w-full" asChild>
                <Link to={`/design/${product.id}`}>
                  <Palette className="w-4 h-4" />
                  <span>DESIGN YOUR T-SHIRT</span>
                </Link>
              </Button>
            )}

            <Button
              size="lg"
              variant={product.productType === "CUSTOMIZABLE" ? "secondary" : "default"}
              disabled={stockAvailable <= 0}
              onClick={handleAddToCart}
              className="w-full"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{stockAvailable <= 0 ? "OUT OF STOCK" : "ADD TO CART"}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-6 pt-8 border-t border-white/10">
          <h2 className="text-xl font-black uppercase text-white">Related Releases</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default ProductDetailPage;
