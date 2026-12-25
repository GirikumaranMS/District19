import { chromium } from "@playwright/test";
import fs from "fs";
import path from "path";
import { prisma } from "../lib/db/prisma";
import { signToken } from "../lib/auth/jwt";

const targetDir = path.join(process.cwd(), "docs", "screenshots", "phase3");
const artifactDir = "C:\\Users\\girim\\.gemini\\antigravity\\brain\\14d2a555-e199-4e5e-a25d-45b3521dd46b\\screenshots\\phase3";

for (const d of [targetDir, artifactDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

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
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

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
  await page.goto("http://localhost:3000/admin/cms", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);

  const filename = "admin-cms-hero-1440px.png";
  await page.screenshot({ path: path.join(targetDir, filename), fullPage: true });
  fs.copyFileSync(path.join(targetDir, filename), path.join(artifactDir, filename));
  console.log(`Captured Admin CMS: ${filename}`);

  await browser.close();
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error("Capture failed:", err);
  process.exit(1);
});
