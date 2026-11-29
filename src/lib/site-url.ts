/**
 * The public address of the site, without a trailing slash. Set SITE_URL in the server's environment
 * (for example https://vairutya.com). A leftover localhost value is ignored so the sitemap never points at it.
 */
const fromEnv = (process.env.SITE_URL ?? "").trim().replace(/\/+$/, "");
export const SITE_URL = fromEnv && !/localhost|127\.0\.0\.1/.test(fromEnv) ? fromEnv : "https://vairutya.com";

/** Full address of a page in a language. English has no prefix; French lives under /fr. */
export const pageUrl = (locale: "en" | "fr", path = "") => `${SITE_URL}${locale === "fr" ? "/fr" : ""}${path}`;
