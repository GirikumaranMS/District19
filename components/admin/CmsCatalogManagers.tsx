"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Check, Eye, EyeOff, Megaphone, HelpCircle, Images } from "lucide-react";
import {
  AdminBadge,
  AdminButton,
  AdminCard,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
} from "@/components/admin/AdminUI";

interface AnnouncementRow {
  id: string;
  text: string;
  link: string | null;
  isActive: boolean;
  priority: number;
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  showOnHome: boolean;
  isActive: boolean;
}

interface LookbookRow {
  id: string;
  slug: string;
  title: string;
  caption: string;
  imageUrl: string;
  href: string;
  layout: "hero" | "square" | "wide";
  sortOrder: number;
  isActive: boolean;
}

const ADMIN_HEADERS = {
  "Content-Type": "application/json",
  "x-district19-client": "admin",
};

export function AdminAnnouncementsManager() {
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [text, setText] = useState("");
  const [link, setLink] = useState("/shop");
  const [priority, setPriority] = useState("10");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/cms/announcements?all=1", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.announcements || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/cms/announcements", {
        method: "POST",
        headers: ADMIN_HEADERS,
        body: JSON.stringify({ text: text.trim(), link: link.trim() || "/shop", priority: Number(priority) || 0, isActive: true }),
      });
      if (res.ok) {
        setText("");
        setNotice("Announcement added.");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (row: AnnouncementRow) => {
    const res = await fetch(`/api/cms/announcements/${row.id}`, {
      method: "PATCH",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({
        text: row.text,
        link: row.link || "/shop",
        priority: row.priority,
        isActive: row.isActive,
      }),
    });
    if (res.ok) {
      setNotice("Announcement updated.");
      await load();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/cms/announcements/${id}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("Announcement deleted.");
      await load();
    }
  };

  return (
    <AdminCard
      title={`Topbar offer ticker (${items.length})`}
      subtitle="Offers appear one at a time in the rotating storefront topbar above the header."
      actions={<Megaphone className="w-4 h-4 text-amber-400" />}
    >
      <div className="space-y-5">
        {notice && <p className="text-xs text-emerald-400">{notice}</p>}

        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-6">
            <AdminField label="New offer text">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="e.g. FREE SHIPPING ON ORDERS STARTING AT ₹1"
                className={adminInputClass}
                required
              />
            </AdminField>
          </div>
          <div className="sm:col-span-3">
            <AdminField label="Target link">
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="/shop"
                className={adminInputClass}
              />
            </AdminField>
          </div>
          <div className="sm:col-span-1">
            <AdminField label="Order">
              <input
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={adminInputClass}
              />
            </AdminField>
          </div>
          <div className="sm:col-span-2">
            <AdminButton type="submit" isLoading={saving} className="w-full">
              <Plus className="w-4 h-4" /> Add offer
            </AdminButton>
          </div>
        </form>

        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
            >
              <div className="lg:col-span-5">
                <input
                  value={item.text}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, text: e.target.value } : r)))
                  }
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-3">
                <input
                  value={item.link || ""}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, link: e.target.value } : r)))
                  }
                  placeholder="/shop"
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-1">
                <input
                  type="number"
                  value={item.priority}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((r) => (r.id === item.id ? { ...r, priority: Number(e.target.value) || 0 } : r))
                    )
                  }
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-3 flex items-center justify-end gap-2">
                <AdminButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleUpdate({ ...item, isActive: !item.isActive })}
                >
                  {item.isActive ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {item.isActive ? "Live" : "Hidden"}
                </AdminButton>
                <AdminButton type="button" size="sm" variant="primary" onClick={() => void handleUpdate(item)}>
                  <Check className="w-3.5 h-3.5" /> Save
                </AdminButton>
                <AdminButton type="button" size="sm" variant="danger" onClick={() => void handleDelete(item.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminCard>
  );
}

export function AdminFaqManager() {
  const [faqs, setFaqs] = useState<FaqRow[]>([]);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [showOnHome, setShowOnHome] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/faqs", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setFaqs(data.faqs || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/faqs", {
        method: "POST",
        headers: ADMIN_HEADERS,
        body: JSON.stringify({
          question: question.trim(),
          answer: answer.trim(),
          category,
          sortOrder: faqs.length + 1,
          showOnHome,
          isActive: true,
        }),
      });
      if (res.ok) {
        setQuestion("");
        setAnswer("");
        setNotice("FAQ added.");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (row: FaqRow) => {
    const res = await fetch("/api/admin/faqs", {
      method: "PATCH",
      headers: ADMIN_HEADERS,
      body: JSON.stringify(row),
    });
    if (res.ok) {
      setNotice("FAQ updated.");
      await load();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/faqs?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("FAQ deleted.");
      await load();
    }
  };

  return (
    <AdminCard
      title={`Knowledge base & FAQs (${faqs.length})`}
      subtitle="Synced live to the homepage FAQ block and /faq page."
      actions={<HelpCircle className="w-4 h-4 text-amber-400" />}
    >
      <div className="space-y-5">
        {notice && <p className="text-xs text-emerald-400">{notice}</p>}

        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-[var(--admin-surface-2)] border border-[var(--admin-border)] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <AdminField label="New question">
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Question shown to customers..."
                  className={adminInputClass}
                  required
                />
              </AdminField>
            </div>
            <AdminField label="Category">
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={adminSelectClass}>
                <option value="GENERAL">General</option>
                <option value="GARMENTS">Garments</option>
                <option value="CUSTOM_STUDIO">Custom Studio</option>
                <option value="SHIPPING">Shipping</option>
                <option value="PAYMENTS">Payments</option>
                <option value="RETURNS">Returns</option>
              </select>
            </AdminField>
          </div>
          <AdminField label="Answer">
            <textarea
              rows={2}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Clear customer answer..."
              className={adminTextareaClass}
              required
            />
          </AdminField>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--admin-text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={showOnHome}
                onChange={(e) => setShowOnHome(e.target.checked)}
                className="accent-amber-400"
              />
              Show in Homepage FAQ block
            </label>
            <AdminButton type="submit" isLoading={saving} size="sm">
              <Plus className="w-3.5 h-3.5" /> Add FAQ
            </AdminButton>
          </div>
        </form>

        <div className="space-y-3">
          {faqs.map((faq) => (
            <div
              key={faq.id}
              className="p-4 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7">
                  <input
                    value={faq.question}
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((r) => (r.id === faq.id ? { ...r, question: e.target.value } : r)))
                    }
                    className={adminInputClass}
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={faq.category}
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((r) => (r.id === faq.id ? { ...r, category: e.target.value } : r)))
                    }
                    className={adminSelectClass}
                  >
                    <option value="GENERAL">General</option>
                    <option value="GARMENTS">Garments</option>
                    <option value="CUSTOM_STUDIO">Custom Studio</option>
                    <option value="SHIPPING">Shipping</option>
                    <option value="PAYMENTS">Payments</option>
                    <option value="RETURNS">Returns</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <input
                    type="number"
                    value={faq.sortOrder}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((r) => (r.id === faq.id ? { ...r, sortOrder: Number(e.target.value) || 0 } : r))
                      )
                    }
                    className={adminInputClass}
                    title="Sort order"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) =>
                  setFaqs((prev) => prev.map((r) => (r.id === faq.id ? { ...r, answer: e.target.value } : r)))
                }
                className={adminTextareaClass}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-4 text-xs text-[var(--admin-text-muted)]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={faq.showOnHome}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((r) => (r.id === faq.id ? { ...r, showOnHome: e.target.checked } : r))
                        )
                      }
                      className="accent-amber-400"
                    />
                    Homepage
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={faq.isActive}
                      onChange={(e) =>
                        setFaqs((prev) =>
                          prev.map((r) => (r.id === faq.id ? { ...r, isActive: e.target.checked } : r))
                        )
                      }
                      className="accent-amber-400"
                    />
                    Active
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <AdminButton type="button" size="sm" onClick={() => void handleSave(faq)}>
                    <Check className="w-3.5 h-3.5" /> Save
                  </AdminButton>
                  <AdminButton type="button" size="sm" variant="danger" onClick={() => void handleDelete(faq.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </AdminButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminCard>
  );
}

