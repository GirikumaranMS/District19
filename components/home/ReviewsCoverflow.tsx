"use client";

/**
 * Coverflow carousel for approved customer reviews: the centre card is in focus,
 * neighbours sit behind it scaled down and turned slightly away. Drag/swipe,
 * arrow keys, the prev/next buttons or a click on a side card move it.
 */
import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export interface CoverflowReview {
  id: string;
  rating: number;
  title?: string | null;
  comment?: string | null;
  authorName?: string | null;
  /** Pre-formatted on the server so server and client render the same text. */
  dateLabel: string;
  productName?: string | null;
}

const SWIPE_THRESHOLD = 48;

/** Signed distance from the active card, wrapped so the carousel loops. */
function circularOffset(i: number, active: number, n: number) {
  let o = i - active;
  if (n > 2) {
    if (o > n / 2) o -= n;
    if (o < -n / 2) o += n;
  }
  return o;
}

export function ReviewsCoverflow({ reviews }: { reviews: CoverflowReview[] }) {
  const n = reviews.length;
  const [active, setActive] = useState(0);
  const [dragDx, setDragDx] = useState(0);
  const drag = useRef<{ id: number; x: number } | null>(null);

  const go = (delta: number) => setActive((i) => (i + delta + n) % n);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button")) return;
    drag.current = { id: e.pointerId, x: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) setDragDx(e.clientX - drag.current.x);
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    const dx = e.clientX - drag.current.x;
    drag.current = null;
    setDragDx(0);
    if (Math.abs(dx) > SWIPE_THRESHOLD && n > 1) go(dx < 0 ? 1 : -1);
  };

  const dragging = dragDx !== 0;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Customer reviews"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(-1);
        }
      }}
      className="space-y-6 outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 rounded-2xl"
    >
      <div
        className="relative h-[330px] sm:h-[310px] touch-pan-y select-none cursor-grab active:cursor-grabbing [perspective:1200px]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {reviews.map((rev, i) => {
          const o = circularOffset(i, active, n);
          const abs = Math.abs(o);
          const hidden = abs > 2;
          const transform = `translateX(calc(-50% + ${o * 72}% + ${dragDx}px)) scale(${o === 0 ? 1 : 0.86}) rotateY(${
            o === 0 ? 0 : o < 0 ? 12 : -12
          }deg)`;
          return (
            <article
              key={rev.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`Review ${i + 1} of ${n}`}
              aria-hidden={o !== 0}
              onClick={() => o !== 0 && !hidden && setActive(i)}
              className={`absolute left-1/2 top-0 h-full w-[min(84vw,360px)] rounded-2xl border p-6 flex flex-col justify-between ${
                o === 0 ? "border-amber-500/30 bg-[#141414] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]" : "border-[#222] bg-[#101010] cursor-pointer"
              } ${dragging ? "" : "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"} motion-reduce:transition-none`}
              style={{
                transform,
                opacity: hidden ? 0 : o === 0 ? 1 : abs === 1 ? 0.55 : 0.22,
                zIndex: 10 - abs,
                pointerEvents: hidden ? "none" : undefined,
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${s < rev.rating ? "fill-amber-400 text-amber-400" : "fill-neutral-700 text-neutral-700"}`}
                    />
                  ))}
                </div>
                {rev.title && <h4 className="text-sm font-bold text-white uppercase font-mono line-clamp-1">{rev.title}</h4>}
                <p className="text-sm text-neutral-300 leading-relaxed line-clamp-6">&ldquo;{rev.comment}&rdquo;</p>
              </div>
              <div className="pt-4 border-t border-[#1C1C1C] flex items-center justify-between gap-3 text-[11px] font-mono text-neutral-500">
                <span className="font-bold text-neutral-300 truncate">{rev.authorName || "Verified Buyer"}</span>
                <span className="shrink-0">{rev.dateLabel}</span>
              </div>
            </article>
          );
        })}
      </div>

      {n > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous review"
            className="p-2 rounded-full border border-[#2a2a2a] text-neutral-300 hover:text-white hover:border-amber-500/60 transition-colors active:scale-[0.97]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs font-bold tabular-nums text-neutral-400" aria-live="polite">
            {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next review"
            className="p-2 rounded-full border border-[#2a2a2a] text-neutral-300 hover:text-white hover:border-amber-500/60 transition-colors active:scale-[0.97]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
