import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";
import { prisma } from "../lib/db/prisma.ts";
import { signToken } from "../lib/auth/jwt.ts";

const targetDir = path.join(process.cwd(), "docs", "screenshots", "stepb");
const artifactDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\stepb";

for (const d of [targetDir, artifactDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

const viewports = [
  { name: "375px", width: 375, height: 812 },
  { name: "768px", width: 768, height: 1024 },
  { name: "1440px", width: 1440, height: 900 },
];

async function run() {
  const managerUser = await prisma.user.findFirst({ where: { role: "MANAGER" } });
  if (!managerUser) throw new Error("No manager user found");

  const token = signToken({
    userId: managerUser.id,
    email: managerUser.email,
    name: managerUser.name,
    role: "MANAGER",
    tokenVersion: managerUser.tokenVersion,
  });

  const browser = await chromium.launch();

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    await context.addCookies([
      {
        name: "d19_token",
        value: token,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    const page = await context.newPage();

    // 1. Customize Studio
    await page.goto("http://localhost:3000/customize", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const customizeFile = `customize-stepb-${vp.name}.png`;
    await page.screenshot({ path: path.join(targetDir, customizeFile), fullPage: true });
    fs.copyFileSync(path.join(targetDir, customizeFile), path.join(artifactDir, customizeFile));
    console.log(`Captured: ${customizeFile}`);

    // 2. Admin Inventory
    await page.goto("http://localhost:3000/admin/inventory", { waitUntil: "networkidle" });
    await page.waitForTimeout(1500);
    const inventoryFile = `admin-inventory-stepb-${vp.name}.png`;
    await page.screenshot({ path: path.join(targetDir, inventoryFile), fullPage: true });
    fs.copyFileSync(path.join(targetDir, inventoryFile), path.join(artifactDir, inventoryFile));
    console.log(`Captured: ${inventoryFile}`);

    // 3. Shipping Policy
    await page.goto("http://localhost:3000/shipping-policy", { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    const shippingFile = `shipping-policy-stepb-${vp.name}.png`;
    await page.screenshot({ path: path.join(targetDir, shippingFile), fullPage: true });
    fs.copyFileSync(path.join(targetDir, shippingFile), path.join(artifactDir, shippingFile));
    console.log(`Captured: ${shippingFile}`);

    await context.close();
  }

  await browser.close();
  await prisma.$disconnect();
  console.log("All Step B screenshots captured successfully!");
}

run().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});
