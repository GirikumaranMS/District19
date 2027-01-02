"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Plus,
  Search,
  Trash2,
  Edit3,
  Check,
  X,
  Tag,
  Sparkles,
  ImageIcon,
  Eye,
  Star,
  Flame,
  Layers,
  Save,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { PRODUCT_SIZES, compareProductSizes } from "@/config/sizes";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  adminInputClass,
  adminSelectClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";
import { CatalogTaxonomyModal } from "@/components/admin/CatalogTaxonomyModal";

interface ProductImageForm {
  id?: string;
  url: string;
  alt?: string;
  viewType: "front" | "back" | "detail" | "lifestyle";
  isPrimary: boolean;
}

interface ProductVariantForm {
  id?: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex?: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  isActive: boolean;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isTaxonomyOpen, setIsTaxonomyOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Add Product Form State
  const [addFormData, setAddFormData] = useState({
    name: "",
    sku: "",
    price: "",
    compareAtPrice: "",
    costPrice: "",
    categoryId: "",
    collectionId: "",
    description: "",
    shortDescription: "",
    material: "100% Combed Heavyweight Cotton (240 GSM)",
    fit: "Oversized / Boxy Fit",
    careInstructions: "Machine wash cold inside out. Do not tumble dry. Cool iron avoiding graphics.",
    tags: "streetwear, oversized, heavyweight",
    isFeatured: false,
    isNew: true,
    isBestSeller: false,
    isLimitedDrop: false,
    isPublished: true,
    images: [
      { url: "", viewType: "front" as const, isPrimary: true },
      { url: "", viewType: "back" as const, isPrimary: false },
    ],
    colors: "Obsidian Black, Raw Off-White",
    sizes: "XXS, XS, S, M, L, XL, XXL, 3XL, 4XL, 5XL",
    initialStock: 50,
  });

  const [newVariantColor, setNewVariantColor] = useState("Obsidian Black");
  const [newVariantSize, setNewVariantSize] = useState<string>("3XL");
  const [newVariantStock, setNewVariantStock] = useState("25");

  // Edit Product Form State
  const [editFormData, setEditFormData] = useState({
    id: "",
    name: "",
    sku: "",
    slug: "",
    price: "",
    compareAtPrice: "",
    costPrice: "",
    categoryId: "",
    collectionId: "",
    description: "",
    shortDescription: "",
    material: "",
    fit: "",
    careInstructions: "",
    tags: "",
    isFeatured: false,
    isNew: false,
    isBestSeller: false,
    isLimitedDrop: false,
    isPublished: true,
    images: [] as ProductImageForm[],
    variants: [] as ProductVariantForm[],
  });

