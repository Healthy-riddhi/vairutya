import { HeroCarousel, type HeroSlide } from "@/components/home/HeroCarousel";
import { PopularProducts } from "@/components/home/PopularProducts";
import { ExpertGuidance } from "@/components/home/ExpertGuidance";
import { UpcomingWorkshops } from "@/components/home/UpcomingWorkshops";
import { ExpertInsights } from "@/components/home/ExpertInsights";
import { NewsletterLargeForm } from "@/components/ui/NewsletterLargeForm";
import { strapiGet, mediaUrl, type StrapiMedia } from "@/lib/strapi";
import { getLocale, getTranslations } from "next-intl/server";
import { seo } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-url";
import { getBusinessDetails } from "@/lib/business";
import { JsonLd } from "@/components/seo/JsonLd";

type CmsSlide = {
  image?: StrapiMedia | null;
  mobileImage?: StrapiMedia | null;
  alt?: string | null;
  headline?: string | null;
  subtext?: string | null;
  buttonLabel?: string | null;
  buttonLink?: string | null;
  visible?: boolean | null;
};

/** Slides from Strapi, in the order set in the admin. Empty list = the carousel uses its built-in defaults. */
async function getHeroSlides(): Promise<HeroSlide[]> {
  try {
    const res = await strapiGet<{ data?: { slides?: CmsSlide[] } | null }>(
      "home-hero",
      "populate[slides][populate][image]=true&populate[slides][populate][mobileImage]=true"
    );
    const out: HeroSlide[] = [];
    for (const s of res.data?.slides ?? []) {
      const image = mediaUrl(s.image);
      if (!image || s.visible === false) continue;
      out.push({
        image,
        mobileImage: mediaUrl(s.mobileImage) || undefined,
        alt: s.alt || s.image?.alternativeText || "Vairutya",
        headline: s.headline || undefined,
        subtext: s.subtext || undefined,
        buttonLabel: s.buttonLabel || undefined,
        buttonLink: s.buttonLink || undefined,
      });
    }
    return out;
  } catch (err) {
    console.error("[home] hero slides unavailable, using defaults:", err);
    return [];
  }
}

export async function generateMetadata() {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: "Meta" });
  return seo({ locale, path: "", title: t("title"), description: t("description") });
}

export default async function HomePage() {
  const [slides, business] = await Promise.all([getHeroSlides(), getBusinessDetails()]);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Vairutya",
          url: SITE_URL,
          logo: `${SITE_URL}/icon.png`,
          email: business.email,
        }}
      />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "WebSite", name: "Vairutya", url: SITE_URL }} />
      <HeroCarousel slides={slides} />
      <PopularProducts />
      <ExpertGuidance />
      <UpcomingWorkshops />
      <ExpertInsights />
      <NewsletterLargeForm />
    </>
  );
}
