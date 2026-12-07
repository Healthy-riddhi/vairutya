"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, RotateCcw } from "lucide-react";
import { pickResult, type Quiz, type QuizScore } from "@/lib/quiz/model";

// Last resort when neither the result nor the outcome has suggested products.
const DEFAULT_PRODUCTS = [
  { name: "Personalised consultation", description: "A 1-on-1 session that turns your result into a plan made for you.", buttonLabel: "Book now", link: "/consultation", highlighted: true },
  { name: "Shop the essentials", description: "Handcrafted tools and essentials rooted in Ayurveda.", buttonLabel: "Shop now", link: "/shop", highlighted: false },
  { name: "Join a workshop", description: "Guided, hands-on sessions rooted in Ayurveda and modern wellness.", buttonLabel: "Explore", link: "/workshops", highlighted: false },
].map((p) => ({ ...p, image: null as string | null }));

const FALLBACK_IMAGES = [
  "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&h=320&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=320&fit=crop&auto=format",
  "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=320&fit=crop&auto=format",
];

/** One line per bullet; "Label: text" gets a bold label. A single plain line is a paragraph. */
function Lines({ body }: { body: string }) {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  const labelled = (l: string) => /^[^:]{1,40}:\s+\S/.test(l);
  if (lines.length === 1 && !labelled(lines[0])) {
    return <p className="text-[15px] leading-relaxed text-ink">{lines[0]}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {lines.map((l, i) => {
        const m = /^([^:]{1,40}):\s+(.*)$/.exec(l);
        return (
          <li key={i} className="text-[15px] leading-relaxed text-ink">
            {m ? (
              <>
                <strong>{m[1]}:</strong> {m[2]}
              </>
            ) : (
              l
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** 0 → 1 over `ms`, eased out. Jumps straight to 1 when the person prefers reduced motion. */
function useReveal(ms = 900) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now() + 250; // let the card fade in first
    const tick = (now: number) => {
      const x = reduce ? 1 : Math.min(1, Math.max(0, (now - start) / ms));
      setP(1 - Math.pow(1 - x, 3));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ms]);
  return p;
}

/** Headlines often start with the outcome's emoji; it is shown big above the title instead, so drop it here. */
function splitLeadingEmoji(text: string): { emoji: string; rest: string } {
  const m = /^\s*((?:\p{Extended_Pictographic}\uFE0F?\u200D?)+)\s*/u.exec(text);
  return m ? { emoji: m[1], rest: text.slice(m[0].length) } : { emoji: "", rest: text };
}

const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, white)`;

export function QuizResults({ quiz, score, onRetake }: { quiz: Quiz; score: QuizScore; onRetake: () => void }) {
  const t = useTranslations("Quiz");
  const reveal = useReveal();
  const d = quiz.outcomes[score.winner];
  const result = pickResult(quiz, score);
  const products = result?.products.length ? result.products : d.products.length ? d.products : DEFAULT_PRODUCTS;

  const rawHeadline = result ? result.headline : `${quiz.resultTitle}: ${d.name}`;
  const { emoji: headlineEmoji, rest: headline } = splitLeadingEmoji(rawHeadline);
  const emoji = d.emoji || headlineEmoji;
  const tied = score.winners.length > 1;
  // Reveal order: hero first, then each block a beat later.
  const delay = (n: number) => ({ animationDelay: `${n * 120}ms` });

  return (
    <div className="w-full max-w-[760px]">
      {/* Hero: who you are, and the balance behind it */}
      <section className="q-in-fwd overflow-hidden rounded-3xl border border-line/60 bg-white shadow-[0_8px_32px_rgba(0,0,0,0.06)]">
        <div
          className="px-6 pb-8 pt-10 text-center sm:px-10"
          style={{ background: `linear-gradient(180deg, ${tint(d.color, 16)} 0%, ${tint(d.color, 4)} 100%)` }}
        >
          {emoji && (
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-white text-[40px] shadow-[0_6px_20px_rgba(0,0,0,0.10)]">
              <span role="img" aria-hidden="true">{emoji}</span>
            </div>
          )}
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-muted">{quiz.resultTitle}</p>
          <h2 className="font-serif text-[32px] font-medium leading-tight text-ink sm:text-[40px]" style={{ color: d.color }}>
            {headline}
          </h2>
          {tied && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {score.winners.map((w) => (
                <span
                  key={w}
                  className="rounded-full px-3 py-1 text-[12px] font-semibold text-white"
                  style={{ backgroundColor: quiz.outcomes[w].color }}
                >
                  {quiz.outcomes[w].name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 pb-8 pt-7 sm:px-10">
          <p className="mb-4 font-display text-[15px] font-bold text-ink">{quiz.balanceTitle}</p>
          <div className="flex flex-col gap-3.5">
            {quiz.outcomes.map((o, i) => {
              const isWinner = score.winners.includes(i);
              return (
                <div key={o.name} className="flex items-center gap-3">
                  <span className={`w-16 shrink-0 text-[14px] ${isWinner ? "font-bold text-ink" : "text-ink-muted"}`}>{o.name}</span>
                  <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-stone">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${score.percents[i] * reveal}%`, backgroundColor: o.color }}
                    />
                  </div>
                  <span className={`w-11 shrink-0 text-right text-[14px] tabular-nums ${isWinner ? "font-bold text-ink" : "text-ink-muted"}`}>
                    {Math.round(score.percents[i] * reveal)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* What it means */}
      <section className="q-opt-in mt-6 rounded-3xl border border-line/60 bg-white p-6 sm:p-10" style={delay(2)}>
        <div className="mb-5 flex items-center gap-3">
          <span className="h-6 w-1 rounded-full" style={{ backgroundColor: d.color }} />
          <h3 className="font-display text-lg font-bold text-ink">{quiz.profileTitle}</h3>
        </div>

        {result ? (
          <>
            {result.description && (
              <div className="mb-6 flex flex-col gap-3">
                {result.description.split(/\n{2,}/).map((para, i) => (
                  <p key={i} className="text-[16px] leading-relaxed text-ink">
                    {para}
                  </p>
                ))}
              </div>
            )}
            {result.sections.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {result.sections.map((sec, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-line/50 p-5 sm:[&:last-child:nth-child(odd)]:col-span-2"
                    style={{ backgroundColor: tint(d.color, 5), borderTop: `3px solid ${d.color}` }}
                  >
                    {sec.heading && (
                      <p className="mb-2.5 text-[12px] font-bold uppercase tracking-[0.12em]" style={{ color: d.color }}>
                        {sec.heading}
                      </p>
                    )}
                    <Lines body={sec.body} />
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <p className="text-[16px] leading-relaxed text-ink">
              <strong>{d.headline}</strong>
              {d.description ? ` — ${d.description}` : ""}
            </p>
            {d.tips && (
              <p className="mt-4 rounded-2xl p-4 text-[15px] leading-relaxed text-ink-muted" style={{ backgroundColor: tint(d.color, 6) }}>
                🪔 {d.tips}
              </p>
            )}
          </>
        )}
      </section>

      {/* Next steps */}
      <section className="q-opt-in mt-10" style={delay(3)}>
        <h3 className="mb-5 text-center font-serif text-[28px] font-medium text-ink">{t("suggested")}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {products.map((p, i) => (
            <div
              key={`${p.name}-${i}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-line/60 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(0,0,0,0.10)]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone">
                <Image
                  src={p.image ?? FALLBACK_IMAGES[i % FALLBACK_IMAGES.length]}
                  alt={p.name}
                  fill
                  sizes="(min-width: 640px) 240px, 100vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <p className="font-display text-[15px] font-bold leading-snug text-ink">{p.name}</p>
                <p className="flex-1 text-[13px] leading-relaxed text-ink-muted">{p.description}</p>
                <Link
                  href={p.link}
                  className={`mt-2 block rounded-full border border-teal py-2.5 text-center text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${
                    p.highlighted ? "bg-teal text-white hover:opacity-90" : "bg-transparent text-teal hover:bg-teal hover:text-white"
                  }`}
                >
                  {p.buttonLabel}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      <p className="mx-auto mt-10 max-w-[520px] text-center text-xs leading-relaxed text-ink-muted">{t("disclaimer")}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink px-8 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-ink transition-colors hover:bg-ink hover:text-white"
        >
          <RotateCcw size={14} strokeWidth={2.25} />
          {t("retake")}
        </button>
        <Link
          href="/quiz"
          className="inline-flex items-center gap-2 rounded-full bg-teal px-8 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-90"
        >
          {t("moreQuizzes")}
          <ArrowRight size={14} strokeWidth={2.25} />
        </Link>
      </div>
    </div>
  );
}
