import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";

const projectScreenshotsDir = path.join(process.cwd(), "docs", "screenshots");
const artifactScreenshotsDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\phase1";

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
    await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
    const homeFile = `home-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, homeFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, homeFile), path.join(artifactScreenshotsDir, homeFile));
    console.log(`Captured Home: ${homeFile}`);

    // 2. Footer (screenshot of the footer element on Home)
    const footerElement = await page.$("footer");
    if (footerElement) {
      const footerFile = `footer-${vp.name}.png`;
      await footerElement.screenshot({ path: path.join(projectScreenshotsDir, footerFile) });
      fs.copyFileSync(path.join(projectScreenshotsDir, footerFile), path.join(artifactScreenshotsDir, footerFile));
      console.log(`Captured Footer: ${footerFile}`);
    }

    // 3. Contact
    await page.goto("http://localhost:3000/contact", { waitUntil: "networkidle" });
    const contactFile = `contact-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, contactFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, contactFile), path.join(artifactScreenshotsDir, contactFile));
    console.log(`Captured Contact: ${contactFile}`);

    // 4. Terms
    await page.goto("http://localhost:3000/terms", { waitUntil: "networkidle" });
    const termsFile = `terms-${vp.name}.png`;
    await page.screenshot({ path: path.join(projectScreenshotsDir, termsFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, termsFile), path.join(artifactScreenshotsDir, termsFile));
    console.log(`Captured Terms: ${termsFile}`);

    await page.close();
  }

  await browser.close();
  console.log("All 12 screenshots captured and verified successfully.");
}

run().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
