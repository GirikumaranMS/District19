import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";

const projectScreenshotsDir = path.join(process.cwd(), "docs", "screenshots", "phase3");
const artifactScreenshotsDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\phase3";

for (const dir of [projectScreenshotsDir, artifactScreenshotsDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function run() {
  const browser = await chromium.launch();
  const context = await browser.newContext();

  const viewports = [
    { name: "375px", width: 375, height: 812 },
    { name: "768px", width: 768, height: 1024 },
    { name: "1440px", width: 1440, height: 900 },
  ];

  for (const vp of viewports) {
    const page = await context.newPage();
    await page.setViewportSize({ width: vp.width, height: vp.height });

    // 1. Home
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const homeFile = `home-phase3-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, homeFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, homeFile), path.join(artifactScreenshotsDir, homeFile));
    console.log(`Captured Home: ${homeFile}`);

    // 2. Placements Section on Home
    const placementsEl = await page.$("#placements");
    if (placementsEl) {
      await placementsEl.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      const placementsFile = `placements-phase3-${vp.name}.png`;
      await page.screenshot({ path: path.join(projectScreenshotsDir, placementsFile), fullPage: false });
      fs.copyFileSync(path.join(projectScreenshotsDir, placementsFile), path.join(artifactScreenshotsDir, placementsFile));
      console.log(`Captured Placements: ${placementsFile}`);
    }

    // 3. Customize Page
    await page.goto("http://localhost:3000/customize", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const custFile = `customize-phase3-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, custFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, custFile), path.join(artifactScreenshotsDir, custFile));
    console.log(`Captured Customize: ${custFile}`);

    // 4. Login Page
    await page.goto("http://localhost:3000/login", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const loginFile = `login-phase3-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, loginFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, loginFile), path.join(artifactScreenshotsDir, loginFile));
    console.log(`Captured Login: ${loginFile}`);

    // 5. Empty Cart Page
    await page.goto("http://localhost:3000/cart", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);
    const cartFile = `cart-empty-phase3-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, cartFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, cartFile), path.join(artifactScreenshotsDir, cartFile));
    console.log(`Captured Empty Cart: ${cartFile}`);

    await page.close();
  }

  await browser.close();
  console.log("All 15 Phase 3 screenshots captured and copied successfully.");
}

run().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
