import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Italic,
  Lock,
  Trash2,
  Underline,
  Unlock,
} from "lucide-react";
import { useStudioStore } from "../stores/studio-store";
import { STUDIO_FONTS } from "../utils/print-area";

interface RightPropertiesPanelProps {
  onUpdateObject: (patch: Record<string, unknown>) => void;
  onAlign: (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
  onActOnLayer: (
    id: string,
    action: "forward" | "backward" | "front" | "back" | "lock" | "hide" | "duplicate" | "delete"
  ) => void;
}

export function RightPropertiesPanel({
  onUpdateObject,
  onAlign,
  onActOnLayer,
}: RightPropertiesPanelProps) {
  const layers = useStudioStore((s) => s.layers);
  const selectedLayerId = useStudioStore((s) => s.selectedLayerId);
  const selected = layers.find((l) => l.id === selectedLayerId) ?? null;

  if (!selected) {
    return (
      <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-white/15 bg-[#111111] p-4 shrink-0">
        <p className="text-[11px] font-mono uppercase text-amber-400 mb-2">Properties</p>
        <p className="text-xs text-neutral-400 leading-relaxed">
          Select a text, uploaded image, or vector layer on the tee canvas to adjust dimensions,
          rotation, alignment, opacity, font settings, and layer order.
        </p>
      </aside>
    );
  }

  const isText = Boolean(selected.fontFamily !== undefined);

  return (
    <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-white/15 bg-[#111111] p-4 space-y-5 overflow-y-auto shrink-0">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <p className="text-[10px] font-mono uppercase text-amber-400">Selected Object</p>
          <p className="text-xs font-bold text-white truncate max-w-[170px]">{selected.name}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Toggle lock"
            onClick={() => onActOnLayer(selected.id, "lock")}
            className="p-1.5 rounded bg-[#181818] border border-white/10 text-neutral-300 hover:text-amber-400"
          >
            {selected.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            aria-label="Duplicate object"
            onClick={() => onActOnLayer(selected.id, "duplicate")}
            className="p-1.5 rounded bg-[#181818] border border-white/10 text-neutral-300 hover:text-white"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Delete object"
            onClick={() => onActOnLayer(selected.id, "delete")}
            className="p-1.5 rounded bg-[#181818] border border-white/10 text-neutral-300 hover:text-red-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Alignment inside Printable Area */}
      <div className="space-y-2">
        <p className="text-[10px] font-mono uppercase text-neutral-400">Align to Print Area</p>
        <div className="grid grid-cols-6 gap-1">
          {(["left", "center", "right", "top", "middle", "bottom"] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => onAlign(pos)}
              className="py-1.5 rounded bg-[#181818] border border-white/10 text-[10px] font-mono uppercase text-neutral-300 hover:border-amber-400 hover:text-amber-400"
              title={`Align ${pos}`}
            >
              {pos.slice(0, 1)}
            </button>
          ))}
        </div>
      </div>

      {/* Transform: Position, Size, Rotation */}
      <div className="space-y-2">
        <p className="text-[10px] font-mono uppercase text-neutral-400">Transform</p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-neutral-500">X (px)</span>
            <input
              type="number"
              value={selected.left}
              onChange={(e) => onUpdateObject({ left: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-neutral-500">Y (px)</span>
            <input
              type="number"
              value={selected.top}
              onChange={(e) => onUpdateObject({ top: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-neutral-500">Scale (%)</span>
            <input
              type="number"
              min={10}
              max={300}
              value={Math.round(selected.scaleX * 100)}
              onChange={(e) => {
                const sc = Math.max(0.1, Number(e.target.value) / 100);
                onUpdateObject({ scaleX: sc, scaleY: sc });
              }}
              className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-mono text-neutral-500">Rotation (°)</span>
            <input
              type="number"
              min={-180}
              max={180}
              value={selected.angle}
              onChange={(e) => onUpdateObject({ angle: Number(e.target.value) })}
              className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-white font-mono"
            />
          </label>
        </div>
        <div className="text-[10px] font-mono text-neutral-500">
          Size on stage: {selected.width} × {selected.height} px
        </div>
      </div>

      {/* Opacity */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[10px] font-mono uppercase text-neutral-400">
          <span>Opacity</span>
          <span>{Math.round(selected.opacity * 100)}%</span>
        </div>
        <input
          type="range"
          min={10}
          max={100}
          value={Math.round(selected.opacity * 100)}
          onChange={(e) => onUpdateObject({ opacity: Number(e.target.value) / 100 })}
          className="w-full accent-amber-400"
        />
      </div>

      {/* Text Specific Controls */}
      {isText && (
        <div className="space-y-3 border-t border-white/10 pt-4">
          <p className="text-[10px] font-mono uppercase text-amber-400">Typography Settings</p>

          <select
            value={selected.fontFamily || "Impact"}
            onChange={(e) => onUpdateObject({ fontFamily: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white"
          >
            {STUDIO_FONTS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Size</span>
              <input
                type="number"
                min={10}
                max={120}
                value={selected.fontSize ?? 32}
                onChange={(e) => onUpdateObject({ fontSize: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Fill</span>
              <input
                type="color"
                value={selected.fill || "#FBBF24"}
                onChange={(e) => onUpdateObject({ fill: e.target.value })}
                className="w-full h-8 rounded bg-[#0A0A0A] border border-white/15 px-1 cursor-pointer"
              />
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateObject({
                  fontWeight: selected.fontWeight === "bold" ? "normal" : "bold",
                })
              }
              className={`flex-1 py-1.5 rounded border flex justify-center ${
                selected.fontWeight === "bold"
                  ? "border-amber-400 bg-amber-400/20 text-amber-400"
                  : "border-white/10 text-neutral-300"
              }`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateObject({
                  fontStyle: selected.fontStyle === "italic" ? "normal" : "italic",
                })
              }
              className={`flex-1 py-1.5 rounded border flex justify-center ${
                selected.fontStyle === "italic"
                  ? "border-amber-400 bg-amber-400/20 text-amber-400"
                  : "border-white/10 text-neutral-300"
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateObject({ underline: !selected.underline })}
              className={`flex-1 py-1.5 rounded border flex justify-center ${
                selected.underline
                  ? "border-amber-400 bg-amber-400/20 text-amber-400"
                  : "border-white/10 text-neutral-300"
              }`}
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { v: "left", Icon: AlignLeft },
                { v: "center", Icon: AlignCenter },
                { v: "right", Icon: AlignRight },
              ] as const
            ).map(({ v, Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => onUpdateObject({ textAlign: v })}
                className={`flex-1 py-1.5 rounded border flex justify-center ${
                  selected.textAlign === v
                    ? "border-amber-400 bg-amber-400/20 text-amber-400"
                    : "border-white/10 text-neutral-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Letter Space</span>
              <input
                type="number"
                step={20}
                value={selected.charSpacing ?? 0}
                onChange={(e) => onUpdateObject({ charSpacing: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Line Height</span>
              <input
                type="number"
                step={0.1}
                min={0.7}
                max={2.5}
                value={selected.lineHeight ?? 1.16}
                onChange={(e) => onUpdateObject({ lineHeight: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Outline Color</span>
              <input
                type="color"
                value={selected.stroke || "#000000"}
                onChange={(e) => onUpdateObject({ stroke: e.target.value })}
                className="w-full h-8 rounded bg-[#0A0A0A] border border-white/15 px-1 cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-mono text-neutral-500">Outline px</span>
              <input
                type="number"
                min={0}
                max={12}
                value={selected.strokeWidth ?? 0}
                onChange={(e) => onUpdateObject({ strokeWidth: Number(e.target.value) })}
                className="w-full px-2 py-1.5 rounded bg-[#0A0A0A] border border-white/15 text-xs text-white font-mono"
              />
            </label>
          </div>
        </div>
      )}

      {/* Z-order Layer Controls */}
      <div className="space-y-2 border-t border-white/10 pt-4">
        <p className="text-[10px] font-mono uppercase text-neutral-400">Layer Stacking</p>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => onActOnLayer(selected.id, "forward")}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#181818] border border-white/10 text-neutral-200 hover:border-amber-400"
          >
            <ArrowUp className="w-3 h-3" /> Forward
          </button>
          <button
            type="button"
            onClick={() => onActOnLayer(selected.id, "backward")}
            className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#181818] border border-white/10 text-neutral-200 hover:border-amber-400"
          >
            <ArrowDown className="w-3 h-3" /> Backward
          </button>
          <button
            type="button"
            onClick={() => onActOnLayer(selected.id, "front")}
            className="py-1.5 rounded bg-[#181818] border border-white/10 text-neutral-200 hover:border-amber-400"
          >
            To Front
          </button>
          <button
            type="button"
            onClick={() => onActOnLayer(selected.id, "back")}
            className="py-1.5 rounded bg-[#181818] border border-white/10 text-neutral-200 hover:border-amber-400"
          >
            To Back
          </button>
        </div>
      </div>
    </aside>
  );
}
