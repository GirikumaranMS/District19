import { expect, test } from "@playwright/test";

test.describe("PrintStory360 & WebGL2 RippleStage Verification", () => {
  test("(a-d, g) renders clean tee without markers, ripples ONLY inside garmentBBox, settles within 3s, and keeps tee pixels visible across every beat", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(String(err)));

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Verify no WHY DISTRICT19 section & anchors exist
    await expect(page.locator("#why-district19")).toHaveCount(0);
    await expect(page.locator('a[href*="#why-district19"]')).toHaveCount(0);

    const section = page.locator("#know-your-print");
    const canvasStage = section.getByTestId("print-story-canvas-stage");
    const rippleStage = section.getByTestId("ripple-stage");
    const canvas = section.getByTestId("print-story-canvas");

    const scrollToStoryProgress = async (p: number) => {
      const y = await page.evaluate((progress) => {
        const w = document.querySelector('[data-testid="print-story-wrapper"]') as HTMLElement;
        const s = document.querySelector('[data-testid="print-story-stage"]') as HTMLElement;
        const wTop = w.getBoundingClientRect().top + window.scrollY;
        const headerTop = parseFloat(window.getComputedStyle(s).top || "0") || 0;
        const scrollable = Math.max(1, w.offsetHeight - s.clientHeight);
        return Math.round(wTop - headerTop + progress * scrollable);
      }, p);
      await page.evaluate((dest) => window.scrollTo(0, dest), y);
    };

    // Helper reading center crop RGBA pixels cleanly regardless of WebGL2 vs 2D mode
    const sampleStagePixels = async () => {
      return await page.evaluate(() => {
        const c = document.querySelector('[data-testid="print-story-canvas"]') as HTMLCanvasElement | null;
        if (!c || c.width === 0 || c.height === 0) return { mode: "none", sumAlpha: 0, hash: "" };
        const gl = c.getContext("webgl2");
        if (gl) {
          const sx = Math.floor(c.width * 0.35);
          const sy = Math.floor(c.height * 0.35);
          const sw = Math.max(1, Math.floor(c.width * 0.3));
          const sh = Math.max(1, Math.floor(c.height * 0.3));
          const buf = new Uint8Array(sw * sh * 4);
          gl.readPixels(sx, sy, sw, sh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
          let sumAlpha = 0;
          let acc = 0;
          for (let i = 0; i < buf.length; i += 64) {
            sumAlpha += buf[i + 3] > 20 ? 1 : 0;
            acc = (acc * 31 + buf[i] + buf[i + 1] + buf[i + 2]) >>> 0;
          }
          return { mode: "webgl2", sumAlpha, hash: `${sumAlpha}:${acc}` };
        }
        const ctx = c.getContext("2d");
        if (!ctx) return { mode: "none", sumAlpha: 0, hash: "" };
        const sx = Math.floor(c.width * 0.35);
        const sy = Math.floor(c.height * 0.35);
        const sw = Math.max(1, Math.floor(c.width * 0.3));
        const sh = Math.max(1, Math.floor(c.height * 0.3));
        const data = ctx.getImageData(sx, sy, sw, sh).data;
        let sumAlpha = 0;
        let acc = 0;
        for (let i = 0; i < data.length; i += 64) {
          sumAlpha += data[i + 3] > 20 ? 1 : 0;
          acc = (acc * 31 + data[i] + data[i + 1] + data[i + 2]) >>> 0;
        }
        return { mode: "2d", sumAlpha, hash: `${sumAlpha}:${acc}` };
      });
    };

    await scrollToStoryProgress(0);
    await expect(canvas).toHaveClass(/opacity-100/, { timeout: 15000 });
    await expect(rippleStage).toHaveAttribute("data-ripple-mode", "webgl2");

    // (a) Zero overlay markers/SVGs/buttons exist over the tee
    await expect(canvasStage.locator("svg")).toHaveCount(0);
    await expect(canvasStage.locator("button")).toHaveCount(0);

    // Since frames.json currently has fit: "regular", "Fit and fabric" beat must be hidden
    await expect(section.getByTestId("story-chip-fit-fabric")).toHaveCount(0);

    // Baseline static pixels at 0°
    await expect(rippleStage).toHaveAttribute("data-ripple-active", "false");
    const baseline = await sampleStagePixels();
    expect(baseline.sumAlpha).toBeGreaterThan(200);

    // (d) Pointer moves OUTSIDE garmentBBox (x=0.05 < 0.2019) cause NO ripple change
    const box = (await rippleStage.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.04, box.y + box.height * 0.5);
    await page.mouse.move(box.x + box.width * 0.06, box.y + box.height * 0.65);
    await page.waitForTimeout(80);
    await expect(rippleStage).toHaveAttribute("data-ripple-active", "false");
    const afterOutside = await sampleStagePixels();
    expect(afterOutside.hash).toBe(baseline.hash);

    // (b) Moving pointer ACROSS tee center changes sampled canvas pixels vs baseline
    await page.mouse.move(box.x + box.width * 0.44, box.y + box.height * 0.42);
    await page.mouse.move(box.x + box.width * 0.56, box.y + box.height * 0.54, { steps: 6 });
    await expect(rippleStage).toHaveAttribute("data-ripple-active", "true", { timeout: 2000 });
    const midRipple = await sampleStagePixels();
    expect(midRipple.hash).not.toBe(baseline.hash);

    // (c) After pointer stops, surface settles and pixels return to exact baseline within 3s & loop stops
    await expect(rippleStage).toHaveAttribute("data-ripple-active", "false", { timeout: 3500 });
    const settled = await sampleStagePixels();
    expect(settled.hash).toBe(baseline.hash);

    // (g) Existing invisible-tee pixel-sample test across every active beat + p=1 -> frame 0
    for (const deg of [20, 90, 170, 310, 360]) {
      await scrollToStoryProgress(deg / 360);
      await expect(canvas).toBeVisible();
      const s = await sampleStagePixels();
      expect(s.sumAlpha).toBeGreaterThan(150);
    }

    await expect(canvas).toHaveAttribute("data-frame", "0", { timeout: 4500 });
    const studioLink = section.getByRole("link", { name: /Open Custom Studio/i });
    await expect(section.getByTestId("story-caption-cta")).toContainText(
      "Choose a zone in the studio and preview your artwork on the tee."
    );
    await expect(studioLink).toHaveAttribute(
      "href",
      "/customize?zone=01&garment=oversized-tee&colour=black"
    );

    expect(consoleErrors).toEqual([]);
  });

  test("(e, f) disables ripple cleanly under prefers-reduced-motion and renders tee cleanly when WebGL2 is unavailable", async ({
    browser,
  }) => {
    // (e) prefers-reduced-motion disables wave simulation cleanly
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      });
      const page = await ctx.newPage();
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const section = page.locator("#know-your-print");
      await section.scrollIntoViewIfNeeded();

      const rippleStage = section.getByTestId("ripple-stage");
      const canvas = section.getByTestId("print-story-canvas");
      await expect(canvas).toHaveClass(/opacity-100/, { timeout: 15000 });
      await expect(rippleStage).toHaveAttribute("data-ripple-mode", "2d");

      const box = (await rippleStage.boundingBox())!;
      const before = await page.evaluate(() =>
        (document.querySelector('[data-testid="print-story-canvas"]') as HTMLCanvasElement).toDataURL()
      );
      await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45);
      await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.55, { steps: 5 });
      await page.waitForTimeout(150);
      const after = await page.evaluate(() =>
        (document.querySelector('[data-testid="print-story-canvas"]') as HTMLCanvasElement).toDataURL()
      );
      expect(after).toBe(before);
      await ctx.close();
    }

    // (f) WebGL2 unavailable falls back cleanly to 2D canvas and still draws visible tee
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const consoleErrors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });

      await page.addInitScript(() => {
        const origGetContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          type: string,
          ...args: unknown[]
        ) {
          if (type === "webgl2" || type === "webgl") return null;
          return origGetContext.apply(this, [type, ...(args as [])] as never);
        } as typeof HTMLCanvasElement.prototype.getContext;
      });

      await page.goto("/", { waitUntil: "domcontentloaded" });
      const section = page.locator("#know-your-print");
      await section.scrollIntoViewIfNeeded();

      const rippleStage = section.getByTestId("ripple-stage");
      const canvas = section.getByTestId("print-story-canvas");
      await expect(canvas).toHaveClass(/opacity-100/, { timeout: 15000 });
      await expect(rippleStage).toHaveAttribute("data-ripple-mode", "2d");

      const nonEmpty = await page.evaluate(() => {
        const c = document.querySelector('[data-testid="print-story-canvas"]') as HTMLCanvasElement;
        const context = c.getContext("2d")!;
        const data = context.getImageData(
          Math.floor(c.width * 0.35),
          Math.floor(c.height * 0.35),
          Math.floor(c.width * 0.3),
          Math.floor(c.height * 0.3)
        ).data;
        let alphaCount = 0;
        for (let i = 3; i < data.length; i += 64) {
          if (data[i] > 20) alphaCount++;
        }
        return alphaCount;
      });
      expect(nonEmpty).toBeGreaterThan(200);
      expect(consoleErrors).toEqual([]);
      await ctx.close();
    }
  });
});
