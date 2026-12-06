"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { Quiz } from "@/lib/quiz/model";
import { AboutYouForm } from "./AboutYouForm";

// Past this many questions, one continuous bar reads better than a row of segments.
const MAX_SEGMENTS = 15;

export function QuizRunner({ quiz, onClose }: { quiz: Quiz; onClose: () => void }) {
  const t = useTranslations("Quiz");
  const total = quiz.questions.length;
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [selected, setSelected] = useState<(number | null)[]>(() => Array(total).fill(null));
  const [popped, setPopped] = useState<number | null>(null); // answer that just got picked, for the tap animation
  const [done, setDone] = useState(false);

  const q = quiz.questions[step];
  const isLast = step === total - 1;
  const canContinue = selected[step] !== null;
  // The furthest question the person can jump to: every answered one, plus the first unanswered.
  const firstUnanswered = selected.indexOf(null);
  const reachable = firstUnanswered === -1 ? total - 1 : firstUnanswered;

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);
  const firstRender = useRef(true);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clearTimer, []);

  // New question: bring the heading into focus so screen readers announce it and keyboard users stay in flow.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const goTo = useCallback(
    (n: number) => {
      clearTimer();
      const next = Math.max(0, Math.min(total - 1, n));
      if (next === step) return;
      setDir(next > step ? "fwd" : "back");
      setStep(next);
    },
    [step, total],
  );

  // Picking an answer moves on by itself after a beat, so the choice is seen first.
  // The last question waits for Submit, so a stray tap can't send the quiz.
  const pick = useCallback(
    (i: number) => {
      setSelected((prev) => {
        const next = [...prev];
        next[step] = i;
        return next;
      });
      setPopped(i);
      if (step === total - 1) return;
      clearTimer();
      const from = step;
      timer.current = setTimeout(() => {
        setDir("fwd");
        setStep((s) => (s === from ? from + 1 : s));
      }, 420);
    },
    [step, total],
  );

  // Keyboard: A, B, C… or 1, 2, 3… answer; arrows move; Enter continues or submits.
  useEffect(() => {
    if (done) return;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) return;

      const k = e.key.toLowerCase();
      const letter = k.length === 1 && k >= "a" && k <= "z" ? k.charCodeAt(0) - 97 : -1;
      const digit = k.length === 1 && k >= "1" && k <= "9" ? Number(k) - 1 : -1;
      const idx = letter >= 0 ? letter : digit;
      if (idx >= 0 && idx < q.answers.length) {
        e.preventDefault();
        pick(idx);
      } else if (e.key === "ArrowLeft" && step > 0) {
        e.preventDefault();
        goTo(step - 1);
      } else if (e.key === "ArrowRight" && canContinue && !isLast) {
        e.preventDefault();
        goTo(step + 1);
      } else if (e.key === "Enter" && canContinue && el?.tagName !== "BUTTON") {
        e.preventDefault();
        if (isLast) setDone(true);
        else goTo(step + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, q.answers.length, step, canContinue, isLast, pick, goTo]);

  if (done) {
    const picks = selected.map((a, qi) => quiz.questions[qi].answers[a as number].outcome);
    return <AboutYouForm quiz={quiz} picks={picks} answers={selected as number[]} onClose={onClose} />;
  }

  const milestone = isLast && total > 1 ? t("lastOne") : total >= 6 && step === Math.floor(total / 2) ? t("halfway") : null;
  const segmented = total <= MAX_SEGMENTS;

  return (
    <div className="w-full max-w-[620px]">
      {/* Progress */}
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-3">
          <span className="text-[13px] font-bold tracking-[0.05em] text-ink-muted" aria-live="polite">
            {t("question", { n: step + 1, total })}
          </span>
          {milestone && (
            <span key={milestone} className="q-opt-in rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal">
              {milestone}
            </span>
          )}
        </div>

        {segmented ? (
          <div className="mt-3 flex gap-1" role="group">
            {Array.from({ length: total }, (_, i) => {
              const answered = selected[i] !== null;
              const current = i === step;
              const canJump = i <= reachable && !current;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!canJump}
                  onClick={() => goTo(i)}
                  aria-label={t("goToQuestion", { n: i + 1 })}
                  aria-current={current ? "step" : undefined}
                  className={`group relative h-[18px] flex-1 ${canJump ? "cursor-pointer" : "cursor-default"}`}
                >
                  <span
                    className={`absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-full transition-all duration-300 ${
                      current
                        ? "h-[5px] bg-teal"
                        : answered
                          ? "h-[3px] bg-teal/60 group-hover:h-[5px] group-hover:bg-teal"
                          : "h-[3px] bg-line"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 h-[3px] overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-teal transition-[width] duration-500 ease-out"
              style={{ width: `${((step + 1) / total) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* Question: re-keyed on every step so it slides in from the direction of travel */}
      <div key={step} className={dir === "fwd" ? "q-in-fwd" : "q-in-back"}>
        {step === 0 && quiz.instructions && (
          <p className="mb-6 text-center text-sm italic leading-relaxed text-ink-muted">{quiz.instructions}</p>
        )}

        <h2
          ref={heading}
          tabIndex={-1}
          className="mb-8 text-center font-display text-2xl font-bold leading-snug text-ink outline-none sm:text-[26px]"
        >
          {q.prompt}
        </h2>

        <div className="mb-8 flex flex-col gap-3.5" role="radiogroup" aria-label={q.prompt}>
          {q.answers.map((a, i) => {
            const isSelected = selected[step] === i;
            return (
              <button
                key={`${step}-${i}`}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => pick(i)}
                style={{ animationDelay: `${60 + i * 70}ms` }}
                className={`q-opt-in flex w-full cursor-pointer items-center gap-4 rounded-xl border-[1.5px] px-5 py-4 text-left text-base transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.99] ${
                  isSelected
                    ? "border-teal bg-teal/5 text-teal shadow-[0_4px_16px_rgba(0,59,67,0.10)]"
                    : "border-line bg-white text-ink hover:-translate-y-px hover:border-teal/50 hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)]"
                }`}
              >
                <span
                  onAnimationEnd={(e) => {
                    if (e.animationName === "q-pop") setPopped((p) => (p === i ? null : p));
                  }}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold transition-colors duration-200 ${
                    isSelected ? "border-teal bg-teal text-white" : "border-line bg-cream text-ink-muted"
                  } ${isSelected && popped === i ? "q-pop" : ""}`}
                >
                  {isSelected ? <Check key="c" size={16} strokeWidth={3} className="q-check" /> : String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1 leading-snug">{a.text}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between">
        {step > 0 ? (
          <button
            type="button"
            onClick={() => goTo(step - 1)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-line px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink transition-colors hover:border-teal/50"
          >
            <ArrowLeft size={14} strokeWidth={2.25} />
            {t("previous")}
          </button>
        ) : (
          <span />
        )}

        {isLast ? (
          <button
            type="button"
            onClick={() => setDone(true)}
            disabled={!canContinue}
            className={`rounded-sm px-10 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-all duration-200 ${
              canContinue ? "cursor-pointer bg-teal shadow-[0_4px_16px_rgba(0,59,67,0.2)] hover:opacity-90" : "cursor-default bg-line"
            }`}
          >
            {t("submit")}
          </button>
        ) : (
          // Shown once this question is answered, so people who went back can move forward again without re-picking.
          canContinue && (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              className="q-opt-in inline-flex cursor-pointer items-center gap-2 rounded-sm border border-teal px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-teal transition-colors hover:bg-teal hover:text-white"
            >
              {t("next")}
              <ArrowRight size={14} strokeWidth={2.25} />
            </button>
          )
        )}
      </div>

      <p className="mt-8 hidden text-center text-[12px] leading-relaxed text-ink-muted/80 md:block">{t("keyboardHint")}</p>
    </div>
  );
}
