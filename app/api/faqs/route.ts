import { NextResponse } from "next/server";
import { getActiveFaqs } from "@/lib/cms/content-service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const homeOnly = searchParams.get("home") === "1" || searchParams.get("home") === "true";
    const faqs = await getActiveFaqs(homeOnly);
    return NextResponse.json(
      { success: true, faqs },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (error) {
    console.error("Failed to fetch FAQs:", error);
    return NextResponse.json({ success: false, faqs: [] }, { status: 500 });
  }
}
