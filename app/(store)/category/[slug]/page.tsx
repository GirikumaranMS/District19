import React from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCachedCategoryPage } from "@/lib/cache/catalog-cache";
import { ProductGrid } from "@/components/product/ProductGrid";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props) {
  try {
    const {
      value: { category },
    } = await getCachedCategoryPage(params.slug);

    if (!category) return { title: "Category" };

    return {
      title: `${category.name} T-Shirts`,
      description: category.description || `Shop premium ${category.name} streetwear t-shirts by District19.`,
    };
  } catch (error) {
    console.error("Error generating category metadata:", error);
    return { title: "Category" };
  }
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = params;

  let category: { id: string; name: string; description: string | null } | null = null;
  let products: any[] = [];
  let dbUnavailable = false;

  try {
    const { value } = await getCachedCategoryPage(slug);
    category = value.category;
    products = value.products;
  } catch (error) {
    console.error("Error fetching category:", error);
    dbUnavailable = true;
  }

  if (!dbUnavailable && !category) {
    notFound();
  }

  const displayName = category?.name || slug.replace(/-/g, " ");

  return (
    <div className="d19-container py-10 space-y-10">
      {/* Category Header */}
      <div className="border-b border-[#222222] pb-8 space-y-3">
        <nav className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-neutral-500">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-white transition-colors">Shop</Link>
          <span>/</span>
          <span className="text-white">{displayName}</span>
        </nav>

        <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white">
          {displayName}
        </h1>
        {category?.description && (
          <p className="text-sm text-neutral-400 max-w-2xl leading-relaxed">
            {category.description}
          </p>
        )}
      </div>

      {/* Grid */}
      <ProductGrid products={products} columns={4} />
    </div>
  );
}
