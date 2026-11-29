import { STRAPI_URL } from "@/lib/strapi";

/** One finished quiz as Strapi keeps it. Winners and percentages are positions in the quiz's list of results. */
export type QuizHistoryItem = {
  id: number;
  quizSlug: string;
  quizTitle: string;
  language: "en" | "fr";
  winners: number[];
  outcomeNames: string[];
  balance: number[];
  createdAt: string;
};

async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const res = await fetch(`${STRAPI_URL}/api${path}`, {
    method: init.method ?? "GET",
    headers: {
      ...(process.env.SITE_SECRET ? { "x-site-key": process.env.SITE_SECRET } : {}),
      ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  return { ok: res.ok, json: await res.json().catch(() => null) };
}

/** Saves a finished quiz so it shows in the customer's history. Best effort: it never blocks the quiz. */
export async function saveQuizResult(data: {
  email: string;
  userId?: number;
  firstName: string;
  quizSlug: string;
  quizTitle: string;
  language: "en" | "fr";
  winners: number[];
  outcomeNames: string[];
  balance: number[];
}): Promise<void> {
  try {
    const r = await call("/quiz-history", { method: "POST", body: data });
    if (!r.ok) console.error("[quiz] could not save the result:", r.json);
  } catch (err) {
    console.error("[quiz] could not save the result:", err);
  }
}

/** A signed-in customer's quiz history, newest first (empty if Strapi can't be reached). */
export async function listQuizResults(user: { id: number; email: string }): Promise<QuizHistoryItem[]> {
  try {
    const r = await call(`/quiz-history?email=${encodeURIComponent(user.email.toLowerCase())}&userId=${user.id}`);
    return r.ok ? (r.json?.results ?? []) : [];
  } catch {
    return [];
  }
}
