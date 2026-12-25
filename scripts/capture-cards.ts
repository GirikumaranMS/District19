import { chromium } from "playwright";
import fs from "fs";
import path from "path";

async function main() {
  const browser = await chromium.launch();
  const dir = path.resolve("public/screenshots/cards");
  fs.mkdirSync(dir, { recursive: true });

  const viewports = [
    { name: "375px", width: 375, height: 812 },
    { name: "768px", width: 768, height: 1024 },
    { name: "1440px", width: 1440, height: 900 },
  ];

  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1000);
    
    // Scroll down to latest drop section
    const drop = page.locator("#latest-drop");
    if (await drop.count() > 0) {
      await drop.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await drop.screenshot({ path: path.join(dir, `latest-drop-${vp.name}.png`) });
      console.log(`Saved latest-drop-${vp.name}.png`);
    }

    await page.close();
  }

  await browser.close();
}

main().catch(console.error);
