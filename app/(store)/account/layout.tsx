import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { AccountShell } from "@/components/account/AccountShell";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const sessionUser = await getActiveSessionUser();
  if (!sessionUser) {
    const pathname = headers().get("x-pathname") || "/account";
    redirect(`/login?redirect=${encodeURIComponent(pathname)}`);
  }

  return <AccountShell>{children}</AccountShell>;
}
