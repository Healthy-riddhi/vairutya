import { pageSeo } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { Sparkles, ChefHat, ArrowRight, CalendarDays, Clock, Tag } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getWorkshops } from "@/lib/content";

export const generateMetadata = () => pageSeo("workshops", "/workshops");

export default async function WorkshopsListPage() {
  const t = await getTranslations("Workshops");
  const workshops = await getWorkshops(await getLocale());

  return (
    <div className="mx-auto max-w-[860px] px-6 py-12 pb-20">
      <div className="mb-12">
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          VAIRUTYA
        </p>
        <h1 className="mb-4 font-serif text-[32px] font-normal leading-tight text-ink sm:text-[48px]">
          {t("title")}
        </h1>
        <div className="mb-5 h-0.5 w-12 bg-teal" />
        <p className="max-w-[540px] text-[15px] leading-relaxed text-ink-muted">
          {t("intro")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {workshops.map((w, idx) => {
          const Icon = /cook|nutrition|food/i.test(w.listTag) ? ChefHat : Sparkles;
          return (
            <Link
              key={w.slug}
              href={`/workshops/${w.slug}`}
              style={{ animationDelay: `${idx * 90}ms` }}
              className="q-opt-in group flex flex-col overflow-hidden rounded-sm border border-line/30 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.10)]"
            >
              {/* Cover photo: the workshop's banner, with its category on top and the icon as a badge */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone">
                <Image
                  src={w.heroImage}
                  alt={w.title}
                  fill
                  sizes="(min-width: 640px) 420px, 100vw"
                  priority={idx < 2}
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-teal shadow-sm">
                  {w.listTag}
                </span>
                <span className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-teal shadow-sm">
                  <Icon size={20} strokeWidth={1.75} />
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-6">
                <div className="flex-1">
                  <p className="mb-2 font-display text-lg font-bold leading-snug text-ink">{w.title}</p>
                  <p className="line-clamp-3 text-sm leading-relaxed text-ink-muted">{w.description}</p>
                </div>

                <div className="flex flex-col gap-1.5 text-[13px] text-ink-muted">
                  {w.schedule && (
                    <span className="flex items-start gap-2">
                      <CalendarDays size={15} strokeWidth={1.75} className="mt-px shrink-0 text-teal" />
                      {w.schedule}
                    </span>
                  )}
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {w.durationLabel && (
                      <span className="flex items-center gap-2">
                        <Clock size={15} strokeWidth={1.75} className="shrink-0 text-teal" />
                        {w.durationLabel}
                      </span>
                    )}
                    {w.priceLabel && (
                      <span className="flex items-center gap-2">
                        <Tag size={15} strokeWidth={1.75} className="shrink-0 text-teal" />
                        {w.priceLabel}
                      </span>
                    )}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-teal">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em]">{t("learnMore")}</span>
                  <ArrowRight size={16} strokeWidth={2} className="transition-transform duration-300 group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
