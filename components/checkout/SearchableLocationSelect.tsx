"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Check, Search, Loader2 } from "lucide-react";

export interface LocationOption {
  id: string;
  name: string;
  meta?: string;
}

interface SearchableLocationSelectProps {
  id: string;
  label: string;
  placeholder: string;
  options: LocationOption[];
  value: string;
  onChange: (opt: LocationOption | null) => void;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  emptyText?: string;
  theme?: "dark" | "light";
}

export function SearchableLocationSelect({
  id,
  label,
  placeholder,
  options,
  value,
  onChange,
  disabled = false,
  loading = false,
  required = false,
  emptyText = "No matching locations found",
  theme = "dark",
}: SearchableLocationSelectProps) {
  const isLight = theme === "light";
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedOption = useMemo(
    () =>
      options.find(
        (o) =>
          o.id === value ||
          o.name.toLowerCase() === String(value || "").trim().toLowerCase()
      ) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options.slice(0, 120);
    return options
      .filter((o) => o.name.toLowerCase().includes(q))
      .slice(0, 120);
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
  }, [open]);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label
        htmlFor={id}
        className={
          isLight
            ? "block text-xs font-medium text-neutral-600"
            : "block text-xs font-bold uppercase tracking-wider text-neutral-300"
        }
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-required={required ? "true" : undefined}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`w-full min-h-[42px] border px-3 py-2 text-sm text-left flex items-center justify-between gap-2 transition-colors focus:outline-none ${
          isLight
            ? `bg-white rounded-md ${open ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-300 hover:border-neutral-400"}`
            : `bg-[#141414] rounded-sm ${open ? "border-amber-400" : "border-[#2a2a2a] hover:border-[#3c3c3c]"}`
        } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <span
          className={
            selectedOption || value
              ? isLight
                ? "text-neutral-900 truncate"
                : "text-white truncate"
              : isLight
                ? "text-neutral-400 truncate"
                : "text-neutral-500 truncate"
          }
        >
          {selectedOption?.name || (value ? value : placeholder)}
        </span>
        {loading ? (
          <Loader2
            className={`w-4 h-4 animate-spin shrink-0 ${isLight ? "text-neutral-700" : "text-amber-400"}`}
          />
        ) : (
          <ChevronDown
            className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute left-0 right-0 top-full mt-1 z-40 border shadow-2xl overflow-hidden ${
            isLight
              ? "bg-white border-neutral-300 rounded-md"
              : "bg-[#121212] border-[#333] rounded-sm"
          }`}
        >
          <div
            className={`p-2 border-b flex items-center gap-2 ${
              isLight ? "border-neutral-200 bg-neutral-50" : "border-[#242424] bg-[#0D0D0D]"
            }`}
          >
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setOpen(false);
                } else if (e.key === "Enter" && filtered.length > 0) {
                  e.preventDefault();
                  onChange(filtered[0]);
                  setOpen(false);
                }
              }}
              placeholder={`Search ${label.replace("*", "").trim().toLowerCase()}...`}
              className={`w-full bg-transparent text-xs focus:outline-none ${
                isLight ? "text-neutral-900 placeholder-neutral-400" : "text-white placeholder-neutral-500"
              }`}
            />
          </div>

          <div
            className={`max-h-56 overflow-y-auto divide-y ${
              isLight ? "divide-neutral-100" : "divide-[#1d1d1d]"
            }`}
          >
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-xs text-neutral-500 text-center">
                {loading ? "Loading..." : emptyText}
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = selectedOption?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                      isLight
                        ? isSelected
                          ? "bg-amber-50 text-neutral-900 font-semibold"
                          : "text-neutral-800 hover:bg-neutral-100"
                        : isSelected
                          ? "bg-amber-400/15 text-[#FBBF24] font-semibold"
                          : "text-neutral-200 hover:bg-[#1C1C1C]"
                    }`}
                  >
                    <span className="truncate">
                      {opt.name}
                      {opt.meta ? (
                        <span className="ml-2 text-[10px] font-mono text-neutral-500">
                          {opt.meta}
                        </span>
                      ) : null}
                    </span>
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isLight ? "text-amber-600" : "text-[#FBBF24]"
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
