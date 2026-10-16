"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Upload,
  Type,
  Palette,
  RotateCw,
  Layers,
  Sparkles,
  Download,
  ShoppingBag,
  MessageCircle,
  Check,
  RefreshCcw,
  Sliders,
  Move,
  ZoomIn,
  ShieldCheck,
  ChevronRight,
  Info,
  Trash2,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/lib/store/cart-context";
import { Button } from "@/components/ui/Button";

// Garment Silhouettes (Men's 240-250 GSM French Terry)
const GARMENTS = [
  {
    id: "mens-oversized-240",
    name: "Men's Oversized French Terry Tee",
    weight: "240–250 GSM Luxury Heavyweight French Terry",
    fit: "Boxy Dropped-Shoulder Fit",
    basePrice: 999,
  },
  {
    id: "mens-boxy-250",
    name: "Men's Heavyweight Boxy Cut",
    weight: "250 GSM Dense Loopback French Terry",
    fit: "Ultra-Structured Streetwear Cut",
    basePrice: 1199,
  },
  {
    id: "mens-acid-wash-240",
    name: "Men's Acid-Washed French Terry",
    weight: "240 GSM Mineral Washed French Terry",
    fit: "Relaxed Vintage Silhouette",
    basePrice: 1299,
  },
  {
    id: "mens-blank-240",
    name: "Men's Essential Heavy Blank",
    weight: "240 GSM Combed Ring-Spun Cotton Terry",
    fit: "Standard Tailored Modern Drop Fit",
    basePrice: 899,
  },
];

// Colorways
const COLORS = [
  { name: "Obsidian Black", hex: "#111111", isDark: true },
  { name: "Washed Charcoal", hex: "#262626", isDark: true },
  { name: "Vintage Off-White", hex: "#F3EFE6", isDark: false },
  { name: "Military Olive", hex: "#3A3D2D", isDark: true },
  { name: "Desert Sand", hex: "#BAA78E", isDark: false },
  { name: "Deep Maroon", hex: "#48151E", isDark: true },
  { name: "Royal Cobalt", hex: "#1B2A59", isDark: true },
];

// Print Techniques
const TECHNIQUES = [
  {
    id: "dtf",
    name: "Direct-To-Film (DTF HD)",
    desc: "Vibrant high-definition multi-color transfer print with high stretch & zero cracking.",
    extraPrice: 0,
  },
  {
    id: "puff-3d",
    name: "3D HD Puff Print",
    desc: "Tactile raised streetwear ink texture that pops with dimension.",
    extraPrice: 250,
  },
  {
    id: "screenprint",
    name: "High-Density Screenprint",
    desc: "Durable opaque plastisol formulation with matte streetwear finish.",
    extraPrice: 150,
  },
  {
    id: "embroidery",
    name: "Premium Chest Embroidery",
    desc: "Precision high-stitch count thread embroidery for logos & corporate text.",
    extraPrice: 350,
  },
];

// Typography Fonts
const FONTS = [
  { name: "Gothic Blackletter", value: "font-serif tracking-tight font-black" },
  { name: "Brutalist Grotesk", value: "font-sans uppercase font-black tracking-widest" },
  { name: "Industrial Monospace", value: "font-mono uppercase font-bold tracking-wider" },
  { name: "Athletic Stencil", value: "font-sans uppercase font-extrabold tracking-tighter" },
  { name: "Modern Minimal", value: "font-sans font-light tracking-widest uppercase" },
];

// Preset Streetwear Graphics
const PRESET_GRAPHICS = [
  {
    id: "d19-crest",
    name: "District19 Cyber Crest",
    text: "DISTRICT 19\nVAULT EDITION\nLIMITED 01/50",
    style: "border border-white/80 p-3 text-[10px] font-mono tracking-widest text-center",
  },
  {
    id: "d19-barcode",
    name: "Industrial Barcode",
    text: "||| | |||| || ||| |||||\n#D19-STREETWEAR-CORE",
    style: "font-mono text-xs tracking-tighter text-center",
  },
  {
    id: "d19-gothic",
    name: "Gothic Cross & Arc",
    text: "† DISTRICT †\nHEAVYWEIGHT 240 GSM",
    style: "font-serif text-sm font-bold tracking-widest text-center",
  },
  {
    id: "d19-kanji",
    name: "Tokyo Cyber Tokyo",
    text: "第十九地区\nDISTRICT NINETEEN",
    style: "font-sans font-bold text-sm tracking-widest text-center",
  },
];

