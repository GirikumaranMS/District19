import { Link } from "react-router-dom";
import { Heart, Palette } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { formatInr } from "@/lib/utils";
import { useWishlistStore } from "@/stores/wishlist-store";
import type { Product } from "@/types/domain";

export function ProductCard({ product }: { product: Product }) {
  const { toggle, has } = useWishlistStore();
  const wished = has(product.id);
  const primaryImg =
    product.images.find((i) => i.isPrimary)?.url ||
    product.images[0]?.url ||
    "/assets/garments/tee-black.png";

  const hasDiscount =
    product.compareAtPriceInr != null && product.compareAtPriceInr > product.basePriceInr;
  const discountPct = hasDiscount
    ? Math.round(
        ((product.compareAtPriceInr! - product.basePriceInr) / product.compareAtPriceInr!) * 100
      )
    : 0;

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.colorHex.toLowerCase(), v])).values()
  ).slice(0, 5);

  return (
    <article className="group flex flex-col rounded-xl border border-white/10 bg-[#111111] overflow-hidden hover:border-amber-400/50 transition-colors">
      <div className="relative aspect-[4/5] bg-[#161616] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={primaryImg}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>

        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {product.productType === "CUSTOMIZABLE" ? (
            <Badge variant="amber">CUSTOM STUDIO</Badge>
          ) : product.isNew ? (
            <Badge variant="neutral">NEW DROP</Badge>
          ) : null}
          {discountPct > 0 && <Badge variant="success">-{discountPct}%</Badge>}
        </div>

        <button
          type="button"
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          onClick={() => {
            const added = toggle(product);
            toast.success(added ? "Saved to wishlist" : "Removed from wishlist");
          }}
          className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/70 border border-white/15 flex items-center justify-center text-white hover:border-amber-400"
        >
          <Heart className={`w-4 h-4 ${wished ? "fill-amber-400 text-amber-400" : ""}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#A3A3A3]">
            {product.category?.name || `${product.gsm} GSM`}
          </div>
          <Link to={`/product/${product.slug}`} className="block">
            <h3 className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors line-clamp-1">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="space-y-2.5">
          {uniqueColors.length > 0 && (
            <div className="flex items-center gap-1.5">
              {uniqueColors.map((v) => (
                <span
                  key={v.id}
                  title={v.colorName}
                  className="w-3.5 h-3.5 rounded-full border border-white/25"
                  style={{ backgroundColor: v.colorHex }}
                />
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-mono font-bold text-white">
                {formatInr(product.basePriceInr)}
              </span>
              {hasDiscount && (
                <span className="text-xs font-mono text-neutral-500 line-through">
                  {formatInr(product.compareAtPriceInr!)}
                </span>
              )}
            </div>

            {product.productType === "CUSTOMIZABLE" && (
              <Link
                to={`/design/${product.id}`}
                className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-amber-400 hover:underline"
              >
                <Palette className="w-3 h-3" />
                <span>Customize</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
