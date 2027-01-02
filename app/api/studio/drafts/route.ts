import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { validateCsrf } from "@/lib/security/csrf";
import { getActiveSessionUser } from "@/lib/auth/session-server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getActiveSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const drafts = await prisma.studioDraft.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ drafts });
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await getActiveSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const body = await req.json();
  const draftKey = String(body?.draftKey || "active_draft").slice(0, 80);
  const garmentSlug = String(body?.garmentSlug || "oversized-tee").slice(0, 80);
  const colorName = String(body?.colorName || "Black").slice(0, 40);
  const colorHex = /^#[0-9a-fA-F]{6}$/.test(String(body?.colorHex || ""))
    ? String(body.colorHex)
    : "#111111";
  const size = String(body?.size || "M").slice(0, 12);
  const designJson =
    typeof body?.designJson === "string"
      ? body.designJson.slice(0, 40000)
      : JSON.stringify(body?.designJson || {});
  const previewUrl =
    typeof body?.previewUrl === "string" && body.previewUrl.length <= 500000
      ? body.previewUrl
      : null;

  const draft = await prisma.studioDraft.upsert({
    where: { userId_draftKey: { userId: user.id, draftKey } },
    create: {
      userId: user.id,
      draftKey,
      garmentSlug,
      colorName,
      colorHex,
      size,
      designJson,
      previewUrl,
    },
    update: {
      garmentSlug,
      colorName,
      colorHex,
      size,
      designJson,
      ...(previewUrl !== null ? { previewUrl } : {}),
    },
  });

  return NextResponse.json({ draft });
}

export async function DELETE(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await getActiveSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const draftKey = searchParams.get("draftKey");
  if (!draftKey) {
    return NextResponse.json({ message: "draftKey is required" }, { status: 400 });
  }

  await prisma.studioDraft.deleteMany({
    where: { userId: user.id, draftKey },
  });

  return NextResponse.json({ deleted: true });
}

export async function PATCH(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const user = await getActiveSessionUser(req);
  if (!user) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const draftKey = typeof body?.draftKey === "string" ? body.draftKey.trim() : "";
  if (!draftKey) {
    return NextResponse.json({ message: "draftKey is required" }, { status: 400 });
  }

  const existing = await prisma.studioDraft.findUnique({
    where: { userId_draftKey: { userId: user.id, draftKey } },
  });
  if (!existing) {
    return NextResponse.json({ message: "Studio draft not found" }, { status: 404 });
  }

  const draft = await prisma.studioDraft.update({
    where: { userId_draftKey: { userId: user.id, draftKey } },
    data: {
      ...(typeof body.garmentSlug === "string" ? { garmentSlug: body.garmentSlug.slice(0, 80) } : {}),
      ...(typeof body.colorName === "string" ? { colorName: body.colorName.slice(0, 40) } : {}),
      ...(typeof body.size === "string" ? { size: body.size.slice(0, 12) } : {}),
      ...(typeof body.designJson === "string" ? { designJson: body.designJson.slice(0, 40000) } : {}),
    },
  });

  return NextResponse.json({ draft });
}
