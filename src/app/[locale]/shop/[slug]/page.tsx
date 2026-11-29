import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ProductDetailClient } from "./ProductDetailClient";
import { getProductBySlug } from "@/lib/products";
import { seo } from "@/lib/seo";
import { pageUrl } from "@/lib/site-url";
import { JsonLd } from "@/components/seo/JsonLd";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const item = await getProductBySlug(slug, locale);
  if (!item) return {};
  // A French page only exists for products priced in euros, so only then are the two versions linked
  const inFrench = locale === "fr" || Boolean(await getProductBySlug(slug, "fr").catch(() => undefined));
  return seo({
    locale,
    path: `/shop/${slug}`,
    title: item.product.seoTitle ?? `${item.product.name} — Vairutya`,
    description: item.product.seoDescription ?? item.product.description,
    image: item.product.image,
    languages: inFrench ? ["en", "fr"] : [locale === "fr" ? "fr" : "en"],
  });
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const locale = await getLocale();
  const item = await getProductBySlug(slug, locale);
  if (!item) notFound();
  const { product } = item;
  const url = pageUrl(locale === "fr" ? "fr" : "en", `/shop/${slug}`);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.seoDescription ?? product.description,
          image: [product.image, ...(product.gallery ?? [])],
          brand: { "@type": "Brand", name: product.brand || "Vairutya" },
          url,
          offers: { "@type": "Offer", url, price: product.price, priceCurrency: product.currency, availability: "https://schema.org/InStock" },
        }}
      />
      <ProductDetailClient product={product} details={item.details} />
    </>
  );
}
