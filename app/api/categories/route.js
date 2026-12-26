import { NextResponse } from "next/server";
import { getCategoryList } from "@/lib/server/catalogue";

/** GET /api/categories: the menu's categories and subcategories. Cached like /api/products. */
export async function GET() {
  try {
    return NextResponse.json(
      { categories: await getCategoryList() },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (error) {
    console.error("categories error:", error.message);
    return NextResponse.json(
      { error: "Categories are unavailable right now" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
