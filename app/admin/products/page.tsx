"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Plus, Search, Trash2, Edit3, Check, X, Tag, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    sku: "",
    price: "",
    compareAtPrice: "",
    categoryId: "",
    description: "",
    shortDescription: "",
    material: "100% Combed Heavyweight Cotton (240 GSM)",
    fit: "Oversized / Boxy Fit",
    isFeatured: false,
    isNew: true,
    isBestSeller: false,
    isLimitedDrop: false,
    imageUrl: "",
    colors: "Obsidian Black, Raw Off-White",
    sizes: "XS, S, M, L, XL, XXL",
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/admin/products"),
        fetch("/api/categories"),
      ]);
      const pData = await prodRes.json();
      const cData = await catRes.json();
      if (pData.products) setProducts(pData.products);
      if (cData.categories) setCategories(cData.categories);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.price) return;

    setIsSubmitting(true);
    try {
      const colorArray = formData.colors.split(",").map((c) => c.trim()).filter(Boolean);
      const sizeArray = formData.sizes.split(",").map((s) => s.trim()).filter(Boolean);
      const imagesArray = formData.imageUrl
        ? [{ url: formData.imageUrl, viewType: "front", isPrimary: true }]
        : [];

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          colors: colorArray,
          sizes: sizeArray,
          images: imagesArray,
        }),
      });

      if (res.ok) {
        setIsAddModalOpen(false);
        setFormData({
          name: "",
          sku: "",
          price: "",
          compareAtPrice: "",
          categoryId: "",
          description: "",
          shortDescription: "",
          material: "100% Combed Heavyweight Cotton (240 GSM)",
          fit: "Oversized / Boxy Fit",
          isFeatured: false,
          isNew: true,
          isBestSeller: false,
          isLimitedDrop: false,
          imageUrl: "",
          colors: "Obsidian Black, Raw Off-White",
          sizes: "XS, S, M, L, XL, XXL",
        });
        fetchData();
      }
    } catch (err) {
      console.error("Create product error", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this product?")) return;
    try {
      await fetch(`/api/admin/products/${id}`, { method: "DELETE" });
      setProducts(products.filter((p) => p.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredProducts = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <span className="text-xs font-mono font-bold tracking-widest uppercase text-neutral-400">
            Catalog Management
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
            PRODUCTS ({products.length})
          </h1>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>ADD NEW PRODUCT</span>
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="SEARCH PRODUCTS BY NAME OR SKU..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[#111111] border border-[#222] pl-10 pr-4 py-2.5 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
        />
      </div>

      {/* Products Table */}
      <div className="border border-[#222] bg-[#0E0E0E] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#141414] text-neutral-400 border-b border-[#222]">
            <tr>
              <th className="p-3">ITEM</th>
              <th className="p-3">SKU</th>
              <th className="p-3">CATEGORY</th>
              <th className="p-3">PRICE</th>
              <th className="p-3">VARIANTS</th>
              <th className="p-3">STATUS</th>
              <th className="p-3 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1c1c1c]">
            {filteredProducts.map((p) => (
              <tr key={p.id} className="hover:bg-[#141414] transition-colors">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 aspect-[4/5] bg-neutral-900 overflow-hidden flex-shrink-0 border border-[#222]">
                      <Image
                        src={p.images[0]?.url || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=200&q=80"}
                        alt={p.name}
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                    <div>
                      <span className="font-bold text-white uppercase block line-clamp-1">{p.name}</span>
                      <span className="text-[10px] text-neutral-500">{p.variants?.length || 0} SKUs created</span>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-neutral-300">{p.sku}</td>
                <td className="p-3 text-neutral-400">{p.category?.name || "Streetwear"}</td>
                <td className="p-3 font-bold text-white">{formatCurrency(p.price)}</td>
                <td className="p-3 text-neutral-400 font-mono">
                  {Array.from(new Set(p.variants?.map((v: any) => v.size))).join(", ") || "XS-XXL"}
                </td>
                <td className="p-3">
                  <span className="text-[9px] font-bold px-2 py-0.5 uppercase bg-emerald-950 text-emerald-400 border border-emerald-800">
                    PUBLISHED
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button
                    onClick={() => handleDeleteProduct(p.id)}
                    className="p-1.5 text-neutral-500 hover:text-red-400 transition-colors"
                    title="Delete Product"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      <Modal isOpen={isAddModalOpen} onClose={() => setIsAddModalOpen(false)} title="ADD NEW STREETWEAR PRODUCT" maxWidth="2xl">
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Product Name"
              placeholder="District19 Graphic Tee"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input
              label="SKU Code"
              placeholder="D19-GRP-01"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Retail Price (INR)"
              type="number"
              placeholder="1499"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              required
            />
            <Input
              label="Compare Price (Strikethrough)"
              type="number"
              placeholder="1999"
              value={formData.compareAtPrice}
              onChange={(e) => setFormData({ ...formData, compareAtPrice: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Category
            </label>
            <select
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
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

          <Input
            label="Product Image URL"
            placeholder="https://images.unsplash.com/photo-..."
            value={formData.imageUrl}
            onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Color Swatches (comma-separated)"
              placeholder="Obsidian Black, Raw Off-White, Charcoal"
              value={formData.colors}
              onChange={(e) => setFormData({ ...formData, colors: e.target.value })}
            />
            <Input
              label="Sizes (comma-separated)"
              placeholder="XS, S, M, L, XL, XXL"
              value={formData.sizes}
              onChange={(e) => setFormData({ ...formData, sizes: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
              Detailed Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed description of streetwear fit, fabric density, and graphics..."
              className="w-full bg-[#141414] border border-[#2a2a2a] p-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-white"
            />
          </div>

          <div className="flex gap-4 pt-2">
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
              <input
                type="checkbox"
                checked={formData.isFeatured}
                onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                className="accent-white"
              />
              <span>Featured</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-white">
              <input
                type="checkbox"
                checked={formData.isBestSeller}
                onChange={(e) => setFormData({ ...formData, isBestSeller: e.target.checked })}
                className="accent-white"
              />
              <span>Best Seller</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-mono cursor-pointer text-red-400 font-bold">
              <input
                type="checkbox"
                checked={formData.isLimitedDrop}
                onChange={(e) => setFormData({ ...formData, isLimitedDrop: e.target.checked })}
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
    </div>
  );
}
