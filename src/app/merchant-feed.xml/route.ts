import { NextResponse } from "next/server";
import { readCachedFullPublicMarketplace } from "@/lib/marketplace";
import { buildMerchantFeedData } from "@/lib/merchant-feed";

export const revalidate = 300;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const wantJson = url.searchParams.get("format") === "json";

  try {
    const state = await readCachedFullPublicMarketplace();
    const feed = buildMerchantFeedData(state.shops, state.products);

    if (wantJson) {
      return NextResponse.json(
        {
          feedUrl: feed.feedUrl,
          generatedAt: feed.generatedAt,
          eligibleCount: feed.eligibleCount,
          excludedCount: feed.excludedCount,
          exclusionReasons: feed.exclusionReasons,
          policyNotes: [
            "Only active, approved, non-demo, non-expired shops with in-stock products, positive INR prices, and absolute HTTPS raster images are exported.",
            "Fresh perishable fish/meat listings may require Google Merchant Center Local Inventory / perishable food compliance review before running Shopping ads.",
          ],
          sampleItem: feed.eligible[0] || null,
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
          },
        }
      );
    }

    return new NextResponse(feed.xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    if (wantJson) {
      return NextResponse.json({ error: "Could not generate Merchant feed." }, { status: 500 });
    }
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>FissoFish Feed Unavailable</title></channel></rss>`,
      { status: 503, headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
  }
}
