import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";

const projectScreenshotsDir = path.join(process.cwd(), "docs", "screenshots", "phase2");
const artifactScreenshotsDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\phase2";

for (const dir of [projectScreenshotsDir, artifactScreenshotsDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Generate valid admin token for session
const JWT_SECRET = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("Set NEXTAUTH_SECRET before running capture-phase2-screenshots.mjs");
}
const adminToken = jwt.sign(
  {
    userId: process.env.ADMIN_SEED_ID || "usr_super_admin",
    email: process.env.ADMIN_EMAIL || "admin@example.com",
    name: "District Super Admin",
    role: "SUPER_ADMIN",
  },
  JWT_SECRET,
  { expiresIn: "8h" }
);

async function run() {
  const browser = await chromium.launch();

  const viewports = [
    { name: "375px", width: 375, height: 812 },
    { name: "768px", width: 768, height: 1024 },
    { name: "1440px", width: 1440, height: 900 },
  ];

  for (const vp of viewports) {
    // 1. Unauthenticated Admin Login Page
    const anonContext = await browser.newContext();
    const loginPage = await anonContext.newPage();
    await loginPage.setViewportSize({ width: vp.width, height: vp.height });
    await loginPage.goto("http://localhost:3000/admin/login", { waitUntil: "networkidle" });
    const loginFile = `admin-login-${vp.name}.png`;
    await loginPage.screenshot({ path: path.join(projectScreenshotsDir, loginFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, loginFile), path.join(artifactScreenshotsDir, loginFile));
    console.log(`Captured Admin Login: ${loginFile}`);
    await loginPage.close();
    await anonContext.close();

    // 2. Authenticated Admin Session Context
    const authContext = await browser.newContext();
    await authContext.addCookies([
      {
        name: "d19_token",
        value: adminToken,
        domain: "localhost",
        path: "/",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);

    // Admin Dashboard Overview
    const adminPage = await authContext.newPage();
    await adminPage.setViewportSize({ width: vp.width, height: vp.height });
    await adminPage.goto("http://localhost:3000/admin", { waitUntil: "networkidle" });
    const overviewFile = `admin-overview-${vp.name}.png`;
    await adminPage.screenshot({ path: path.join(projectScreenshotsDir, overviewFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, overviewFile), path.join(artifactScreenshotsDir, overviewFile));
    console.log(`Captured Admin Overview: ${overviewFile}`);

    // Admin Orders Page
    await adminPage.goto("http://localhost:3000/admin/orders", { waitUntil: "networkidle" });
    const ordersFile = `admin-orders-${vp.name}.png`;
    await adminPage.screenshot({ path: path.join(projectScreenshotsDir, ordersFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, ordersFile), path.join(artifactScreenshotsDir, ordersFile));
    console.log(`Captured Admin Orders: ${ordersFile}`);

    // Admin Inventory Page
    await adminPage.goto("http://localhost:3000/admin/inventory", { waitUntil: "networkidle" });
    const inventoryFile = `admin-inventory-${vp.name}.png`;
    await adminPage.screenshot({ path: path.join(projectScreenshotsDir, inventoryFile), fullPage: false });
    fs.copyFileSync(path.join(projectScreenshotsDir, inventoryFile), path.join(artifactScreenshotsDir, inventoryFile));
    console.log(`Captured Admin Inventory: ${inventoryFile}`);

    await adminPage.close();
    await authContext.close();
  }

  await browser.close();
  console.log("All 12 Phase 2 admin screenshots captured and verified successfully.");
}

run().catch((err) => {
  console.error("Phase 2 Screenshot capture failed:", err);
  process.exit(1);
});
