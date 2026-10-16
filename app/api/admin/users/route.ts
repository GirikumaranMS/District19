import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/jwt";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/auth/jwt";

// Helper: Ensure the requesting user is a SUPER_ADMIN or ADMIN
async function verifyAdminAuth() {
  const cookieStore = cookies();
  const token = cookieStore.get("d19_token")?.value;
  if (!token) return null;
  const decoded = verifyToken(token);
  if (!decoded || (decoded.role !== "SUPER_ADMIN" && decoded.role !== "ADMIN")) {
    return null;
  }
  return decoded;
}

// GET: List all administrators and staff
export async function GET() {
  const admin = await verifyAdminAuth();
  if (!admin) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const adminUsers = await prisma.user.findMany({
      where: {
        role: { in: ["SUPER_ADMIN", "ADMIN", "STAFF"] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, users: adminUsers });
  } catch (error: any) {
    console.error("Failed to fetch admin users:", error);
    return NextResponse.json(
      { message: "Failed to fetch admin users" },
      { status: 500 }
    );
  }
}

// POST: Create a new admin user
export async function POST(req: Request) {
  const admin = await verifyAdminAuth();
  if (!admin) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { name, email, password, role = "ADMIN", phone } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      return NextResponse.json(
        { message: "A user with this email already exists" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);

    const newUser = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
        role: role === "SUPER_ADMIN" ? "SUPER_ADMIN" : role === "STAFF" ? "STAFF" : "ADMIN",
        phone: phone?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Admin user ${newUser.email} created successfully.`,
      user: newUser,
    });
  } catch (error: any) {
    console.error("Failed to create admin user:", error);
    return NextResponse.json(
      { message: "Failed to create admin user" },
      { status: 500 }
    );
  }
}

// PUT: Update admin user password or details
export async function PUT(req: Request) {
  const admin = await verifyAdminAuth();
  if (!admin) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const { userId, name, email, password, role } = await req.json();

    if (!userId) {
      return NextResponse.json(
        { message: "User ID is required" },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (email) updateData.email = email.toLowerCase().trim();
    if (role && ["SUPER_ADMIN", "ADMIN", "STAFF"].includes(role)) {
      updateData.role = role;
    }
    if (password && password.trim().length >= 6) {
      updateData.passwordHash = await hashPassword(password.trim());
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Admin user ${updatedUser.email} updated successfully.`,
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("Failed to update admin user:", error);
    return NextResponse.json(
      { message: "Failed to update admin user" },
      { status: 500 }
    );
  }
}
