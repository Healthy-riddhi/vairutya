import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { RecipeDetailClient } from "./RecipeDetailClient";
import type { Metadata } from "next";
import { getRecipeBySlug } from "@/lib/content";
import { seo } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const recipe = await getRecipeBySlug(slug, locale);
  if (!recipe) return {};
  return seo({ locale, path: `/recipes/${slug}`, title: `${recipe.title} — Vairutya`, description: recipe.description, image: recipe.image });
}

export default async function RecipeDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug, await getLocale());
  if (!recipe) notFound();
  return <RecipeDetailClient recipe={recipe} />;
}
