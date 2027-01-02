"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Check, Layers, Tag } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { AdminButton, AdminField, adminInputClass } from "@/components/admin/AdminUI";

interface TaxonomyRow {
  id: string;
  name: string;
  slug: string;
  tagline?: string | null;
  _count?: { products: number };
}

export function CatalogTaxonomyModal({
  isOpen,
  onClose,
  onChanged,
}: {
  isOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<"categories" | "collections">("categories");
  const [categories, setCategories] = useState<TaxonomyRow[]>([]);
  const [collections, setCollections] = useState<TaxonomyRow[]>([]);
  const [newName, setNewName] = useState("");
  const [newTagline, setNewTagline] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [catRes, colRes] = await Promise.all([
      fetch("/api/admin/categories", { cache: "no-store" }),
      fetch("/api/admin/collections", { cache: "no-store" }),
    ]);
    if (catRes.ok) {
      const d = await catRes.json();
      setCategories(d.categories || []);
    }
    if (colRes.ok) {
      const d = await colRes.json();
      setCollections(d.collections || []);
    }
  }, []);

  useEffect(() => {
    if (isOpen) void loadAll();
  }, [isOpen, loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    setNotice(null);
    const endpoint = tab === "categories" ? "/api/admin/categories" : "/api/admin/collections";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({
        name: newName.trim(),
        ...(tab === "collections" && newTagline.trim() ? { tagline: newTagline.trim() } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || "Failed to create item");
      return;
    }
    setNewName("");
    setNewTagline("");
    setNotice(tab === "categories" ? "Category created." : "Collection created.");
    await loadAll();
    onChanged();
  };

  const handleSave = async (row: TaxonomyRow) => {
    setError(null);
    const endpoint = tab === "categories" ? "/api/admin/categories" : "/api/admin/collections";
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "admin" },
      body: JSON.stringify({ id: row.id, name: row.name, tagline: row.tagline }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || "Update failed");
      return;
    }
    setNotice("Updated cleanly.");
    await loadAll();
    onChanged();
  };

  const handleDelete = async (id: string) => {
    setError(null);
    const endpoint = tab === "categories" ? `/api/admin/categories?id=${id}` : `/api/admin/collections?id=${id}`;
    const res = await fetch(endpoint, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || "Delete failed");
      return;
    }
    setNotice("Deleted.");
    await loadAll();
    onChanged();
  };

  const rows = tab === "categories" ? categories : collections;
  const setRows = tab === "categories" ? setCategories : setCollections;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="CATEGORIES & COLLECTIONS">
      <div className="space-y-4">
        <div className="flex gap-2">
          <AdminButton
            type="button"
            size="sm"
            variant={tab === "categories" ? "primary" : "secondary"}
            onClick={() => setTab("categories")}
          >
            <Tag className="w-3.5 h-3.5" /> Categories ({categories.length})
          </AdminButton>
          <AdminButton
            type="button"
            size="sm"
            variant={tab === "collections" ? "primary" : "secondary"}
            onClick={() => setTab("collections")}
          >
            <Layers className="w-3.5 h-3.5" /> Collections ({collections.length})
          </AdminButton>
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}
        {notice && <p className="text-xs text-emerald-400">{notice}</p>}

        <form onSubmit={handleCreate} className="space-y-2.5 p-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)]">
          <AdminField label={tab === "categories" ? "New category name" : "New collection name"}>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={tab === "categories" ? "e.g. Heavyweight Hoodies" : "e.g. Neon Drop 02"}
              className={adminInputClass}
              required
            />
          </AdminField>
          {tab === "collections" && (
            <AdminField label="Collection tagline (optional)">
              <input
                value={newTagline}
                onChange={(e) => setNewTagline(e.target.value)}
                placeholder="Limited small-batch pieces"
                className={adminInputClass}
              />
            </AdminField>
          )}
          <AdminButton type="submit" size="sm">
            <Plus className="w-3.5 h-3.5" /> Add {tab === "categories" ? "category" : "collection"}
          </AdminButton>
        </form>

        <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
          {rows.map((row) => (
            <div
              key={row.id}
              className="p-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex-1 space-y-1">
                <input
                  value={row.name}
                  onChange={(e) =>
                    setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))
                  }
                  className={adminInputClass}
                />
                <span className="text-[11px] text-[var(--admin-text-muted)] block">
                  /{row.slug} · {row._count?.products ?? 0} products
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <AdminButton type="button" size="sm" onClick={() => void handleSave(row)}>
                  <Check className="w-3.5 h-3.5" />
                </AdminButton>
                <AdminButton type="button" size="sm" variant="danger" onClick={() => void handleDelete(row.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
