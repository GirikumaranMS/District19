import React from "react";
import { redirect } from "next/navigation";
import { getActiveSessionUser } from "@/lib/auth/session-server";
import { syncSupabaseUserToPrisma } from "@/lib/auth/supabase";
import {
  getOrCreateUserWishlist,
  serializeWishlist,
} from "@/lib/db/cart-wishlist-serialize";
import { WishlistClient } from "@/components/wishlist/WishlistClient";

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const supabaseUser = await syncSupabaseUserToPrisma().catch(() => null);
  const sessionUser = supabaseUser ?? (await getActiveSessionUser().catch(() => null));

  if (!sessionUser) {
    redirect("/login?redirect=%2Fwishlist");
  }

  let initialItems: ReturnType<typeof serializeWishlist> = [];
  try {
    const wishlist = await getOrCreateUserWishlist(sessionUser.id);
    initialItems = JSON.parse(JSON.stringify(serializeWishlist(wishlist)));
  } catch (err) {
    console.error("[wishlist] Failed to load wishlist for user:", sessionUser.id, err);
    throw err;
  }

  return <WishlistClient initialItems={initialItems} />;
}
