"use client";

/**
 * Fade-and-rise on scroll. Wrap a block (heading, card, grid item) in <Reveal>.
 *
 * - Content is visible in the server HTML, so nothing is hidden without JS.
 * - After mount, only elements still below the fold are hidden, then revealed once
 *   when they scroll in. Anything already on screen never flickers.
 * - No animation with prefers-reduced-motion.
 * - Reveal owns the wrapper's opacity/transform/transition: put layout classes on
 *   it (h-full, grid placement) but keep transforms/transitions on the children.
 */
import React, { useEffect, useRef, useState } from "react";

type RevealState = "static" | "hidden" | "shown";

interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Delay before this item animates (ms), for staggering siblings. */
  delay?: number;
  /** Distance the content rises while fading in (px). */
  y?: number;
  as?: "div" | "li" | "section" | "article";
}

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

export function Reveal({ delay = 0, y = 24, as = "div", style, children, ...rest }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<RevealState>("static");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    setState("hidden");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setState("shown");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const motionStyle: React.CSSProperties =
    state === "static"
      ? {}
      : {
          opacity: state === "hidden" ? 0 : 1,
          transform: state === "hidden" ? `translate3d(0, ${y}px, 0)` : "none",
          transition: `opacity 700ms ${EASE} ${delay}ms, transform 700ms ${EASE} ${delay}ms`,
          willChange: state === "hidden" ? "opacity, transform" : undefined,
        };

  const Tag = as as "div";
  return (
    <Tag ref={ref} style={{ ...style, ...motionStyle }} {...rest}>
      {children}
    </Tag>
  );
}
