"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Power,
  X,
} from "lucide-react";
import {
  AdminPageHeader,
  AdminCard,
  AdminButton,
  AdminBadge,
  AdminField,
  adminInputClass,
  adminSelectClass,
  adminTextareaClass,
  adminThClass,
  adminTdClass,
} from "@/components/admin/AdminUI";

type TabType = "states" | "districts" | "cities" | "pincodes";

interface StateDropdownItem {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
}

interface DistrictDropdownItem {
  id: string;
  name: string;
  stateId: string;
  isActive: boolean;
}

export default function AdminShippingPage() {
  const [tab, setTab] = useState<TabType>("states");
  const [search, setSearch] = useState("");
  const [filterStateId, setFilterStateId] = useState("");
  const [filterDistrictId, setFilterDistrictId] = useState("");
  const [page, setPage] = useState(1);

  const [defaults, setDefaults] = useState({
    defaultShippingCharge: 200,
    defaultFreeShippingMinOrder: "1",
    defaultServiceable: true,
  });
  const [savingDefaults, setSavingDefaults] = useState(false);

  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statesDropdown, setStatesDropdown] = useState<StateDropdownItem[]>([]);
  const [districtsDropdown, setDistrictsDropdown] = useState<DistrictDropdownItem[]>([]);

  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Right-side "Add a shipping rule" form (matches Shipping screenshot)
  const [ruleForm, setRuleForm] = useState({
    stateId: "",
    districtId: "",
    pincode: "",
    shippingCharge: "",
    freeShippingMinOrder: "",
    serviceable: "true" as "true" | "false" | "inherit",
  });
  const [ruleDistricts, setRuleDistricts] = useState<DistrictDropdownItem[]>([]);
  const [savingRule, setSavingRule] = useState(false);

  // Edit Modal
  const [editingRow, setEditingRow] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    isActive: true,
    serviceable: "inherit" as "inherit" | "true" | "false",
    shippingCharge: "",
    freeShippingMinOrder: "",
  });

  // CSV Modal
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    "type,state,district,pincode,isActive,serviceable,shippingCharge,freeShippingMinOrder\nstate,Tamil Nadu,,,true,true,60,\npincode,Tamil Nadu,Chennai,600001,true,true,40,"
  );
  const [csvReport, setCsvReport] = useState<{
    appliedCount: number;
    validRows: number;
    totalRows: number;
    dryRun: boolean;
    errors: Array<{ row: number; message: string; raw: string }>;
  } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({
        tab,
        page: String(page),
        limit: "25",
      });
      if (search.trim()) sp.set("search", search.trim());
      if (filterStateId) sp.set("stateId", filterStateId);
      if (filterDistrictId) sp.set("districtId", filterDistrictId);

      const res = await fetch(`/api/admin/shipping?${sp.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setRows(data.rows || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setStatesDropdown(data.statesDropdown || []);
        setDistrictsDropdown(data.districtsDropdown || []);
        if (data.defaults) {
          setDefaults({
            defaultShippingCharge: Number(data.defaults.defaultShippingCharge ?? 200),
            defaultFreeShippingMinOrder:
              data.defaults.defaultFreeShippingMinOrder === null ||
              data.defaults.defaultFreeShippingMinOrder === undefined
                ? ""
                : String(data.defaults.defaultFreeShippingMinOrder),
            defaultServiceable: Boolean(data.defaults.defaultServiceable),
          });
        }
      }
    } catch {
      setBanner({ type: "error", text: "Failed to load shipping rules." });
    } finally {
      setLoading(false);
    }
  }, [tab, page, search, filterStateId, filterDistrictId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!ruleForm.stateId) {
      setRuleDistricts([]);
      return;
    }
    fetch(`/api/locations/districts?stateId=${encodeURIComponent(ruleForm.stateId)}`)
      .then((r) => r.json())
      .then((d) => setRuleDistricts(Array.isArray(d.districts) ? d.districts : []))
      .catch(() => setRuleDistricts([]));
  }, [ruleForm.stateId]);

  const handleSaveDefaults = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDefaults(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/shipping", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({
          defaultShippingCharge: Number(defaults.defaultShippingCharge),
          defaultFreeShippingMinOrder:
            defaults.defaultFreeShippingMinOrder.trim() === ""
              ? null
              : Number(defaults.defaultFreeShippingMinOrder),
          defaultServiceable: defaults.defaultServiceable,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({ type: "success", text: "Default shipping charge saved." });
      } else {
        setBanner({ type: "error", text: data.message || "Could not save defaults." });
      }
    } finally {
      setSavingDefaults(false);
    }
  };

  const handleSaveQuickRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setSavingRule(true);
    try {
      const serviceable =
        ruleForm.serviceable === "inherit" ? null : ruleForm.serviceable === "true";
      const shippingCharge =
        ruleForm.shippingCharge.trim() === "" ? null : Number(ruleForm.shippingCharge);
      const freeShippingMinOrder =
        ruleForm.freeShippingMinOrder.trim() === ""
          ? null
          : Number(ruleForm.freeShippingMinOrder);

      let res: Response;
      if (ruleForm.pincode.trim()) {
        res = await fetch("/api/admin/shipping/locations", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-district19-client": "web" },
          body: JSON.stringify({
            type: "pincode",
            code: ruleForm.pincode.trim(),
            stateId: ruleForm.stateId,
            districtId: ruleForm.districtId || ruleDistricts[0]?.id || "",
            isActive: true,
            serviceable,
            shippingCharge,
            freeShippingMinOrder,
          }),
        });
      } else if (ruleForm.districtId) {
        res = await fetch("/api/admin/shipping/locations", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-district19-client": "web" },
          body: JSON.stringify({
            type: "district",
            id: ruleForm.districtId,
            serviceable,
            shippingCharge,
            freeShippingMinOrder,
          }),
        });
      } else if (ruleForm.stateId) {
        res = await fetch("/api/admin/shipping/locations", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-district19-client": "web" },
          body: JSON.stringify({
            type: "state",
            id: ruleForm.stateId,
            serviceable,
            shippingCharge,
            freeShippingMinOrder,
          }),
        });
      } else {
        setBanner({ type: "error", text: "Please select at least a State, District, or PIN code." });
        return;
      }

      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({ type: "success", text: "Shipping rule saved and cache refreshed." });
        setRuleForm({
          stateId: "",
          districtId: "",
          pincode: "",
          shippingCharge: "",
          freeShippingMinOrder: "",
          serviceable: "true",
        });
        void loadData();
      } else {
        setBanner({ type: "error", text: data.message || "Failed saving shipping rule." });
      }
    } finally {
      setSavingRule(false);
    }
  };

  const openEditModal = (row: any) => {
    setEditingRow(row);
    setEditForm({
      name: row.name || row.code || "",
      isActive: Boolean(row.isActive),
      serviceable:
        row.serviceable === null || row.serviceable === undefined
          ? "inherit"
          : row.serviceable
            ? "true"
            : "false",
      shippingCharge:
        row.shippingCharge === null || row.shippingCharge === undefined
          ? ""
          : String(row.shippingCharge),
      freeShippingMinOrder:
        row.freeShippingMinOrder === null || row.freeShippingMinOrder === undefined
          ? ""
          : String(row.freeShippingMinOrder),
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    const type =
      tab === "states"
        ? "state"
        : tab === "districts"
          ? "district"
          : tab === "cities"
            ? "city"
            : "pincode";

    const res = await fetch("/api/admin/shipping/locations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "web" },
      body: JSON.stringify({
        type,
        id: editingRow.id,
        ...(type !== "pincode" ? { name: editForm.name } : {}),
        isActive: editForm.isActive,
        ...(type !== "city"
          ? {
              serviceable:
                editForm.serviceable === "inherit"
                  ? null
                  : editForm.serviceable === "true",
              shippingCharge:
                editForm.shippingCharge.trim() === ""
                  ? null
                  : Number(editForm.shippingCharge),
              freeShippingMinOrder:
                editForm.freeShippingMinOrder.trim() === ""
                  ? null
                  : Number(editForm.freeShippingMinOrder),
            }
          : {}),
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setEditingRow(null);
      setBanner({ type: "success", text: "Shipping rule updated." });
      void loadData();
    } else {
      setBanner({ type: "error", text: data.message || "Update failed." });
    }
  };

  const handleToggleActive = async (row: any) => {
    const type =
      tab === "states"
        ? "state"
        : tab === "districts"
          ? "district"
          : tab === "cities"
            ? "city"
            : "pincode";
    const res = await fetch("/api/admin/shipping/locations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "x-district19-client": "web" },
      body: JSON.stringify({ type, id: row.id, isActive: !row.isActive }),
    });
    if (res.ok) void loadData();
  };

  const handleCsvSubmit = async (dryRun: boolean) => {
    setImportingCsv(true);
    setCsvReport(null);
    try {
      const res = await fetch("/api/admin/shipping/locations/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-district19-client": "web" },
        body: JSON.stringify({ csvText, dryRun }),
      });
      const data = await res.json();
      setCsvReport({
        appliedCount: data.appliedCount || 0,
        validRows: data.validRows || 0,
        totalRows: data.totalRows || 0,
        dryRun: Boolean(data.dryRun),
        errors: Array.isArray(data.errors) ? data.errors : [],
      });
      if (!dryRun && (data.appliedCount || 0) > 0) void loadData();
    } finally {
      setImportingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Shipping charges"
        actions={
          <AdminButton type="button" variant="primary" onClick={() => setShowCsvModal(true)}>
            <Upload className="w-4 h-4" />
            Import CSV
          </AdminButton>
        }
      />

      {banner && (
        <div
          className={`p-3.5 rounded-lg border text-sm flex items-center justify-between ${
            banner.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
              : "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-column Layout matching Screenshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rules & Explorer Card */}
        <AdminCard
          title="Rules (pincode beats district, then state, then default)"
          className="lg:col-span-8"
          noPadding
          actions={
            <div className="flex flex-wrap gap-1.5">
              {(["states", "districts", "cities", "pincodes"] as TabType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    tab === t
                      ? "bg-[var(--admin-accent-soft)] text-[var(--admin-accent-text)]"
                      : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-2)]"
                  }`}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          }
        >
          <div className="px-5 py-3 border-b border-[var(--admin-border)] flex flex-wrap items-center gap-2">
            {tab !== "states" && (
              <select
                value={filterStateId}
                onChange={(e) => {
                  setFilterStateId(e.target.value);
                  setFilterDistrictId("");
                  setPage(1);
                }}
                className="h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
              >
                <option value="">All states</option>
                {statesDropdown.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            {(tab === "cities" || tab === "pincodes") && filterStateId && (
              <select
                value={filterDistrictId}
                onChange={(e) => {
                  setFilterDistrictId(e.target.value);
                  setPage(1);
                }}
                className="h-9 px-2.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
              >
                <option value="">All districts</option>
                {districtsDropdown.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[var(--admin-text-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${tab}...`}
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-2)] text-xs text-[var(--admin-text)]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={adminThClass}>Location</th>
                  <th className={adminThClass}>Level</th>
                  <th className={adminThClass}>Charge</th>
                  <th className={adminThClass}>Status</th>
                  <th className={`${adminThClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--admin-text-muted)]">
                      Loading {tab}...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-[var(--admin-text-muted)]">
                      No matching {tab} found.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--admin-surface-2)] transition-colors">
                      <td className={adminTdClass}>
                        <div className="font-medium text-[var(--admin-text)]">
                          {tab === "pincodes" ? r.code : r.name}
                        </div>
                        {tab !== "states" && (
                          <div className="text-xs text-[var(--admin-text-subtle)]">
                            {tab === "districts"
                              ? r.state?.name
                              : tab === "cities"
                                ? `${r.district?.name}, ${r.state?.name}`
                                : `${r.primaryCity?.name || "—"}, ${r.primaryDistrict?.name}, ${r.primaryState?.name}`}
                          </div>
                        )}
                      </td>
                      <td className={`${adminTdClass} text-[var(--admin-text-muted)] capitalize`}>
                        {tab.slice(0, -1)}
                      </td>
                      <td className={`${adminTdClass} tabular-nums`}>
                        {r.shippingCharge !== null && r.shippingCharge !== undefined
                          ? `₹${r.shippingCharge}`
                          : `Default (₹${defaults.defaultShippingCharge})`}
                      </td>
                      <td className={adminTdClass}>
                        {!r.isActive ? (
                          <AdminBadge tone="danger">Disabled</AdminBadge>
                        ) : r.serviceable === false ? (
                          <AdminBadge tone="danger">Not serviceable</AdminBadge>
                        ) : (
                          <AdminBadge tone="success">Active</AdminBadge>
                        )}
                      </td>
                      <td className={`${adminTdClass} text-right space-x-1.5 whitespace-nowrap`}>
                        <AdminButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditModal(r)}
                        >
                          Edit
                        </AdminButton>
                        <AdminButton
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleToggleActive(r)}
                          title={r.isActive ? "Disable" : "Enable"}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </AdminButton>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 flex items-center justify-between text-xs text-[var(--admin-text-muted)]">
            <span>
              Page {page} of {totalPages} ({total.toLocaleString()} records)
            </span>
            <div className="flex gap-2">
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </AdminButton>
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </AdminButton>
            </div>
          </div>
        </AdminCard>

        {/* Right Side: Add a Shipping Rule + Default Rule */}
        <div className="lg:col-span-4 space-y-5">
          <AdminCard title="Add a shipping rule">
            <form onSubmit={handleSaveQuickRule} className="space-y-3.5">
              <AdminField label="State">
                <select
                  value={ruleForm.stateId}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, stateId: e.target.value, districtId: "" }))
                  }
                  className={adminSelectClass}
                >
                  <option value="">Select state</option>
                  {statesDropdown.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </AdminField>

              <AdminField label="District">
                <select
                  value={ruleForm.districtId}
                  disabled={!ruleForm.stateId}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, districtId: e.target.value }))
                  }
                  className={adminSelectClass}
                >
                  <option value="">All districts</option>
                  {ruleDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </AdminField>

              <AdminField label="Pincode (optional)">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. 600001"
                  value={ruleForm.pincode}
                  onChange={(e) =>
                    setRuleForm((p) => ({
                      ...p,
                      pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                    }))
                  }
                  className={adminInputClass}
                />
              </AdminField>

              <div className="grid grid-cols-2 gap-3">
                <AdminField label="Charge (₹)">
                  <input
                    type="number"
                    min={0}
                    placeholder="Inherit"
                    value={ruleForm.shippingCharge}
                    onChange={(e) =>
                      setRuleForm((p) => ({ ...p, shippingCharge: e.target.value }))
                    }
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Free min (₹)">
                  <input
                    type="number"
                    min={0}
                    placeholder="Optional"
                    value={ruleForm.freeShippingMinOrder}
                    onChange={(e) =>
                      setRuleForm((p) => ({ ...p, freeShippingMinOrder: e.target.value }))
                    }
                    className={adminInputClass}
                  />
                </AdminField>
              </div>

              <AdminField label="Delivery">
                <select
                  value={ruleForm.serviceable}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, serviceable: e.target.value as any }))
                  }
                  className={adminSelectClass}
                >
                  <option value="true">Serviceable</option>
                  <option value="false">Not serviceable</option>
                  <option value="inherit">Inherit parent</option>
                </select>
              </AdminField>

              <AdminButton type="submit" variant="primary" isLoading={savingRule}>
                Save rule
              </AdminButton>
            </form>
          </AdminCard>

          <AdminCard title="Default rule (Rest of India)">
            <form onSubmit={handleSaveDefaults} className="space-y-3.5">
              <AdminField label="Default charge (₹)">
                <input
                  type="number"
                  min={0}
                  value={defaults.defaultShippingCharge}
                  onChange={(e) =>
                    setDefaults((p) => ({
                      ...p,
                      defaultShippingCharge: Number(e.target.value),
                    }))
                  }
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label="Free-shipping minimum (₹, optional)">
                <input
                  type="number"
                  min={0}
                  placeholder="Blank = none"
                  value={defaults.defaultFreeShippingMinOrder}
                  onChange={(e) =>
                    setDefaults((p) => ({
                      ...p,
                      defaultFreeShippingMinOrder: e.target.value,
                    }))
                  }
                  className={adminInputClass}
                />
              </AdminField>
              <AdminField label="Default serviceability">
                <select
                  value={defaults.defaultServiceable ? "true" : "false"}
                  onChange={(e) =>
                    setDefaults((p) => ({
                      ...p,
                      defaultServiceable: e.target.value === "true",
                    }))
                  }
                  className={adminSelectClass}
                >
                  <option value="true">Serviceable</option>
                  <option value="false">Not serviceable</option>
                </select>
              </AdminField>
              <AdminButton type="submit" variant="secondary" isLoading={savingDefaults}>
                Update default rule
              </AdminButton>
            </form>
          </AdminCard>
        </div>
      </div>

      {/* Edit Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-[var(--admin-surface)] border border-[var(--admin-border)] rounded-xl max-w-md w-full p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <h3 className="text-base font-semibold text-[var(--admin-text)]">
                Edit {editingRow.code || editingRow.name}
              </h3>
              <button type="button" onClick={() => setEditingRow(null)}>
                <X className="w-4 h-4 text-[var(--admin-text-muted)]" />
              </button>
            </div>

            {tab !== "pincodes" && (
              <AdminField label="Name">
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  className={adminInputClass}
                />
              </AdminField>
            )}

            <label className="flex items-center gap-2 text-sm text-[var(--admin-text)]">
              <input
                type="checkbox"
                checked={editForm.isActive}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, isActive: e.target.checked }))
                }
              />
              Active / Enabled
            </label>

            {tab !== "cities" && (
              <div className="grid grid-cols-3 gap-2.5">
                <AdminField label="Serviceable">
                  <select
                    value={editForm.serviceable}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, serviceable: e.target.value as any }))
                    }
                    className={adminSelectClass}
                  >
                    <option value="inherit">Inherit</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </AdminField>
                <AdminField label="Charge (₹)">
                  <input
                    type="number"
                    min={0}
                    placeholder="Inherit"
                    value={editForm.shippingCharge}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, shippingCharge: e.target.value }))
                    }
                    className={adminInputClass}
                  />
                </AdminField>
                <AdminField label="Free min (₹)">
                  <input
                    type="number"
                    min={0}
                    placeholder="Inherit"
                    value={editForm.freeShippingMinOrder}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        freeShippingMinOrder: e.target.value,
                      }))
                    }
                    className={adminInputClass}
                  />
                </AdminField>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <AdminButton type="button" variant="secondary" onClick={() => setEditingRow(null)}>
                Cancel
              </AdminButton>
              <AdminButton type="submit" variant="primary">
                Save changes
              </AdminButton>
            </div>
          </form>
        </div>
      )}

      {/* CSV Import / Export Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--admin-surface)] border border-[var(--admin-border)] rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--admin-border)] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--admin-text)]">
                  Bulk CSV import & export
                </h3>
                <p className="text-xs text-[var(--admin-text-muted)]">
                  Columns: type,state,district,pincode,isActive,serviceable,shippingCharge,freeShippingMinOrder
                </p>
              </div>
              <button type="button" onClick={() => setShowCsvModal(false)}>
                <X className="w-4 h-4 text-[var(--admin-text-muted)]" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <a href="/api/admin/shipping/locations/csv?scope=rates">
                <AdminButton type="button" variant="secondary" size="sm">
                  <Download className="w-3.5 h-3.5" /> Export custom rules CSV
                </AdminButton>
              </a>
              <a href="/api/admin/shipping/locations/csv?scope=states">
                <AdminButton type="button" variant="secondary" size="sm">
                  <Download className="w-3.5 h-3.5" /> Export all states CSV
                </AdminButton>
              </a>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setCsvText(await file.text());
              }}
              className="text-xs text-[var(--admin-text-muted)]"
            />

            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className={`${adminTextareaClass} font-mono text-xs`}
            />

            <div className="flex justify-end gap-2">
              <AdminButton
                type="button"
                variant="secondary"
                isLoading={importingCsv}
                onClick={() => void handleCsvSubmit(true)}
              >
                Validate (dry run)
              </AdminButton>
              <AdminButton
                type="button"
                variant="primary"
                isLoading={importingCsv}
                onClick={() => void handleCsvSubmit(false)}
              >
                Import CSV
              </AdminButton>
            </div>

            {csvReport && (
              <div className="p-3.5 rounded-lg bg-[var(--admin-surface-2)] border border-[var(--admin-border)] text-xs space-y-1.5">
                <div className="font-medium text-[var(--admin-text)]">
                  {csvReport.dryRun ? "Dry-run report:" : "Import complete:"}{" "}
                  {csvReport.validRows}/{csvReport.totalRows} valid rows, {csvReport.appliedCount}{" "}
                  applied, {csvReport.errors.length} error(s).
                </div>
                {csvReport.errors.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1 text-red-500">
                    {csvReport.errors.map((err, idx) => (
                      <div key={idx}>
                        Row {err.row}: {err.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
