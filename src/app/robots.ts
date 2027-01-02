import type { MetadataRoute } from "next";
import { LIVE_SITE_URL } from "@/lib/marketplace-types";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/shop/",
          "/s/",
          "/category/",
          "/coimbatore/",
          "/product/",
          "/merchant-feed.xml",
          "/get-apps",
          "/about",
          "/contact",
          "/pricing",
          "/platform",
          "/solutions",
          "/partner-with-us",
          "/offers",
          "/help",
          "/our-story",
          "/our-platform",
          "/business",
          "/careers",
          "/news",
          "/press",
        ],
        disallow: [
          "/api/",
          "/admin",
          "/partner",
          "/owner",
          "/dashboard",
          "/shop-admin",
          "/track/",
          "/bill/",
          "/cart",
          "/checkout",
          "/account",
          "/orders",
          "/wishlist",
          "/subscriptions",
          "/login",
          "/register",
          "/ref/",
          "/delivery",
          "/business/investor-information",
        ],
      },
    ],
    sitemap: `${LIVE_SITE_URL}/sitemap.xml`,
    host: LIVE_SITE_URL,
  };
}
