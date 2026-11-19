import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";

const targetDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\phase1";

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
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

    // Home
    await page.goto("http://localhost:3000", { waitUntil: "networkidle" });
    const homePath = path.join(targetDir, `home-${vp.name}.png`);
    await page.screenshot({ path: homePath, fullPage: false });
    console.log(`Captured: ${homePath}`);

    // Terms (showing Cancellation & Defects clause and returns removal)
    await page.goto("http://localhost:3000/terms", { waitUntil: "networkidle" });
    const termsPath = path.join(targetDir, `terms-${vp.name}.png`);
    await page.screenshot({ path: termsPath, fullPage: false });
    console.log(`Captured: ${termsPath}`);

    await page.close();
  }

  await browser.close();
  console.log("All screenshots captured successfully.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
