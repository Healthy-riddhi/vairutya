import { getLocale, getTranslations } from "next-intl/server";
import { HelpCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/session";
import { listQuizResults } from "@/lib/quiz-history";
import { getQuizBySlug } from "@/lib/quiz/cms";
import { formatOrderDate } from "@/lib/order-status";

export const metadata = { title: "Vairutya" };
export const dynamic = "force-dynamic";

export default async function MyQuizzesPage() {
  const t = await getTranslations("MyQuizzes");
  const locale = await getLocale();
  const user = await requireUser("/account/quizzes");
  const results = await listQuizResults(user);

  // Show each quiz in the visitor's language when it still matches what was saved; otherwise the names saved with it
  const slugs = [...new Set(results.map((r) => r.quizSlug))];
  const quizzes = new Map(
    await Promise.all(slugs.map(async (s) => [s, await getQuizBySlug(s, locale).catch(() => undefined)] as const))
  );

  return (
    <div className="mx-auto max-w-[720px] px-6 py-10 pb-24">
      <Link href="/account" className="mb-5 inline-block text-sm text-ink-muted underline">{t("back")}</Link>
      <h1 className="mb-8 font-serif text-3xl font-medium text-ink">{t("title")}</h1>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-line/20 bg-white px-6 py-12 text-center">
          <HelpCircle size={30} strokeWidth={1.5} className="mx-auto mb-3 text-ink-muted" />
          <p className="mb-1 font-display text-base font-semibold text-ink">{t("empty")}</p>
          <p className="mb-5 text-sm text-ink-muted">{t("emptyText")}</p>
          <Link href="/quiz" className="btn-primary inline-block !rounded-full">{t("take")}</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {results.map((r) => {
            const quiz = quizzes.get(r.quizSlug);
            const live = quiz && quiz.outcomes.length === r.balance.length ? quiz : undefined;
            const names = live ? live.outcomes.map((o) => o.name) : r.outcomeNames;
            const colors = live?.outcomes.map((o) => o.color);
            const winners = r.winners.map((i) => names[i]).filter(Boolean);
            return (
              <div key={r.id} className="rounded-2xl border border-line/20 bg-white p-5">
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-ink">{quiz?.title ?? r.quizTitle}</p>
                    <p className="text-xs text-ink-muted">{formatOrderDate(r.createdAt, locale)}</p>
                  </div>
                  <Link href={`/quiz/${r.quizSlug}`} className="shrink-0 text-xs font-semibold text-teal underline">{t("retake")}</Link>
                </div>
                {winners.length > 0 && (
                  <p className="mb-3 font-display text-[15px] font-bold text-teal">
                    {t("result")}: {winners.join(" · ")}
                  </p>
                )}
                <div className="flex flex-col gap-2">
                  {r.balance.map((pct, i) =>
                    names[i] ? (
                      <div key={i} className="flex items-center gap-3 text-xs text-ink-muted">
                        <span className="w-20 shrink-0 truncate">{names[i]}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line/20">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: colors?.[i] ?? "#2f7d8c" }} />
                        </div>
                        <span className="w-9 shrink-0 text-right">{pct}%</span>
                      </div>
                    ) : null
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
