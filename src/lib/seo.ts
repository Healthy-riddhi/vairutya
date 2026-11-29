import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { SITE_URL, pageUrl } from "@/lib/site-url";

type Locale = "en" | "fr";
const asLocale = (l: string): Locale => (l === "fr" ? "fr" : "en");

/** Shown in link previews when a page has no picture of its own. */
export const DEFAULT_OG_IMAGE = `${SITE_URL}/icon.png`;

/** Keeps a description a sensible length for Google (about 160 characters), cutting at a word. */
export function clip(text: string | undefined, max = 160): string | undefined {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

type Options = {
  locale: string;
  /** The page's path without the language, e.g. "/shop/tongue-scraper" ("" for the home page). */
  path: string;
  title: string;
  description?: string;
  /** A full address. Falls back to the Vairutya logo. */
  image?: string;
  type?: "website" | "article";
  /** The languages this page really exists in. Defaults to both. Only pages in two languages get hreflang links. */
  languages?: Locale[];
};

/**
 * Everything Google and social apps read about a page: title, description, its one canonical address,
 * the English/French versions of it (hreflang), and the preview card for Facebook, WhatsApp, X and so on.
 */
export function seo({ locale, path, title, description, image, type = "website", languages = ["en", "fr"] }: Options): Metadata {
  const l = asLocale(locale);
  const url = pageUrl(l, path);
  const picture = image || DEFAULT_OG_IMAGE;
  const desc = clip(description);
  return {
    title,
    description: desc,
    alternates: {
      canonical: url,
      ...(languages.length > 1
        ? { languages: { en: pageUrl("en", path), fr: pageUrl("fr", path), "x-default": pageUrl("en", path) } }
        : {}),
    },
    openGraph: {
      type,
      url,
      siteName: "Vairutya",
      title,
      description: desc,
      locale: l === "fr" ? "fr_FR" : "en_IN",
      images: [{ url: picture }],
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description: desc, images: [picture] },
  };
}

/** For the fixed pages: the title and description come from the "Seo" texts in the messages files. */
export async function pageSeo(key: string, path: string, opts: { languages?: Locale[] } = {}): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: "Seo" });
  return seo({ locale, path, title: `${t(`${key}.title`)} — Vairutya`, description: t(`${key}.description`), ...opts });
}
