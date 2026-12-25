import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Lookbook } from "@/components/home/Lookbook";
import { LOOKBOOK } from "@/config/lookbook";

describe("Lookbook", () => {
  it("only uses unique local renders that exist, with real alt text and specific deep links", () => {
    expect(LOOKBOOK.filter((s) => s.layout === "hero").length).toBe(1);
    expect(new Set(LOOKBOOK.map((s) => s.id)).size).toBe(LOOKBOOK.length);
    expect(new Set(LOOKBOOK.map((s) => s.image)).size).toBe(LOOKBOOK.length);
    for (const shot of LOOKBOOK) {
      expect(shot.image.startsWith("/images/lookbook/")).toBe(true);
      expect(fs.existsSync(path.join(process.cwd(), "public", shot.image))).toBe(true);
      expect(shot.alt.length).toBeGreaterThan(20);
      expect(shot.href.startsWith("/")).toBe(true);
      expect(shot.title.toLowerCase()).not.toContain("wear your identity");
    }
  });

  it("renders every shot plus swatches and the single closing CTA band", () => {
    const html = renderToStaticMarkup(createElement(Lookbook));
    expect(html.match(/<img/g)?.length).toBeGreaterThanOrEqual(LOOKBOOK.length);
    expect(html).toContain("/images/logo-transparent.png");
    expect(html).toContain("MADE IN THE DISTRICT");
    expect(html).toContain("Customize this look");
    expect(html).toContain("/customize?color=olive");
    expect(html).toContain("/customize?color=rust");
    expect(html).toContain('href="/customize"');
    expect(html).toContain("https://www.instagram.com/district19_official_2");
    expect(html).toContain('rel="noopener noreferrer"');
    // no nested interactive buttons inside cards
    expect(html).not.toContain("<button");
  });

  it("renders nothing without shots", () => {
    expect(renderToStaticMarkup(createElement(Lookbook, { shots: [] }))).toBe("");
  });
});
