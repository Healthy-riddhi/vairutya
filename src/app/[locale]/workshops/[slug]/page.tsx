import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { WorkshopDetailClient } from "./WorkshopDetailClient";
import type { Metadata } from "next";
import { getWorkshopBySlug } from "@/lib/content";
import { seo } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const workshop = await getWorkshopBySlug(slug, locale);
  if (!workshop) return {};
  return seo({
    locale,
    path: `/workshops/${slug}`,
    title: `${workshop.title} — Vairutya`,
    description: workshop.description || workshop.about[0],
    image: workshop.heroImage,
  });
}

export default async function WorkshopDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workshop = await getWorkshopBySlug(slug, await getLocale());
  if (!workshop) notFound();
  return <WorkshopDetailClient workshop={workshop} />;
}