  // Active Tab in Edit Modal
  const [editActiveTab, setEditActiveTab] = useState<"general" | "pricing" | "images" | "variants">("general");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, colRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/categories"),
        fetch("/api/collections"),
      ]);
      const pData = await prodRes.json();
      const cData = await catRes.json();
      const colData = await colRes.json();

      if (pData.products) setProducts(pData.products);
      if (cData.categories) setCategories(cData.categories);
      if (colData.collections) setCollections(colData.collections);
    } catch (err) {
      console.error("Fetch data error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Open Edit Modal and pre-fill form
  const handleOpenEdit = async (product: any) => {
    setEditingProductId(product.id);
    setEditActiveTab("general");

    const images: ProductImageForm[] = (product.images || []).map((img: any) => ({
      id: img.id,
      url: img.url,
      alt: img.alt || product.name,
      viewType: img.viewType || "front",
      isPrimary: Boolean(img.isPrimary),
    }));

    const variants: ProductVariantForm[] = (product.variants || []).map((v: any) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      colorName: v.colorName,
      colorHex: v.colorHex,
      price: v.price,
      compareAtPrice: v.compareAtPrice,
      stock: v.stock,
      isActive: v.isActive,
    })).sort(
      (a: ProductVariantForm, b: ProductVariantForm) =>
        a.colorName.localeCompare(b.colorName) || compareProductSizes(a.size, b.size)
    );
    if (variants[0]?.colorName) setNewVariantColor(variants[0].colorName);

    setEditFormData({
      id: product.id,
      name: product.name || "",
      sku: product.sku || "",
      slug: product.slug || "",
      price: product.price ? product.price.toString() : "",
      compareAtPrice: product.compareAtPrice ? product.compareAtPrice.toString() : "",
      costPrice: product.costPrice ? product.costPrice.toString() : "",
      categoryId: product.categoryId || "",
      collectionId: product.collectionId || "",
      description: product.description || "",
      shortDescription: product.shortDescription || "",
      material: product.material || "100% Combed Heavyweight Cotton (240 GSM)",
      fit: product.fit || "Oversized / Boxy Fit",
      careInstructions: product.careInstructions || "",
      tags: product.tags || "",
      isFeatured: Boolean(product.isFeatured),
      isNew: Boolean(product.isNew),
      isBestSeller: Boolean(product.isBestSeller),
      isLimitedDrop: Boolean(product.isLimitedDrop),
      isPublished: product.isPublished !== undefined ? Boolean(product.isPublished) : true,
      images: images.length > 0 ? images : [{ url: "", viewType: "front", isPrimary: true }],
      variants,
    });

    setIsEditModalOpen(true);
  };

  // Submit Edit Form
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFormData.name || !editFormData.price || !editingProductId) return;

    setIsSubmitting(true);
    try {
      const validImages = editFormData.images.filter((img) => img.url && img.url.trim().length > 0);

      const res = await fetch(`/api/admin/products/${editingProductId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editFormData,
          images: validImages,
          variants: editFormData.variants,
        }),
      });

      if (res.ok) {
        setIsEditModalOpen(false);
        setEditingProductId(null);
        await fetchData();
      } else {
        const errorData = await res.json();
        alert(errorData.message || "Failed to save product changes");
      }
    } catch (err) {
      console.error("Update product error:", err);
      alert("Error updating product");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Create New Product
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFormData.name || !addFormData.price) return;

    setIsSubmitting(true);
    try {
      const colorArray = addFormData.colors.split(",").map((c) => c.trim()).filter(Boolean);
      const sizeArray = addFormData.sizes.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
      const validImages = addFormData.images.filter((img) => img.url && img.url.trim().length > 0);

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...addFormData,
          colors: colorArray.length > 0 ? colorArray : ["Obsidian Black"],
          sizes: sizeArray.length > 0 ? sizeArray : ["S", "M", "L", "XL"],
          images: validImages,
        }),
      });

      if (res.ok) {
        setIsAddModalOpen(false);
        setAddFormData({
          name: "",
          sku: "",
          price: "",
          compareAtPrice: "",
          costPrice: "",
          categoryId: "",
          collectionId: "",
          description: "",
          shortDescription: "",
          material: "100% Combed Heavyweight Cotton (240 GSM)",
          fit: "Oversized / Boxy Fit",
          careInstructions: "Machine wash cold inside out.",
          tags: "streetwear, oversized",
          isFeatured: false,
          isNew: true,
          isBestSeller: false,
          isLimitedDrop: false,
          isPublished: true,
          images: [
            { url: "", viewType: "front", isPrimary: true },
            { url: "", viewType: "back", isPrimary: false },
          ],
          colors: "Obsidian Black, Raw Off-White",
          sizes: "XXS, XS, S, M, L, XL, XXL, 3XL, 4XL, 5XL",
          initialStock: 50,
        });
        await fetchData();
      } else {
        const errorData = await res.json();
        alert(errorData.message || "Failed to create product");
      }
    } catch (err) {
      console.error("Create product error", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Toggle Status
  const handleToggleStatus = async (id: string, field: string, currentValue: boolean) => {
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: !currentValue }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === id ? { ...p, [field]: !currentValue } : p))
        );
      }
    } catch (err) {
      console.error("Toggle error:", err);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete "${name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("search");
      if (q) setSearch(q);
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCat =
      selectedCategoryFilter === "all" || p.categoryId === selectedCategoryFilter;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Products"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AdminButton type="button" variant="secondary" onClick={() => setIsTaxonomyOpen(true)}>
              <Layers className="w-4 h-4" /> Categories & collections
            </AdminButton>
            <Link href="/admin/products/new">
              <AdminButton type="button" variant="primary">
                <Plus className="w-4 h-4" /> Add product
              </AdminButton>
            </Link>
          </div>
        }
      />

      {/* Filter & Search Bar matching design */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-4 h-4 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search name or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${adminInputClass} pl-9 bg-[var(--admin-surface)]`}
          />
        </div>

        <select
          value={selectedCategoryFilter}
          onChange={(e) => setSelectedCategoryFilter(e.target.value)}
          className={`${adminSelectClass} !w-auto min-w-[180px] bg-[var(--admin-surface)]`}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <AdminButton type="button" variant="secondary" isLoading={loading} onClick={fetchData}>
          Sync
        </AdminButton>
      </div>

      {/* Products Table */}
      <AdminCard title={`${filteredProducts.length} products`} noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={adminThClass}>Product</th>
                <th className={adminThClass}>SKU</th>
                <th className={adminThClass}>Category</th>
                <th className={adminThClass}>Price</th>
                <th className={adminThClass}>Stock</th>
                <th className={`${adminThClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-[var(--admin-text-muted)]">
                    No products match your search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const totalStock = (p.variants || []).reduce((acc: number, v: any) => acc + (v.stock || 0), 0);
                  const primaryImage = p.images?.find((img: any) => img.isPrimary)?.url || p.images?.[0]?.url;

                  return (
                    <tr key={p.id} className="hover:bg-[var(--admin-surface-2)] transition-colors">
                      <td className={adminTdClass}>
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 rounded-lg bg-[var(--admin-surface-2)] overflow-hidden shrink-0 border border-[var(--admin-border)]">
                            {primaryImage ? (
                              <Image
                                src={primaryImage}
                                alt={p.name}
                                fill
                                className="object-cover"
                                sizes="40px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[var(--admin-text-subtle)]">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <span className="font-medium text-[var(--admin-text)] line-clamp-1">
                            {p.name}
                          </span>
                        </div>
                      </td>

                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>{p.sku}</td>

                      <td className={`${adminTdClass} text-[var(--admin-text-muted)]`}>
                        {p.category?.name || "General"}
                      </td>

                      <td className={`${adminTdClass} tabular-nums`}>
                        <span className="font-medium text-[var(--admin-text)]">
                          {formatCurrency(p.price)}
                        </span>
                        {p.price <= 10 && (
                          <span className="ml-1.5 text-xs text-amber-600 dark:text-amber-400">
                            (check)
                          </span>
                        )}
                      </td>

                      <td className={`${adminTdClass} text-[var(--admin-text-muted)] tabular-nums`}>
                        {totalStock} units
                      </td>

                      <td className={`${adminTdClass} text-right whitespace-nowrap space-x-1.5`}>
                        <AdminButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenEdit(p)}
                        >
                          Edit
                        </AdminButton>
                        <AdminButton
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteProduct(p.id, p.name)}
                          title="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-red-500" />
                        </AdminButton>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>

      {/* ========================================================================= */}
      {/* FULL EDIT PRODUCT MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={`EDIT PRODUCT: ${editFormData.name.toUpperCase()}`}
        maxWidth="3xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-6">
          {/* Navigation Tabs */}
          <div className="flex flex-wrap border-b border-[var(--admin-border)] -mx-6 px-6 gap-4">
            <button
              type="button"
              onClick={() => setEditActiveTab("general")}
              className={`pb-3 text-xs font-medium transition-colors border-b-2 ${
                editActiveTab === "general"
                  ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-semibold"
                  : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              1. General details
            </button>
            <button
              type="button"
              onClick={() => setEditActiveTab("pricing")}
              className={`pb-3 text-xs font-medium transition-colors border-b-2 ${
                editActiveTab === "pricing"
                  ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-semibold"
                  : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              2. Pricing & category
            </button>
            <button
              type="button"
              onClick={() => setEditActiveTab("images")}
              className={`pb-3 text-xs font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
                editActiveTab === "images"
                  ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-semibold"
                  : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>3. Images ({editFormData.images.filter((i) => i.url).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setEditActiveTab("variants")}
              className={`pb-3 text-xs font-medium transition-colors border-b-2 flex items-center gap-1.5 ${
                editActiveTab === "variants"
                  ? "border-[var(--admin-accent)] text-[var(--admin-accent-text)] font-semibold"
                  : "border-transparent text-[var(--admin-text-muted)] hover:text-[var(--admin-text)]"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>4. Stock & variants ({editFormData.variants.length})</span>
            </button>
          </div>

          {/* TAB 1: GENERAL */}
          {editActiveTab === "general" && (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Product Title"
                  placeholder="e.g. Signature Oversized Tee"
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  required
                />
                <Input
                  label="SKU Code"
                  placeholder="D19-ACID-01"
                  value={editFormData.sku}
                  onChange={(e) => setEditFormData({ ...editFormData, sku: e.target.value })}
                  required
                />
              </div>

              <Input
                label="Short Highlight / Tagline"
                placeholder="240 GSM Luxury Streetwear Silhouette"
                value={editFormData.shortDescription}
                onChange={(e) => setEditFormData({ ...editFormData, shortDescription: e.target.value })}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                  Detailed Description
                </label>
                <textarea
                  rows={4}
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  placeholder="Full editorial description regarding cut, drape, heavyweight cotton, styling tips..."
                  className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-white font-sans"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Fabric & Density"
                  placeholder="100% Combed Cotton (240 GSM)"
                  value={editFormData.material}
                  onChange={(e) => setEditFormData({ ...editFormData, material: e.target.value })}
                />
                <Input
                  label="Silhouette / Fit"
                  placeholder="Oversized Boxy Dropped Shoulder"
                  value={editFormData.fit}
                  onChange={(e) => setEditFormData({ ...editFormData, fit: e.target.value })}
                />
              </div>

              <Input
                label="Care Instructions"
                placeholder="Machine wash cold inside out, air dry"
                value={editFormData.careInstructions}
                onChange={(e) => setEditFormData({ ...editFormData, careInstructions: e.target.value })}
              />

              <Input
                label="Search Tags (comma-separated)"
                placeholder="oversized, graphic, limited, drop, black"
                value={editFormData.tags}
                onChange={(e) => setEditFormData({ ...editFormData, tags: e.target.value })}
              />
            </div>
          )}

          {/* TAB 2: PRICING & CATEGORY */}
          {editActiveTab === "pricing" && (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Retail Price (INR)"
                  type="number"
                  placeholder="1499"
                  value={editFormData.price}
                  onChange={(e) => setEditFormData({ ...editFormData, price: e.target.value })}
                  required
                />
                <Input
                  label="Compare At Price (Strikethrough)"
                  type="number"
                  placeholder="1999"
                  value={editFormData.compareAtPrice}
                  onChange={(e) => setEditFormData({ ...editFormData, compareAtPrice: e.target.value })}
                />
                <Input
                  label="Cost Price (Internal Margin)"
                  type="number"
                  placeholder="600"
                  value={editFormData.costPrice}
                  onChange={(e) => setEditFormData({ ...editFormData, costPrice: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                    Category Silhouette
                  </label>
                  <select
                    value={editFormData.categoryId}
                    onChange={(e) => setEditFormData({ ...editFormData, categoryId: e.target.value })}
                    className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs uppercase font-mono text-white focus:outline-none focus:border-white"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                    Curated Collection Capsule
                  </label>
                  <select
                    value={editFormData.collectionId}
                    onChange={(e) => setEditFormData({ ...editFormData, collectionId: e.target.value })}
                    className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs uppercase font-mono text-white focus:outline-none focus:border-white"
                  >
                    <option value="">None / Standalone</option>
                    {collections.map((col) => (
                      <option key={col.id} value={col.id}>
                        {col.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Flags */}
              <div className="p-4 bg-[#141414] border border-[#262626] space-y-3">
                <span className="text-[11px] font-mono uppercase font-bold text-neutral-400 block">
                  Product Badges & Visibility:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
                    <input
                      type="checkbox"
                      checked={editFormData.isPublished}
                      onChange={(e) => setEditFormData({ ...editFormData, isPublished: e.target.checked })}
                      className="accent-white"
                    />
                    <span>Published</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
                    <input
                      type="checkbox"
                      checked={editFormData.isFeatured}
                      onChange={(e) => setEditFormData({ ...editFormData, isFeatured: e.target.checked })}
                      className="accent-amber-400"
                    />
                    <span>Featured Hero</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
                    <input
                      type="checkbox"
                      checked={editFormData.isBestSeller}
                      onChange={(e) => setEditFormData({ ...editFormData, isBestSeller: e.target.checked })}
                      className="accent-purple-400"
                    />
                    <span>Best Seller</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
                    <input
                      type="checkbox"
                      checked={editFormData.isNew}
                      onChange={(e) => setEditFormData({ ...editFormData, isNew: e.target.checked })}
                      className="accent-white"
                    />
                    <span>New Drop</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-red-400 font-bold">
                    <input
                      type="checkbox"
                      checked={editFormData.isLimitedDrop}
                      onChange={(e) => setEditFormData({ ...editFormData, isLimitedDrop: e.target.checked })}
                      className="accent-red-500"
                    />
                    <span>Limited Drop</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: IMAGES */}
          {editActiveTab === "images" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <p className="text-xs text-neutral-400">
                  Add image URLs with their camera angles. The primary image serves as the catalog thumbnail.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEditFormData({
                      ...editFormData,
                      images: [
                        ...editFormData.images,
                        { url: "", viewType: "detail", isPrimary: false },
                      ],
                    })
                  }
                  className="flex items-center gap-1.5 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>ADD IMAGE URL</span>
                </Button>
              </div>

              <div className="space-y-3">
                {editFormData.images.map((img, index) => (
                  <div
                    key={index}
                    className="p-3 bg-[#141414] border border-[#282828] flex flex-col sm:flex-row items-start sm:items-center gap-3"
                  >
                    {/* Image Preview Thumbnail */}
                    <div className="relative w-16 aspect-[4/5] bg-black border border-[#333] flex-shrink-0 overflow-hidden">
                      {img.url ? (
                        <Image
                          src={img.url}
                          alt={`Angle ${index + 1}`}
                          fill
                          className="object-cover"
                          sizes="64px"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-600">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    {/* Image URL Input */}
                    <div className="flex-1 space-y-1 w-full">
                      <input
                        type="text"
                        placeholder="https://images.unsplash.com/photo-..."
                        value={img.url}
                        onChange={(e) => {
                          const updated = [...editFormData.images];
                          updated[index].url = e.target.value;
                          setEditFormData({ ...editFormData, images: updated });
                        }}
                        className="w-full bg-[#1b1b1b] border border-[#333] px-3 py-2 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-white"
                      />
                    </div>

                    {/* Angle Selector */}
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <select
                        value={img.viewType}
                        onChange={(e: any) => {
                          const updated = [...editFormData.images];
                          updated[index].viewType = e.target.value;
                          setEditFormData({ ...editFormData, images: updated });
                        }}
                        className="bg-[#1b1b1b] border border-[#333] px-2.5 py-2 text-xs font-mono uppercase text-white focus:outline-none"
                      >
                        <option value="front">Front View</option>
                        <option value="back">Back View</option>
                        <option value="detail">Detail / Fabric</option>
                        <option value="lifestyle">Editorial Model</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          const updated = editFormData.images.map((im, i) => ({
                            ...im,
                            isPrimary: i === index,
                          }));
                          setEditFormData({ ...editFormData, images: updated });
                        }}
                        className={`px-2.5 py-2 text-[10px] uppercase font-bold border transition-colors ${
                          img.isPrimary
                            ? "bg-amber-950 text-amber-300 border-amber-800"
                            : "bg-[#222] text-neutral-400 border-[#333] hover:text-white"
                        }`}
                      >
                        {img.isPrimary ? "★ Primary" : "Make Primary"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const updated = editFormData.images.filter((_, i) => i !== index);
                          setEditFormData({ ...editFormData, images: updated });
                        }}
                        className="p-2 text-neutral-500 hover:text-red-400 transition-colors"
                        title="Remove Image"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: VARIANTS & STOCK */}
          {editActiveTab === "variants" && (
            <div className="space-y-4 animate-fade-in">
              <p className="text-xs text-neutral-400">
                Adjust SKU inventory, override individual variant retail pricing, activate/deactivate sizes, or add stock for new sizes ({PRODUCT_SIZES.join(", ")}).
              </p>

              {/* Quick Add New Size Variant */}
              <div className="p-3 bg-[#141414] border border-[#282828] flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[130px]">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Color</label>
                  <input
                    type="text"
                    value={newVariantColor}
                    onChange={(e) => setNewVariantColor(e.target.value)}
                    placeholder="Obsidian Black"
                    className="w-full bg-[#1b1b1b] border border-[#333] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div className="w-24">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Size</label>
                  <select
                    value={newVariantSize}
                    onChange={(e) => setNewVariantSize(e.target.value)}
                    className="w-full bg-[#1b1b1b] border border-[#333] px-2 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  >
                    {PRODUCT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-24">
                  <label className="block text-[10px] font-mono uppercase text-neutral-400 mb-1">Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={newVariantStock}
                    onChange={(e) => setNewVariantStock(e.target.value)}
                    className="w-full bg-[#1b1b1b] border border-[#333] px-2 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const col = newVariantColor.trim() || "Obsidian Black";
                    const sz = newVariantSize;
                    const stk = Math.max(0, parseInt(newVariantStock, 10) || 0);
                    const existingIdx = editFormData.variants.findIndex(
                      (v) => v.colorName.toLowerCase() === col.toLowerCase() && v.size === sz
                    );
                    if (existingIdx >= 0) {
                      const updated = [...editFormData.variants];
                      updated[existingIdx] = { ...updated[existingIdx], stock: stk, isActive: true };
                      setEditFormData({ ...editFormData, variants: updated });
                      return;
                    }
                    const matchedCol = editFormData.variants.find(
                      (v) => v.colorName.toLowerCase() === col.toLowerCase()
                    );
                    const nextVariants = [
                      ...editFormData.variants,
                      {
                        sku: `${editFormData.sku || "D19"}-${col.substring(0, 3).toUpperCase()}-${sz}`,
                        size: sz,
                        colorName: matchedCol?.colorName || col,
                        colorHex: matchedCol?.colorHex || "#0A0A0A",
                        price: parseFloat(editFormData.price) || 999,
                        stock: stk,
                        isActive: true,
                      },
                    ].sort(
                      (a, b) => a.colorName.localeCompare(b.colorName) || compareProductSizes(a.size, b.size)
                    );
                    setEditFormData({ ...editFormData, variants: nextVariants });
                  }}
                  className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs font-mono uppercase rounded-[3px]"
                >
                  + Add / Set Size
                </button>
              </div>

              <div className="border border-[#282828] bg-[#141414] overflow-x-auto max-h-[360px]">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#1c1c1c] text-neutral-400 sticky top-0 border-b border-[#282828]">
                    <tr>
                      <th className="p-2.5">COLOR</th>
                      <th className="p-2.5">SIZE</th>
                      <th className="p-2.5">SKU</th>
                      <th className="p-2.5">STOCK</th>
                      <th className="p-2.5">PRICE (₹)</th>
                      <th className="p-2.5">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222]">
                    {editFormData.variants.map((v, index) => (
                      <tr key={v.id || index} className="hover:bg-[#1b1b1b]">
                        <td className="p-2.5">
                          <span className="font-bold text-white uppercase">{v.colorName}</span>
                        </td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 bg-[#222] text-white font-bold">{v.size}</span>
                        </td>
                        <td className="p-2.5 text-neutral-400 text-[11px]">{v.sku}</td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            value={v.stock}
                            onChange={(e) => {
                              const updated = [...editFormData.variants];
                              updated[index].stock = parseInt(e.target.value, 10) || 0;
                              setEditFormData({ ...editFormData, variants: updated });
                            }}
                            className="w-20 bg-[#222] border border-[#333] px-2 py-1 text-white text-xs font-mono focus:outline-none focus:border-white"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            value={v.price}
                            onChange={(e) => {
                              const updated = [...editFormData.variants];
                              updated[index].price = parseFloat(e.target.value) || 0;
                              setEditFormData({ ...editFormData, variants: updated });
                            }}
                            className="w-24 bg-[#222] border border-[#333] px-2 py-1 text-white text-xs font-mono focus:outline-none focus:border-white"
                          />
                        </td>
                        <td className="p-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...editFormData.variants];
                              updated[index].isActive = !updated[index].isActive;
                              setEditFormData({ ...editFormData, variants: updated });
                            }}
                            className={`px-2 py-0.5 text-[9px] uppercase font-bold border ${
                              v.isActive
                                ? "bg-emerald-950 text-emerald-300 border-emerald-800"
                                : "bg-neutral-900 text-neutral-500 border-neutral-700"
                            }`}
                          >
                            {v.isActive ? "Active" : "Disabled"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Modal Footer Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--admin-border)]">
            <AdminButton
              type="button"
              variant="secondary"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </AdminButton>
            <AdminButton
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
            >
              <Save className="w-4 h-4" />
              <span>Save product changes</span>
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* ADD NEW PRODUCT MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="ADD NEW STREETWEAR PIECE"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Product Name"
              placeholder="e.g. Neo-Tokyo Heavyweight Tee"
              value={addFormData.name}
              onChange={(e) => setAddFormData({ ...addFormData, name: e.target.value })}
              required
            />
            <Input
              label="SKU Code"
              placeholder="D19-TOKYO-01"
              value={addFormData.sku}
              onChange={(e) => setAddFormData({ ...addFormData, sku: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Input
              label="Retail Price (INR)"
              type="number"
              placeholder="1499"
              value={addFormData.price}
              onChange={(e) => setAddFormData({ ...addFormData, price: e.target.value })}
              required
            />
            <Input
              label="Compare Price"
              type="number"
              placeholder="1999"
              value={addFormData.compareAtPrice}
              onChange={(e) => setAddFormData({ ...addFormData, compareAtPrice: e.target.value })}
            />
            <Input
              label="Stock Per Variant"
              type="number"
              placeholder="50"
              value={addFormData.initialStock.toString()}
              onChange={(e) => setAddFormData({ ...addFormData, initialStock: parseInt(e.target.value, 10) || 50 })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Category
              </label>
              <select
                value={addFormData.categoryId}
                onChange={(e) => setAddFormData({ ...addFormData, categoryId: e.target.value })}
                className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs uppercase font-mono text-white focus:outline-none focus:border-white"
              >
                <option value="">Select Category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Collection
              </label>
              <select
                value={addFormData.collectionId}
                onChange={(e) => setAddFormData({ ...addFormData, collectionId: e.target.value })}
                className="w-full bg-[#141414] border border-[#2a2a2a] px-3 py-3 text-xs uppercase font-mono text-white focus:outline-none focus:border-white"
              >
                <option value="">None / Standalone</option>
                {collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Images */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Product Images (Front & Back URLs)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                placeholder="Front Angle Image URL..."
                value={addFormData.images[0]?.url || ""}
                onChange={(e) => {
                  const imgs = [...addFormData.images];
                  imgs[0] = { url: e.target.value, viewType: "front", isPrimary: true };
                  setAddFormData({ ...addFormData, images: imgs });
                }}
              />
              <Input
                placeholder="Back Angle Image URL..."
                value={addFormData.images[1]?.url || ""}
                onChange={(e) => {
                  const imgs = [...addFormData.images];
                  imgs[1] = { url: e.target.value, viewType: "back", isPrimary: false };
                  setAddFormData({ ...addFormData, images: imgs });
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Color Swatches (comma-separated)"
              placeholder="Obsidian Black, Raw Off-White, Charcoal"
              value={addFormData.colors}
              onChange={(e) => setAddFormData({ ...addFormData, colors: e.target.value })}
            />
            <Input
              label="Sizes (comma-separated)"
              placeholder="XXS, XS, S, M, L, XL, XXL, 3XL, 4XL, 5XL"
              value={addFormData.sizes}
              onChange={(e) => setAddFormData({ ...addFormData, sizes: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Detailed Description
            </label>
            <textarea
              rows={3}
              value={addFormData.description}
              onChange={(e) => setAddFormData({ ...addFormData, description: e.target.value })}
              placeholder="Detailed description of streetwear fit, fabric density, and graphics..."
              className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-white"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
              <input
                type="checkbox"
                checked={addFormData.isFeatured}
                onChange={(e) => setAddFormData({ ...addFormData, isFeatured: e.target.checked })}
                className="accent-white"
              />
              <span>Featured</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
              <input
                type="checkbox"
                checked={addFormData.isBestSeller}
                onChange={(e) => setAddFormData({ ...addFormData, isBestSeller: e.target.checked })}
                className="accent-white"
              />
              <span>Best Seller</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-red-400 font-bold">
              <input
                type="checkbox"
                checked={addFormData.isLimitedDrop}
                onChange={(e) => setAddFormData({ ...addFormData, isLimitedDrop: e.target.checked })}
                className="accent-red-500"
              />
              <span>Limited Drop</span>
            </label>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full mt-4 text-xs tracking-widest"
          >
            CREATE PRODUCT & GENERATE VARIANTS
          </Button>
        </form>
      </Modal>

      <CatalogTaxonomyModal
        isOpen={isTaxonomyOpen}
        onClose={() => setIsTaxonomyOpen(false)}
        onChanged={() => void fetchData()}
      />
    </div>
  );
}
