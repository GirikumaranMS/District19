import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncClerkUserToPrisma } from "@/lib/auth/clerk";
import { AccountShell } from "@/components/account/AccountShell";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const clerkUser = await syncClerkUserToPrisma().catch(() => null);
  const sessionUser = clerkUser ?? (await getActiveSessionUser());

  if (!sessionUser) {
    const pathname = headers().get("x-pathname") || "/account";
    redirect(`/login?redirect=${encodeURIComponent(pathname)}`);
  }

  return <AccountShell>{children}</AccountShell>;
}
