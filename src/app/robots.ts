import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

// Pages that only make sense for one signed-in person or one order: no reason for Google to list them.
const PRIVATE = [
  "/api/",
  "/account",
  "/cart",
  "/checkout",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/consultation/confirmed",
  "/consultation/pay",
  "/workshop-registration",
  "/newsletter/confirmed",
];

export default function robots(): MetadataRoute.Robots {
  return {
    // Everything else, including the icon files and Next's scripts and styles, stays open to crawlers
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE.flatMap((p) => [p, `/fr${p}`]) }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
