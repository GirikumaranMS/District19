import { prisma } from "../lib/db/prisma";

async function main() {
  await prisma.product.update({ where: { slug: "surya-x-scene" }, data: { createdAt: new Date("2026-11-20T12:00:00Z") } });
  await prisma.product.update({ where: { slug: "thalapathy-sambavam" }, data: { createdAt: new Date("2026-11-20T11:00:00Z") } });
  await prisma.product.update({ where: { slug: "rajini-x-jailer" }, data: { createdAt: new Date("2026-11-20T10:00:00Z") } });
  await prisma.product.update({ where: { slug: "vinayak-mahadev" }, data: { createdAt: new Date("2026-11-20T09:00:00Z") } });
  console.log("Product sort order updated!");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
