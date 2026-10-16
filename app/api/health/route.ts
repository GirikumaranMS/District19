import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const startTime = Date.now();
  let dbStatus = "healthy";

  try {
    // Quick probe to verify database connectivity
    await prisma.$queryRaw`SELECT 1`;
  } catch (err: any) {
    dbStatus = "unhealthy";
    console.error("Healthcheck DB probe failure:", err.message);
  }

  const responseTimeMs = Date.now() - startTime;
  const isHealthy = dbStatus === "healthy";

  return NextResponse.json(
    {
      status: isHealthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      responseTimeMs,
      services: {
        web: "up",
        database: dbStatus,
      },
      environment: process.env.NODE_ENV || "development",
      version: process.env.npm_package_version || "1.0.0",
    },
    { status: isHealthy ? 200 : 503 }
  );
}
