import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getActiveTechSession } from "@/lib/tech/auth";
import { TechShell } from "@/components/tech/TechShell";

export const metadata: Metadata = {
  title: "District19 Tech Monitor",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function TechLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get("x-pathname") || "";
  const isLoginPage = pathname === "/tech/login" || pathname.startsWith("/tech/login/");

  if (isLoginPage) {
    return <>{children}</>;
  }

  const { user, reason } = await getActiveTechSession();
  if (!user) {
    redirect(reason === "idle_timeout" ? "/tech/login?reason=idle_timeout" : "/tech/login");
  }

  return (
    <TechShell
      initialUser={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
        remainingRecoveryCodes: user.remainingRecoveryCodes,
        lastActiveAt: user.lastActiveAt.toISOString(),
        expiresAt: user.expiresAt.toISOString(),
      }}
    >
      {children}
    </TechShell>
  );
}