export function AdminLookbookManager() {
  const [items, setItems] = useState<LookbookRow[]>([]);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("/images/lookbook/back-crest.webp");
  const [href, setHref] = useState("/customize");
  const [layout, setLayout] = useState<"hero" | "square" | "wide">("square");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/lookbook", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !caption.trim() || !imageUrl.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/lookbook", {
        method: "POST",
        headers: ADMIN_HEADERS,
        body: JSON.stringify({
          title: title.trim(),
          caption: caption.trim(),
          imageUrl: imageUrl.trim(),
          href: href.trim() || "/customize",
          layout,
          sortOrder: items.length + 1,
          isActive: true,
        }),
      });
      if (res.ok) {
        setTitle("");
        setCaption("");
        setNotice("Lookbook tile added.");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (row: LookbookRow) => {
    const res = await fetch("/api/admin/lookbook", {
      method: "PATCH",
      headers: ADMIN_HEADERS,
      body: JSON.stringify(row),
    });
    if (res.ok) {
      setNotice("Lookbook tile updated.");
      await load();
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/admin/lookbook?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-district19-client": "admin" },
    });
    if (res.ok) {
      setNotice("Lookbook tile deleted.");
      await load();
    }
  };

  return (
    <AdminCard
      title={`Lookbook studio tiles (${items.length})`}
      subtitle="Manage the Made in the District lookbook grid on the homepage."
      actions={<Images className="w-4 h-4 text-amber-400" />}
    >
      <div className="space-y-5">
        {notice && <p className="text-xs text-emerald-400">{notice}</p>}

        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-[var(--admin-surface-2)] border border-[var(--admin-border)] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <AdminField label="Title">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Back Crest" className={adminInputClass} required />
            </AdminField>
          </div>
          <div className="sm:col-span-3">
            <AdminField label="Caption">
              <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Black boxy tee" className={adminInputClass} required />
            </AdminField>
          </div>
          <div className="sm:col-span-3">
            <AdminField label="Image URL">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={adminInputClass} required />
            </AdminField>
          </div>
          <div className="sm:col-span-1">
            <AdminField label="Layout">
              <select value={layout} onChange={(e) => setLayout(e.target.value as any)} className={adminSelectClass}>
                <option value="hero">Hero</option>
                <option value="square">Square</option>
                <option value="wide">Wide</option>
              </select>
            </AdminField>
          </div>
          <div className="sm:col-span-2">
            <AdminButton type="submit" isLoading={saving} className="w-full">
              <Plus className="w-4 h-4" /> Add tile
            </AdminButton>
          </div>
        </form>

        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
            >
              <div className="lg:col-span-2">
                <input
                  value={item.title}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, title: e.target.value } : r)))
                  }
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-3">
                <input
                  value={item.caption}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, caption: e.target.value } : r)))
                  }
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-3">
                <input
                  value={item.imageUrl}
                  onChange={(e) =>
                    setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, imageUrl: e.target.value } : r)))
                  }
                  className={adminInputClass}
                />
              </div>
              <div className="lg:col-span-1">
                <select
                  value={item.layout}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((r) => (r.id === item.id ? { ...r, layout: e.target.value as any } : r))
                    )
                  }
                  className={adminSelectClass}
                >
                  <option value="hero">Hero</option>
                  <option value="square">Square</option>
                  <option value="wide">Wide</option>
                </select>
              </div>
              <div className="lg:col-span-3 flex items-center justify-end gap-2">
                <AdminBadge tone={item.isActive ? "success" : "neutral"}>
                  {item.isActive ? "Active" : "Hidden"}
                </AdminBadge>
                <AdminButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void handleSave({ ...item, isActive: !item.isActive })}
                >
                  {item.isActive ? "Hide" : "Show"}
                </AdminButton>
                <AdminButton type="button" size="sm" onClick={() => void handleSave(item)}>
                  <Check className="w-3.5 h-3.5" /> Save
                </AdminButton>
                <AdminButton type="button" size="sm" variant="danger" onClick={() => void handleDelete(item.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </AdminButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminCard>
  );
}
