import type { MetadataRoute } from "next";
import { pageUrl } from "@/lib/site-url";
import { getAllProducts } from "@/lib/products";
import { getArticleCards, getRecipes, getWorkshops } from "@/lib/content";
import { getQuizzes } from "@/lib/quiz/cms";

// Rebuilt at most once an hour, so new products, articles and workshops appear without a redeploy
export const revalidate = 3600;

type Locale = "en" | "fr";
const LOCALES: Locale[] = ["en", "fr"];

// The pages that are always there
const STATIC_PATHS = [
  "",
  "/about",
  "/our-science",
  "/shop",
  "/workshops",
  "/consultation",
  "/quiz",
  "/blog",
  "/recipes",
  "/contact",
  "/careers",
  "/shipping",
  "/refund-policy",
  "/privacy",
  "/terms",
  "/cookies",
];

/** A list that can't be loaded (Strapi is down, say) simply leaves those pages out until the next rebuild. */
const slugs = async (load: () => Promise<string[]>): Promise<string[]> => {
  try {
    return await load();
  } catch {
    return [];
  }
};

/** One entry per language of a page, each pointing at all of its language versions (hreflang). */
function entries(path: string, locales: Locale[]): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(locales.map((l) => [l, pageUrl(l, path)]));
  return locales.map((l) => ({
    url: pageUrl(l, path),
    ...(locales.length > 1 ? { alternates: { languages } } : {}),
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // For each kind of page: which slugs exist in English and which also exist in French
  const kinds: [string, (l: Locale) => Promise<string[]>][] = [
    ["/shop", async (l) => (await getAllProducts(l)).map((p) => p.product.slug)],
    ["/blog", async (l) => (await getArticleCards(l)).map((a) => a.slug)],
    ["/recipes", async (l) => (await getRecipes(l)).map((r) => r.slug)],
    ["/workshops", async (l) => (await getWorkshops(l)).map((w) => w.slug)],
    ["/quiz", async (l) => (await getQuizzes(l)).map((q) => q.slug)],
  ];

  const dynamic = await Promise.all(
    kinds.map(async ([base, load]) => {
      const [en, fr] = await Promise.all(LOCALES.map((l) => slugs(() => load(l))));
      const inFrench = new Set(fr);
      return en.flatMap((slug) => entries(`${base}/${slug}`, inFrench.has(slug) ? LOCALES : ["en"]));
    })
  );

  return [...STATIC_PATHS.flatMap((p) => entries(p, LOCALES)), ...dynamic.flat()];
}
