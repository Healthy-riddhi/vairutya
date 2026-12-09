"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, RotateCcw, Share2 } from "lucide-react";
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

/** 0 → 1 over `ms`, eased out, starting when `active` turns true. Jumps straight to 1 when the person prefers reduced motion. */
function useReveal(active: boolean, ms = 1000) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!active) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now() + 200; // let the card fade in first
    const tick = (now: number) => {
      const x = reduce ? 1 : Math.min(1, Math.max(0, (now - start) / ms));
      setP(1 - Math.pow(1 - x, 3));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, ms]);
  return p;
}

/** Headlines often start with the outcome's emoji; it is shown big above the title instead, so drop it here. */
function splitLeadingEmoji(text: string): { emoji: string; rest: string } {
  const m = /^\s*((?:\p{Extended_Pictographic}\uFE0F?\u200D?)+)\s*/u.exec(text);
  return m ? { emoji: m[1], rest: text.slice(m[0].length) } : { emoji: "", rest: text };
}

const tint = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, white)`;

/** A one-off burst from the middle of the emoji badge, in the quiz's own colours. Static (and invisible) without motion. */
function Confetti({ colors }: { colors: string[] }) {
  const palette = [...colors, "#D9B26A", "#FFFFFF"];
  return (
    <div className="pointer-events-none absolute left-1/2 top-10 h-0 w-0" aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
        const dist = 110 + ((i * 37) % 90);
        const style = {
          "--dx": `${Math.cos(angle) * dist}px`,
          "--dy": `${Math.sin(angle) * dist + 70}px`,
          "--rot": `${(i * 53) % 360 - 180}deg`,
          backgroundColor: palette[i % palette.length],
          animationDelay: `${(i % 5) * 30}ms`,
          width: i % 2 ? 8 : 6,
          height: i % 2 ? 5 : 10,
        } as React.CSSProperties;
        return <span key={i} className="q-confetti-bit absolute rounded-[1px]" style={style} />;
      })}
    </div>
  );
}

const R = 80;
const CIRC = 2 * Math.PI * R;

/** The balance as a donut. Hover, tap or tab to a slice (or use the list beside it) to see what that type means. */
function Donut({
  quiz,
  percents,
  sel,
  onSelect,
  reveal,
}: {
  quiz: Quiz;
  percents: number[];
  sel: number;
  onSelect: (i: number) => void;
  reveal: number;
}) {
  const total = percents.reduce((a, b) => a + b, 0) || 1;
  const live = percents.map((pct, i) => ({ pct, i })).filter((x) => x.pct > 0);
  const gap = live.length > 1 ? 3 : 0;
  const before = live.map((_, k) => live.slice(0, k).reduce((sum, x) => sum + x.pct, 0)); // percent already used before each slice
  const o = quiz.outcomes[sel];

  return (
    <div className="relative mx-auto h-[220px] w-[220px] shrink-0">
      <svg viewBox="0 0 200 200" className="h-full w-full" role="group" aria-label={quiz.balanceTitle}>
        <circle cx="100" cy="100" r={R} fill="none" strokeWidth="24" className="stroke-stone" />
        {live.map(({ pct, i }, k) => {
          const start = (before[k] / total) * CIRC;
          const full = (pct / total) * CIRC;
          const len = Math.max(0, (full - gap) * reveal);
          const active = sel === i;
          return (
            <circle
              key={i}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke={quiz.outcomes[i].color}
              strokeWidth={active ? 31 : 24}
              strokeDasharray={`${len} ${CIRC - len}`}
              strokeDashoffset={-(start + gap / 2)}
              transform="rotate(-90 100 100)"
              opacity={active ? 1 : 0.45}
              role="button"
              tabIndex={0}
              aria-label={`${quiz.outcomes[i].name} ${pct}%`}
              aria-pressed={active}
              onMouseEnter={() => onSelect(i)}
              onFocus={() => onSelect(i)}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(i);
                }
              }}
              style={{ transition: "stroke-width 200ms, opacity 200ms", cursor: "pointer", outline: "none" }}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span key={sel} className="q-opt-in font-serif text-[44px] font-medium leading-none tabular-nums" style={{ color: o.color }}>
          {Math.round(percents[sel] * reveal)}%
        </span>
        <span className="mt-1.5 text-[13px] font-semibold text-ink">{o.name}</span>
      </div>
    </div>
  );
}

/** Switch between the parts of the profile. Arrow keys move along the tabs, like any tab bar. */
function Tabs({ tabs, color }: { tabs: { id: string; label: string; node: ReactNode }[]; color: string }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  if (tabs.length === 0) return null;
  const current = tabs[Math.min(active, tabs.length - 1)];

  function onKey(e: React.KeyboardEvent) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = (active + d + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <div>
      {tabs.length > 1 && (
        <div role="tablist" onKeyDown={onKey} className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map((tab, i) => {
            const on = tab.id === current.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                role="tab"
                type="button"
                id={`qtab-${tab.id}`}
                aria-selected={on}
                aria-controls={`qpanel-${tab.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(i)}
                className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors duration-200 ${
                  on ? "text-white" : "border-line bg-white text-ink-muted hover:text-ink"
                }`}
                style={on ? { backgroundColor: color, borderColor: color } : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
      <div key={current.id} role="tabpanel" id={`qpanel-${current.id}`} aria-labelledby={`qtab-${current.id}`} className="q-opt-in">
        {current.node}
      </div>
    </div>
  );
}

export function QuizResults({ quiz, score, onRetake }: { quiz: Quiz; score: QuizScore; onRetake: () => void }) {
  const t = useTranslations("Quiz");
  const [stage, setStage] = useState<"reading" | "done">("reading");
  const reveal = useReveal(stage === "done");
  const [sel, setSel] = useState(score.winner);
  const [copied, setCopied] = useState(false);

  // A short "reading your answers" beat before the result, so it feels worked out rather than dumped.
  // Tap to skip it; people who prefer reduced motion do not see it at all.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => setStage("done"), reduce ? 0 : 1500);
    return () => clearTimeout(id);
  }, []);

  const d = quiz.outcomes[score.winner];
  const result = pickResult(quiz, score);
  const products = result?.products.length ? result.products : d.products.length ? d.products : DEFAULT_PRODUCTS;
  const rawHeadline = result ? result.headline : `${quiz.resultTitle}: ${d.name}`;
  const { emoji: headlineEmoji, rest: headline } = splitLeadingEmoji(rawHeadline);
  const emoji = d.emoji || headlineEmoji;
  const tied = score.winners.length > 1;
  const delay = (n: number) => ({ animationDelay: `${n * 120}ms` });
  const picked = quiz.outcomes[sel];
  const pickedHeadline = splitLeadingEmoji(picked.headline).rest;

  async function share() {
    const text = t("shareText", { name: d.name, quiz: quiz.title });
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: quiz.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Closing the share sheet counts as an error; there is nothing to report.
    }
  }

  if (stage === "reading") {
    return (
      <button
        type="button"
        onClick={() => setStage("done")}
        aria-live="polite"
        className="flex min-h-[340px] w-full max-w-[760px] cursor-pointer flex-col items-center justify-center gap-8"
      >
        <div className="relative h-24 w-24">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="q-pulse absolute rounded-full border border-teal/50"
              style={{ inset: i * 14, animationDelay: `${i * 220}ms`, backgroundColor: tint(d.color, 6 + i * 6) }}
            />
          ))}
        </div>
        <p className="font-serif text-2xl text-ink">{t("reading")}</p>
      </button>
    );
  }

  const tabs: { id: string; label: string; node: ReactNode }[] = [];
  if (result?.description) {
    tabs.push({
      id: "overview",
      label: t("overview"),
      node: (
        <div className="flex flex-col gap-3">
          {result.description.split(/\n{2,}/).map((para, i) => (
            <p key={i} className="text-[16px] leading-relaxed text-ink">
              {para}
            </p>
          ))}
        </div>
      ),
    });
  }
  (result?.sections ?? []).forEach((sec, i) =>
    tabs.push({
      id: `s${i}`,
      label: sec.heading || `${i + 1}`,
      node: (
        <div className="rounded-2xl p-5 sm:p-6" style={{ backgroundColor: tint(d.color, 5), borderLeft: `4px solid ${d.color}` }}>
          <Lines body={sec.body} />
        </div>
      ),
    }),
  );

  return (
    <div className="w-full max-w-[760px]">
      {/* Hero: who you are, and the balance behind it */}
      <section className="q-in-fwd relative overflow-hidden rounded-3xl border border-line/60 bg-white shadow-[0_8px_32px_rgba(0,0,0,0.06)]">
        <div
          className="relative px-6 pb-8 pt-10 text-center sm:px-10"
          style={{ background: `linear-gradient(180deg, ${tint(d.color, 16)} 0%, ${tint(d.color, 4)} 100%)` }}
        >
          <Confetti colors={quiz.outcomes.map((o) => o.color)} />
          {emoji && (
            <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-white text-[40px] shadow-[0_6px_20px_rgba(0,0,0,0.10)]">
              <span role="img" aria-hidden="true">{emoji}</span>
            </div>
          )}
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-muted">{quiz.resultTitle}</p>
          <h2 className="font-serif text-[32px] font-medium leading-tight sm:text-[40px]" style={{ color: d.color }}>
            {headline}
          </h2>
          {tied && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {score.winners.map((w) => (
                <span key={w} className="rounded-full px-3 py-1 text-[12px] font-semibold text-white" style={{ backgroundColor: quiz.outcomes[w].color }}>
                  {quiz.outcomes[w].name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 pb-8 pt-7 sm:px-10">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            <p className="font-display text-[15px] font-bold text-ink">{quiz.balanceTitle}</p>
            <p className="text-[12px] text-ink-muted">{t("explore")}</p>
          </div>

          <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-center">
            <Donut quiz={quiz} percents={score.percents} sel={sel} onSelect={setSel} reveal={reveal} />

            <div className="flex w-full flex-1 flex-col gap-2">
              {quiz.outcomes.map((o, i) => {
                const on = sel === i;
                const isWinner = score.winners.includes(i);
                return (
                  <button
                    key={o.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSel(i)}
                    onMouseEnter={() => setSel(i)}
                    className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-200"
                    style={{
                      borderColor: on ? o.color : "transparent",
                      backgroundColor: on ? tint(o.color, 8) : "transparent",
                    }}
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: o.color }} />
                    <span className={`flex-1 text-[15px] ${on || isWinner ? "font-bold text-ink" : "text-ink-muted"}`}>{o.name}</span>
                    {isWinner && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white" style={{ backgroundColor: o.color }}>
                        {t("dominant")}
                      </span>
                    )}
                    <span className={`w-11 text-right text-[15px] tabular-nums ${on ? "font-bold text-ink" : "text-ink-muted"}`}>
                      {Math.round(score.percents[i] * reveal)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* What the highlighted type means */}
          {(picked.description || picked.tips) && (
            <div
              key={sel}
              className="q-opt-in mt-6 rounded-2xl p-5"
              style={{ backgroundColor: tint(picked.color, 7), borderLeft: `4px solid ${picked.color}` }}
              aria-live="polite"
            >
              <p className="mb-1.5 font-display text-[16px] font-bold" style={{ color: picked.color }}>
                {picked.emoji && <span aria-hidden="true">{picked.emoji} </span>}
                {pickedHeadline}
              </p>
              {picked.description && <p className="text-[14.5px] leading-relaxed text-ink">{picked.description}</p>}
              {picked.tips && <p className="mt-2.5 text-[14px] leading-relaxed text-ink-muted">🪔 {picked.tips}</p>}
            </div>
          )}
        </div>
      </section>

      {/* What it means */}
      <section className="q-opt-in mt-6 rounded-3xl border border-line/60 bg-white p-6 sm:p-10" style={delay(2)}>
        <div className="mb-5 flex items-center gap-3">
          <span className="h-6 w-1 rounded-full" style={{ backgroundColor: d.color }} />
          <h3 className="font-display text-lg font-bold text-ink">{quiz.profileTitle}</h3>
        </div>

        {tabs.length > 0 ? (
          <Tabs tabs={tabs} color={d.color} />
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
          onClick={share}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-teal px-8 py-3.5 text-xs font-bold uppercase tracking-[0.12em] text-teal transition-colors hover:bg-teal hover:text-white"
          aria-live="polite"
        >
          {copied ? <Check size={14} strokeWidth={2.5} /> : <Share2 size={14} strokeWidth={2.25} />}
          {copied ? t("linkCopied") : t("share")}
        </button>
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
