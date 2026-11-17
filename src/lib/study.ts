// Pure study helpers shared by pages and tests.

export type GeneratedQuestion = {
  type: "mcq" | "written";
  question: string;
  options: string[];
  correct_index: number | null;
  model_answer: string;
  explanation: string;
};

/** Points per question: MCQ is 1 or 0; written answers are graded 1, 0.5 or 0. */
export function scoreQuiz(points: number[]) {
  const total = points.length;
  const correct = points.reduce((s, p) => s + p, 0);
  const percent = total === 0 ? 0 : Math.round((correct / total) * 100);
  return { total, correct, percent };
}

export type FocusPhase = "focus" | "short" | "long";
export const FOCUS_DEFAULTS = { focus: 25, short: 5, long: 15, longEvery: 4 };

/** After a focus block, take a short break — every 4th completed focus gets a long break. */
export function nextPhase(
  current: FocusPhase,
  completedFocusBlocks: number,
  longEvery = FOCUS_DEFAULTS.longEvery,
): FocusPhase {
  if (current !== "focus") return "focus";
  return completedFocusBlocks > 0 && completedFocusBlocks % longEvery === 0 ? "long" : "short";
}

/** A card is "difficult" when the student missed it or gets it right less than 60% of the time. */
export function reviewCard(
  card: { review_count: number; correct_count: number },
  knewIt: boolean,
) {
  const review_count = card.review_count + 1;
  const correct_count = card.correct_count + (knewIt ? 1 : 0);
  const difficult = !knewIt || correct_count / review_count < 0.6;
  return { review_count, correct_count, difficult };
}

export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysUntil(isoDate: string, today: Date = new Date()) {
  const [y = 1970, m = 1, d = 1] = isoDate.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

/** Last 7 days (oldest first) as ISO dates. */
export function lastNDays(n: number, today: Date = new Date()) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (n - 1 - i));
    return toISODate(d);
  });
}

/** Subjects whose average quiz score is under 70% need revision. */
export const REVISION_THRESHOLD = 70;

export function subjectAverages(
  attempts: { subject_id: string | null; score_percent: number }[],
) {
  const map = new Map<string, { sum: number; n: number }>();
  for (const a of attempts) {
    if (!a.subject_id) continue;
    const cur = map.get(a.subject_id) ?? { sum: 0, n: 0 };
    cur.sum += a.score_percent;
    cur.n += 1;
    map.set(a.subject_id, cur);
  }
  return new Map([...map].map(([k, v]) => [k, Math.round(v.sum / v.n)]));
}

export function formatMinutes(min: number) {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export const SUBJECT_COLORS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;
