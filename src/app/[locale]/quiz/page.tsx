import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { HelpCircle, Accessibility, Smile, Heart, Leaf, Sparkles, ArrowRight } from "lucide-react";
import { getQuizzes } from "@/lib/quiz/cms";
import { seo } from "@/lib/seo";
import type { Quiz } from "@/lib/quiz/model";

const ICONS = { help: HelpCircle, body: Accessibility, skin: Smile, heart: Heart, leaf: Leaf, sparkles: Sparkles } as const;

export async function generateMetadata() {
  const locale = await getLocale();
  const t = await getTranslations("Quiz");
  const s = await getTranslations({ locale, namespace: "Seo" });
  return seo({ locale, path: "/quiz", title: t("metaTitle"), description: s("quizzes.description") });
}

export default async function QuizListPage() {
  const t = await getTranslations("Quiz");
  let quizzes: Quiz[] = [];
  try {
    quizzes = await getQuizzes(await getLocale());
  } catch (err) {
    console.error("[quiz] could not load quizzes:", err);
  }

  return (
    <div className="mx-auto max-w-[860px] px-6 py-12 pb-20">
      <div className="mb-12">
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">VAIRUTYA</p>
        <h1 className="mb-4 font-serif text-[32px] font-normal leading-tight text-ink sm:text-[48px]">{t("listTitle")}</h1>
        <div className="mb-5 h-0.5 w-12 bg-teal" />
        <p className="max-w-[540px] text-[15px] leading-relaxed text-ink-muted">{t("listIntro")}</p>
      </div>

      {quizzes.length === 0 ? (
        <p className="text-center text-ink-muted">{t("empty")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {quizzes.map((q, idx) => {
            const Icon = ICONS[q.icon as keyof typeof ICONS] ?? HelpCircle;
            const minutes = Math.max(1, Math.round(q.questions.length / 4));
            return (
              <Link
                key={q.slug}
                href={`/quiz/${q.slug}`}
                className="group flex flex-col overflow-hidden rounded-sm border border-line/30 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_32px_rgba(0,0,0,0.10)]"
              >
                {/* Cover photo; until one is uploaded in Strapi, a soft panel with the quiz icon */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone">
                  {q.image ? (
                    <>
                      <Image
                        src={q.image}
                        alt={q.title}
                        fill
                        sizes="(min-width: 640px) 420px, 100vw"
                        priority={idx < 2}
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
                    </>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone via-cream to-stone">
                      <Icon size={64} strokeWidth={1.25} className="text-teal/35 transition-transform duration-500 group-hover:scale-110" />
                    </div>
                  )}
                  <span className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-teal shadow-sm">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-3 p-6">
                  <div className="flex-1">
                    <p className="mb-2 font-display text-lg font-bold text-ink">{q.title}</p>
                    <p className="text-sm leading-relaxed text-ink-muted">{q.description}</p>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[12px] text-ink-muted">{t("questionsMeta", { n: q.questions.length, m: minutes })}</span>
                    <span className="flex items-center gap-1.5 text-teal">
                      <span className="text-xs font-semibold uppercase tracking-[0.08em]">{t("start")}</span>
                      <ArrowRight size={16} strokeWidth={2} className="transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