// Placement Presets
const PLACEMENTS = [
  { id: "chest-left", label: "Chest Pocket (Left)", top: 32, left: 60, scale: 0.45 },
  { id: "chest-center", label: "Center Chest", top: 35, left: 50, scale: 0.65 },
  { id: "front-large", label: "Full Front Statement", top: 48, left: 50, scale: 0.9 },
  { id: "back-large", label: "Full Back Big Print", top: 48, left: 50, scale: 0.95 },
  { id: "upper-neck", label: "Upper Neck / Collar", top: 20, left: 50, scale: 0.4 },
];

export default function CustomizeStudioPage() {
  const { addItem } = useCart();

  // Customizer State
  const [selectedGarment, setSelectedGarment] = useState(GARMENTS[0]);
  const [selectedColor, setSelectedColor] = useState(COLORS[0]);
  const [viewSide, setViewSide] = useState<"front" | "back">("front");
  const [activeTab, setActiveTab] = useState<"garment" | "upload" | "text" | "presets" | "technique">("upload");

  // Artwork layer state
  const [uploadedLogo, setUploadedLogo] = useState<string | null>(null);
  const [logoPlacement, setLogoPlacement] = useState(PLACEMENTS[1]); // center chest
  const [logoScale, setLogoScale] = useState(100); // 100%
  const [logoRotation, setLogoRotation] = useState(0); // degrees
  const [logoOffset, setLogoOffset] = useState({ x: 0, y: 0 });

  // Text layer state
  const [customText, setCustomText] = useState("");
  const [selectedFont, setSelectedFont] = useState(FONTS[1]);
  const [textColor, setTextColor] = useState("#FFFFFF");
  const [textSize, setTextSize] = useState(24);
  const [textPlacement, setTextPlacement] = useState<"above" | "below" | "chest">("below");

  // Preset graphic state
  const [selectedPreset, setSelectedPreset] = useState<any | null>(null);

  // Technique & Order Specs
  const [selectedTechnique, setSelectedTechnique] = useState(TECHNIQUES[0]);
  const [selectedSize, setSelectedSize] = useState("L");
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  // Mockup Canvas Ref for snapshot
  const mockupRef = useRef<HTMLDivElement>(null);

  // Artwork upload state
  const [isUploadingArtwork, setIsUploadingArtwork] = useState(false);
  const [uploadError, setUploadError] = useState("");

  // Handle Logo Upload with real storage API
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError("");
    setIsUploadingArtwork(true);

    // Immediate zero-lag preview
    const previewUrl = URL.createObjectURL(file);
    setUploadedLogo(previewUrl);
    setSelectedPreset(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "custom-artwork");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success && data.url) {
        setUploadedLogo(data.url);
      } else {
        setUploadError(data.message || "Failed to upload artwork file.");
      }
    } catch (err: any) {
      console.error("Artwork upload error:", err);
      setUploadError(err.message || "Network error while uploading artwork.");
    } finally {
      setIsUploadingArtwork(false);
    }
  };

  // Pricing calculation
  const unitPrice = selectedGarment.basePrice + selectedTechnique.extraPrice;
  const bulkDiscountPercent = quantity >= 20 ? 0.25 : quantity >= 5 ? 0.1 : 0;
  const subtotalBeforeDiscount = unitPrice * quantity;
  const finalTotal = Math.round(subtotalBeforeDiscount * (1 - bulkDiscountPercent));

  // Add to Cart Action
  const handleAddToCart = () => {
    setIsAdding(true);

    const customCartItem = {
      productId: `custom-${selectedGarment.id}`,
      name: `Custom ${selectedGarment.name} (${selectedTechnique.name})`,
      slug: "custom-tshirt-studio",
      price: Math.round(unitPrice * (1 - bulkDiscountPercent)),
      compareAtPrice: Math.round(unitPrice * 1.2),
      color: selectedColor.name,
      size: selectedSize,
      imageUrl: uploadedLogo || "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&q=80",
      quantity,
      isCustom: true,
      customDesign: {
        garmentName: selectedGarment.name,
        placement: logoPlacement.label,
        technique: selectedTechnique.name,
        customText: customText || undefined,
        fontFamily: selectedFont.name,
        textColor,
        logoUrl: uploadedLogo || undefined,
        side: viewSide,
      },
    };

    addItem(customCartItem);
    setIsAdding(false);
    setShowSuccessToast(true);
    setTimeout(() => setShowSuccessToast(false), 4000);
  };

  // WhatsApp Custom Order Inquiry
  const handleWhatsAppInquiry = () => {
    const phone = "919876543210";
    const text = encodeURIComponent(
      `Hi District19 Team!\n\nI want to place/inquire about a Custom T-Shirt Order (No MOQ):\n` +
      `• Garment: ${selectedGarment.name} (${selectedGarment.weight})\n` +
      `• Color: ${selectedColor.name}\n` +
      `• Print Technique: ${selectedTechnique.name}\n` +
      `• Placement: ${logoPlacement.label}\n` +
      `• Custom Text: ${customText || "None"}\n` +
      `• Size: ${selectedSize}\n` +
      `• Quantity: ${quantity} pcs\n` +
      `• Estimated Total: ₹${finalTotal}\n\n` +
      `Please confirm proof approval & dispatch timelines.`
    );
    window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${text}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pt-6 pb-20">
      {/* Studio Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8 border-b border-[#1E1E1E] pb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 bg-white text-black font-black">
                DISTRICT LAB
              </span>
              <span className="text-xs font-mono text-neutral-400">
                Custom Print & Brand Merchandise Studio
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              CUSTOM T-SHIRT STUDIO
            </h1>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-6 font-mono text-xs text-neutral-400">
            <div>
              <span className="text-white font-bold block">240+ GSM</span>
              <span className="text-[10px]">Heavyweight Cotton</span>
            </div>
            <div className="border-l border-[#222] pl-6">
              <span className="text-white font-bold block">No Minimum</span>
              <span className="text-[10px]">1 pc to 1000+ pcs</span>
            </div>
            <div className="border-l border-[#222] pl-6">
              <span className="text-white font-bold block">48-Hr Dispatch</span>
              <span className="text-[10px]">Priority Processing</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Studio Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ===================================================================== */}
          {/* LEFT: INTERACTIVE LIVE 2D MOCKUP CANVAS (Cols 7) */}
          {/* ===================================================================== */}
          <div className="lg:col-span-7 sticky top-24 space-y-4">
            {/* Canvas Container */}
            <div
              ref={mockupRef}
              className="relative aspect-square w-full max-w-[560px] mx-auto bg-[#121212] border border-[#262626] flex items-center justify-center overflow-hidden p-6 select-none shadow-2xl rounded-sm"
            >
              {/* T-Shirt Vector / Mockup Silhouette */}
              <div
                className="relative w-full h-full max-w-[440px] max-h-[460px] flex items-center justify-center transition-colors duration-300"
                style={{
                  filter: "drop-shadow(0 20px 30px rgba(0,0,0,0.8))",
                }}
              >
                {/* SVG T-Shirt Base Outline with Realistic Shading */}
                <svg
                  viewBox="0 0 500 520"
                  className="w-full h-full"
                  style={{
                    fill: selectedColor.hex,
                    transition: "fill 0.3s ease",
                  }}
                >
                  <defs>
                    <linearGradient id="fabricShading" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#000" stopOpacity="0.25" />
                      <stop offset="50%" stopColor="#fff" stopOpacity="0.08" />
                      <stop offset="100%" stopColor="#000" stopOpacity="0.25" />
                    </linearGradient>
                    <filter id="shadowFilter">
                      <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.3" />
                    </filter>
                  </defs>

                  {/* Front/Back Body & Sleeves */}
                  {viewSide === "front" ? (
                    <g>
                      {/* T-Shirt Body */}
                      <path
                        d="M 160,40 Q 250,95 340,40 L 480,140 L 410,230 L 370,190 L 370,490 Q 250,505 130,490 L 130,190 L 90,230 L 20,140 Z"
                        stroke="#222"
                        strokeWidth="1.5"
                      />
                      {/* Fabric Texture Gradient Overlay */}
                      <path
                        d="M 160,40 Q 250,95 340,40 L 480,140 L 410,230 L 370,190 L 370,490 Q 250,505 130,490 L 130,190 L 90,230 L 20,140 Z"
                        fill="url(#fabricShading)"
                      />
                      {/* Collar Ribbing */}
                      <path
                        d="M 160,40 Q 250,95 340,40 Q 250,115 160,40 Z"
                        fill="#000"
                        fillOpacity={selectedColor.isDark ? "0.3" : "0.15"}
                        stroke="#333"
                        strokeWidth="1"
                      />
                      {/* Sleeve Crease Details */}
                      <path d="M 370,190 L 360,220" stroke="#000" strokeOpacity="0.2" strokeWidth="2" />
                      <path d="M 130,190 L 140,220" stroke="#000" strokeOpacity="0.2" strokeWidth="2" />
                    </g>
                  ) : (
                    <g>
                      {/* Back Body */}
                      <path
                        d="M 160,40 Q 250,60 340,40 L 480,140 L 410,230 L 370,190 L 370,490 Q 250,505 130,490 L 130,190 L 90,230 L 20,140 Z"
                        stroke="#222"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M 160,40 Q 250,60 340,40 L 480,140 L 410,230 L 370,190 L 370,490 Q 250,505 130,490 L 130,190 L 90,230 L 20,140 Z"
                        fill="url(#fabricShading)"
                      />
                      {/* Back Collar */}
                      <path
                        d="M 160,40 Q 250,60 340,40 Q 250,70 160,40 Z"
                        fill="#000"
                        fillOpacity={selectedColor.isDark ? "0.3" : "0.15"}
                        stroke="#333"
                        strokeWidth="1"
                      />
                    </g>
                  )}
                </svg>

                {/* ============================================================= */}
                {/* ARTWORK / LOGO / TEXT OVERLAY PRINT AREA */}
                {/* ============================================================= */}
                <div
                  className="absolute pointer-events-none flex flex-col items-center justify-center transition-all duration-200"
                  style={{
                    top: `${logoPlacement.top}%`,
                    left: `${logoPlacement.left}%`,
                    transform: `translate(-50%, -50%) translate(${logoOffset.x}px, ${logoOffset.y}px) rotate(${logoRotation}deg) scale(${
                      (logoPlacement.scale * logoScale) / 100
                    })`,
                    maxWidth: "220px",
                    textAlign: "center",
                  }}
                >
                  {/* Uploaded Logo Image */}
                  {uploadedLogo && (
                    <div className="relative max-w-[180px] max-h-[160px] flex items-center justify-center">
                      <img
                        src={uploadedLogo}
                        alt="Custom Logo"
                        className="max-h-[140px] max-w-[180px] object-contain drop-shadow-md"
                        style={{
                          filter:
                            selectedTechnique.id === "puff-3d"
                              ? "drop-shadow(0 3px 2px rgba(0,0,0,0.6))"
                              : "none",
                        }}
                      />
                    </div>
                  )}

                  {/* Preset Graphic (If selected and no custom logo) */}
                  {!uploadedLogo && selectedPreset && (
                    <div
                      className={`p-2.5 max-w-[180px] ${selectedPreset.style} ${
                        selectedColor.isDark ? "text-white border-white/80" : "text-black border-black/80"
                      }`}
                    >
                      <pre className="whitespace-pre-wrap font-inherit uppercase">
                        {selectedPreset.text}
                      </pre>
                    </div>
                  )}

                  {/* Custom Typography Text */}
                  {customText && (
                    <div
                      className={`mt-2 ${selectedFont.value}`}
                      style={{
                        color: textColor,
                        fontSize: `${textSize}px`,
                        textShadow:
                          selectedTechnique.id === "puff-3d"
                            ? "0 3px 1px rgba(0,0,0,0.7)"
                            : "none",
                      }}
                    >
                      {customText}
                    </div>
                  )}

                  {/* Empty State Prompt */}
                  {!uploadedLogo && !selectedPreset && !customText && (
                    <div className="border-2 border-dashed border-neutral-500/40 p-4 rounded-sm text-center bg-black/20 backdrop-blur-[2px]">
                      <Sparkles className="w-6 h-6 text-neutral-400 mx-auto mb-1 animate-pulse" />
                      <span className="text-[10px] font-mono uppercase text-neutral-300 font-bold block">
                        Print Area
                      </span>
                      <span className="text-[9px] font-mono text-neutral-400">
                        Upload logo or add text
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Front / Back Switcher Overlay Pill */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#1c1c1c]/90 backdrop-blur-md border border-[#333] p-1 flex gap-1 z-10">
                <button
                  type="button"
                  onClick={() => setViewSide("front")}
                  className={`px-3 py-1.5 text-xs font-mono uppercase font-bold transition-colors ${
                    viewSide === "front"
                      ? "bg-white text-black"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Front View
                </button>
                <button
                  type="button"
                  onClick={() => setViewSide("back")}
                  className={`px-3 py-1.5 text-xs font-mono uppercase font-bold transition-colors ${
                    viewSide === "back"
                      ? "bg-white text-black"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  Back View
                </button>
              </div>

              {/* Print Technique Badge */}
              <div className="absolute top-4 left-4 bg-black/70 border border-[#333] px-2.5 py-1 text-[10px] font-mono uppercase text-amber-400 font-bold">
                ★ {selectedTechnique.name}
              </div>
            </div>

            {/* Quick Canvas Controls Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0E0E0E] border border-[#222] p-3 text-xs font-mono">
              <div className="flex items-center gap-2">
                <span className="text-neutral-400">Placement:</span>
                <select
                  value={logoPlacement.id}
                  onChange={(e) => {
                    const p = PLACEMENTS.find((pl) => pl.id === e.target.value);
                    if (p) setLogoPlacement(p);
                  }}
                  className="bg-[#181818] border border-[#333] px-2 py-1 text-xs text-white uppercase"
                >
                  {PLACEMENTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-neutral-400">Scale:</span>
                  <input
                    type="range"
                    min="40"
                    max="160"
                    value={logoScale}
                    onChange={(e) => setLogoScale(parseInt(e.target.value, 10))}
                    className="w-20 accent-white"
                  />
                  <span className="w-8 text-right">{logoScale}%</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setUploadedLogo(null);
                    setCustomText("");
                    setSelectedPreset(null);
                    setLogoOffset({ x: 0, y: 0 });
                    setLogoRotation(0);
                    setLogoScale(100);
                  }}
                  className="text-neutral-500 hover:text-red-400 p-1"
                  title="Reset Design Layers"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* RIGHT: DESIGN CONTROLS, SPECIFICATIONS & CHECKOUT (Cols 5) */}
          {/* ===================================================================== */}
          <div className="lg:col-span-5 space-y-6">
            {/* Customizer Navigation Tabs */}
            <div className="grid grid-cols-4 bg-[#141414] border border-[#262626] p-1 gap-1 text-center font-mono text-xs font-bold uppercase">
              <button
                type="button"
                onClick={() => setActiveTab("garment")}
                className={`py-2 px-1 transition-colors flex flex-col items-center gap-1 ${
                  activeTab === "garment"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="text-[10px]">1. Garment</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("upload")}
                className={`py-2 px-1 transition-colors flex flex-col items-center gap-1 ${
                  activeTab === "upload"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="text-[10px]">2. Logo</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("text")}
                className={`py-2 px-1 transition-colors flex flex-col items-center gap-1 ${
                  activeTab === "text"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span className="text-[10px]">3. Text</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("technique")}
                className={`py-2 px-1 transition-colors flex flex-col items-center gap-1 ${
                  activeTab === "technique"
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="text-[10px]">4. Finish</span>
              </button>
            </div>

            {/* TAB 1: GARMENT & COLOR */}
            {activeTab === "garment" && (
              <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-5 animate-fade-in">
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-3">
                    Select T-Shirt Silhouette
                  </label>
                  <div className="space-y-2">
                    {GARMENTS.map((g) => (
                      <div
                        key={g.id}
                        onClick={() => setSelectedGarment(g)}
                        className={`p-3 border cursor-pointer transition-all flex items-center justify-between ${
                          selectedGarment.id === g.id
                            ? "bg-[#1A1A1A] border-white text-white"
                            : "bg-[#121212] border-[#222] text-neutral-400 hover:border-neutral-600"
                        }`}
                      >
                        <div>
                          <div className="font-bold text-xs uppercase text-white">{g.name}</div>
                          <div className="text-[11px] text-neutral-400">{g.weight} • {g.fit}</div>
                        </div>
                        <div className="font-mono font-bold text-sm text-white">
                          {formatCurrency(g.basePrice)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Colorways */}
                <div className="border-t border-[#222] pt-4">
                  <div className="flex justify-between items-center mb-3">
                    <label className="text-xs font-mono font-bold uppercase text-neutral-300">
                      Fabric Colorway
                    </label>
                    <span className="text-xs font-mono text-white font-bold">{selectedColor.name}</span>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {COLORS.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedColor(c)}
                        title={c.name}
                        className={`w-9 h-9 rounded-full border-2 transition-transform ${
                          selectedColor.name === c.name
                            ? "scale-110 border-white ring-2 ring-white/20"
                            : "border-[#333] hover:scale-105"
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: UPLOAD LOGO */}
            {activeTab === "upload" && (
              <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-5 animate-fade-in">
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-2">
                    Upload Your Company Logo / Artwork
                  </label>
                  <p className="text-xs text-neutral-400 mb-4">
                    Supports high-res PNG (with transparency), JPG, SVG. We render it live on your garment.
                  </p>

                  <label className="border-2 border-dashed border-[#333] hover:border-white p-6 rounded-sm flex flex-col items-center justify-center cursor-pointer bg-[#141414] hover:bg-[#181818] transition-colors group relative">
                    <Upload className={`w-8 h-8 ${isUploadingArtwork ? "animate-bounce text-amber-400" : "text-neutral-400 group-hover:text-white"} mb-2 transition-colors`} />
                    <span className="text-xs font-mono font-bold uppercase text-white">
                      {isUploadingArtwork ? "Uploading & Processing Artwork..." : "Click to Browse or Drop Logo"}
                    </span>
                    <span className="text-[10px] font-mono text-neutral-500 mt-1">
                      PNG with transparent background, JPG, or SVG (Up to 15MB)
                    </span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp, image/svg+xml"
                      onChange={handleLogoUpload}
                      disabled={isUploadingArtwork}
                      className="hidden"
                    />
                  </label>

                  {uploadError && (
                    <div className="mt-2 p-2.5 bg-red-950/60 border border-red-800 text-red-400 text-xs font-mono">
                      ⚠️ {uploadError}
                    </div>
                  )}
                </div>

                {uploadedLogo && (
                  <div className="p-4 bg-[#141414] border border-[#2a2a2a] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Logo Loaded & Live on Canvas
                      </span>
                      <button
                        type="button"
                        onClick={() => setUploadedLogo(null)}
                        className="text-neutral-400 hover:text-red-400 text-xs font-mono"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="text-[10px] font-mono uppercase text-neutral-400 block mb-1">
                          Rotation ({logoRotation}°)
                        </label>
                        <input
                          type="range"
                          min="-180"
                          max="180"
                          value={logoRotation}
                          onChange={(e) => setLogoRotation(parseInt(e.target.value, 10))}
                          className="w-full accent-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono uppercase text-neutral-400 block mb-1">
                          Scale ({logoScale}%)
                        </label>
                        <input
                          type="range"
                          min="40"
                          max="160"
                          value={logoScale}
                          onChange={(e) => setLogoScale(parseInt(e.target.value, 10))}
                          className="w-full accent-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Preset Streetwear Graphics Alternative */}
                <div className="border-t border-[#222] pt-4">
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-3">
                    Or Choose Streetwear Graphic Preset:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PRESET_GRAPHICS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPreset(preset);
                          setUploadedLogo(null);
                        }}
                        className={`p-2.5 text-left border text-xs font-mono uppercase transition-all ${
                          selectedPreset?.id === preset.id && !uploadedLogo
                            ? "border-white bg-[#1e1e1e] text-white"
                            : "border-[#222] bg-[#121212] text-neutral-400 hover:text-white"
                        }`}
                      >
                        <span className="block font-bold text-[11px]">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CUSTOM TEXT */}
            {activeTab === "text" && (
              <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-4 animate-fade-in">
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-2">
                    Custom Streetwear Typography / Slogan
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. DISTRICT // UNTITLED"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    className="w-full bg-[#141414] border border-[#282828] p-3 text-sm font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-white"
                  />
                </div>

                {/* Font Selector */}
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-2">
                    Typography Font Family
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FONTS.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => setSelectedFont(f)}
                        className={`p-2.5 border text-left text-xs transition-colors ${
                          selectedFont.name === f.name
                            ? "bg-white text-black font-bold border-white"
                            : "bg-[#141414] text-neutral-400 border-[#282828] hover:text-white"
                        }`}
                      >
                        <span className={f.value}>SAMPLE TEXT</span>
                        <span className="block text-[9px] font-mono mt-1 opacity-70">{f.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Color & Size */}
                <div className="grid grid-cols-2 gap-4 border-t border-[#222] pt-4">
                  <div>
                    <label className="text-xs font-mono font-bold uppercase text-neutral-300 block mb-2">
                      Text Ink Color
                    </label>
                    <div className="flex gap-2">
                      {["#FFFFFF", "#0A0A0A", "#E63946", "#F4A261", "#E9C46A", "#2A9D8F"].map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setTextColor(color)}
                          className={`w-7 h-7 rounded-full border-2 ${
                            textColor === color ? "border-white scale-110" : "border-[#333]"
                          }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-neutral-300 font-bold uppercase">Font Size</span>
                      <span className="text-white">{textSize}px</span>
                    </div>
                    <input
                      type="range"
                      min="12"
                      max="48"
                      value={textSize}
                      onChange={(e) => setTextSize(parseInt(e.target.value, 10))}
                      className="w-full accent-white mt-1"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PRINT TECHNIQUE & ORDER SPECS */}
            {activeTab === "technique" && (
              <div className="p-5 bg-[#0E0E0E] border border-[#222] space-y-4 animate-fade-in">
                <div>
                  <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-3">
                    Select Print & Embellishment Technique
                  </label>
                  <div className="space-y-2">
                    {TECHNIQUES.map((tech) => (
                      <div
                        key={tech.id}
                        onClick={() => setSelectedTechnique(tech)}
                        className={`p-3 border cursor-pointer transition-all flex items-center justify-between ${
                          selectedTechnique.id === tech.id
                            ? "bg-[#1A1A1A] border-white text-white"
                            : "bg-[#121212] border-[#222] text-neutral-400 hover:border-neutral-600"
                        }`}
                      >
                        <div>
                          <div className="font-bold text-xs uppercase text-white flex items-center gap-2">
                            <span>{tech.name}</span>
                            {tech.extraPrice > 0 && (
                              <span className="text-[10px] px-1.5 py-0.2 bg-amber-950 text-amber-300 border border-amber-800">
                                +₹{tech.extraPrice}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-neutral-400">{tech.desc}</div>
                        </div>
                        {selectedTechnique.id === tech.id && (
                          <Check className="w-4 h-4 text-white flex-shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Size & Quantity */}
                <div className="border-t border-[#222] pt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-mono font-bold uppercase text-neutral-300 mb-2">
                      Select Size
                    </label>
                    <div className="grid grid-cols-5 gap-2 font-mono font-bold text-xs">
                      {["S", "M", "L", "XL", "XXL"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedSize(s)}
                          className={`py-2.5 border uppercase transition-colors ${
                            selectedSize === s
                              ? "bg-white text-black border-white"
                              : "bg-[#141414] text-neutral-400 border-[#282828] hover:text-white"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quantity & Bulk Tier */}
                  <div className="flex items-center justify-between bg-[#141414] p-3 border border-[#282828]">
                    <div>
                      <span className="text-xs font-mono font-bold uppercase text-white block">
                        Order Quantity
                      </span>
                      {bulkDiscountPercent > 0 ? (
                        <span className="text-[10px] font-mono text-emerald-400 font-bold">
                          🎉 {bulkDiscountPercent * 100}% Bulk Tier Discount Applied!
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-neutral-500">
                          Order 5+ for 10% off, 20+ for 25% off
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="w-8 h-8 bg-[#222] text-white flex items-center justify-center font-bold text-base hover:bg-white hover:text-black transition-colors"
                      >
                        -
                      </button>
                      <span className="w-10 text-center font-mono font-bold text-sm text-white">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(quantity + 1)}
                        className="w-8 h-8 bg-[#222] text-white flex items-center justify-center font-bold text-base hover:bg-white hover:text-black transition-colors"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* PRICE BREAKDOWN & PURCHASE ACTIONS */}
            {/* ================================================================= */}
            <div className="bg-[#121212] border border-[#282828] p-5 space-y-4">
              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between text-neutral-400">
                  <span>Base Silhouette ({selectedGarment.name})</span>
                  <span className="text-white">{formatCurrency(selectedGarment.basePrice)}</span>
                </div>
                {selectedTechnique.extraPrice > 0 && (
                  <div className="flex justify-between text-neutral-400">
                    <span>{selectedTechnique.name}</span>
                    <span className="text-white">+{formatCurrency(selectedTechnique.extraPrice)}</span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-400">
                  <span>Quantity ({quantity} {quantity === 1 ? "piece" : "pieces"})</span>
                  <span className="text-white">× {quantity}</span>
                </div>
                {bulkDiscountPercent > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>Bulk Tier Discount ({bulkDiscountPercent * 100}%)</span>
                    <span>- {formatCurrency(subtotalBeforeDiscount * bulkDiscountPercent)}</span>
                  </div>
                )}
                <div className="border-t border-[#262626] pt-2 flex justify-between items-baseline">
                  <span className="text-sm font-bold uppercase text-white">Total Estimate</span>
                  <span className="text-2xl font-black font-mono text-white">
                    {formatCurrency(finalTotal)}
                  </span>
                </div>
              </div>

              {/* Toast Notification */}
              {showSuccessToast && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs font-mono flex items-center gap-2 animate-fade-in">
                  <Check className="w-4 h-4" />
                  <span>Custom creation added to cart! Proceed to checkout.</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleAddToCart}
                  isLoading={isAdding}
                  className="w-full flex items-center justify-center gap-2 text-xs tracking-widest font-black"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>ADD CUSTOM T-SHIRT TO CART</span>
                </Button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppInquiry}
                    className="py-3 px-3 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/40 text-[#25D366] text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Inquiry</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      alert("Design specs ready! You can take a screenshot or proceed to checkout to finalize order.");
                    }}
                    className="py-3 px-3 bg-[#1c1c1c] hover:bg-[#262626] border border-[#333] text-neutral-300 text-xs font-mono font-bold uppercase flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Share Design</span>
                  </button>
                </div>
              </div>

              {/* Guarantee Strip */}
              <div className="pt-3 border-t border-[#222] flex items-center justify-between text-[11px] font-mono text-neutral-500">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  HD Print Guarantee
                </span>
                <span>•</span>
                <span>Free Proof Approval</span>
                <span>•</span>
                <span>COD / UPI Available</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

