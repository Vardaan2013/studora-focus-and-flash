import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BarChart3, BrainCircuit, CheckCircle2, Clock, Target } from "lucide-react";
import { flashcardsQuery, focusSessionsQuery, quizAttemptsQuery, subjectsQuery, tasksQuery } from "@/lib/queries";
import { formatMinutes, lastNDays, REVISION_THRESHOLD, subjectAverages, toISODate } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader, StatCard } from "@/components/page-header";
import { SubjectDot } from "@/components/subject-dot";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Performance Analytics — STUDORA" },
      { name: "description", content: "Subject-wise performance, quiz scores, weekly progress and areas that need revision." },
      { property: "og:title", content: "Performance Analytics — STUDORA" },
      { property: "og:description", content: "See how your studying is going." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([
      qc.ensureQueryData(subjectsQuery),
      qc.ensureQueryData(quizAttemptsQuery),
      qc.ensureQueryData(focusSessionsQuery),
      qc.ensureQueryData(tasksQuery),
      qc.ensureQueryData(flashcardsQuery),
    ]),
  component: Analytics,
});

const tooltipStyle = { borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)" };

function Analytics() {
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const { data: attempts } = useSuspenseQuery(quizAttemptsQuery);
  const { data: focus } = useSuspenseQuery(focusSessionsQuery);
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: cards } = useSuspenseQuery(flashcardsQuery);

  const avgs = subjectAverages(attempts);
  const subjectData = subjects.map((s) => ({ name: s.name, score: avgs.get(s.id) ?? 0, has: avgs.has(s.id), color: s.color }));
  const overall = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.score_percent, 0) / attempts.length) : null;
  const quizTrend = [...attempts].slice(0, 15).reverse().map((a, i) => ({ n: i + 1, score: a.score_percent, topic: a.topic }));
  const days = lastNDays(7);
  const weekly = days.map((d) => ({
    day: format(new Date(d + "T00:00:00"), "EEE"),
    focus: focus.filter((f) => toISODate(new Date(f.completed_at)) === d).reduce((s, f) => s + f.duration_minutes, 0),
    tasks: tasks.filter((t) => t.completed_at && toISODate(new Date(t.completed_at)) === d).length,
  }));
  const weekFocus = weekly.reduce((s, w) => s + w.focus, 0);
  const weekTasks = weekly.reduce((s, w) => s + w.tasks, 0);

  const weakSubjects = subjectData.filter((s) => s.has && s.score < REVISION_THRESHOLD).sort((a, b) => a.score - b.score);
  const weakTopics = attempts.filter((a) => a.score_percent < REVISION_THRESHOLD).slice(0, 5);
  const hardDecks = [...cards.filter((c) => c.difficult).reduce((m, c) => m.set(c.deck, (m.get(c.deck) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Performance Analytics" title="How you're doing" description="Your quiz results, focus time and tasks — and exactly what to revise next." />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Average quiz score" value={overall === null ? "—" : `${overall}%`} icon={<Target className="size-4" />} />
        <StatCard label="Quizzes taken" value={attempts.length} icon={<BrainCircuit className="size-4" />} />
        <StatCard label="Focus this week" value={formatMinutes(weekFocus)} icon={<Clock className="size-4" />} />
        <StatCard label="Tasks done this week" value={weekTasks} icon={<CheckCircle2 className="size-4" />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-1 text-lg font-bold">Subject-wise performance</h2>
          <p className="mb-4 text-sm text-muted-foreground">Average quiz score per subject</p>
          {subjectData.some((s) => s.has) ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectData.filter((s) => s.has)} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" domain={[0, 100]} fontSize={11} stroke="var(--muted-foreground)" />
                  <YAxis type="category" dataKey="name" width={90} fontSize={12} stroke="var(--muted-foreground)" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Average"]} />
                  <Bar dataKey="score" fill="var(--electric)" radius={[0, 8, 8, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<BarChart3 />} title="No subject scores yet">Pick a subject when you take a quiz.</EmptyState>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-1 text-lg font-bold">Quiz scores</h2>
          <p className="mb-4 text-sm text-muted-foreground">Your last {quizTrend.length || 15} quizzes</p>
          {quizTrend.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={quizTrend}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="n" fontSize={11} stroke="var(--muted-foreground)" />
                  <YAxis domain={[0, 100]} fontSize={11} stroke="var(--muted-foreground)" />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Score"]} labelFormatter={(_, p) => p?.[0]?.payload?.topic ?? ""} />
                  <Line type="monotone" dataKey="score" stroke="var(--electric)" strokeWidth={3} dot={{ r: 4, fill: "var(--electric)" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={<BrainCircuit />} title="No quizzes yet">
              <Link to="/quiz" className="font-semibold text-electric">Take your first quiz</Link>
            </EmptyState>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-1 text-lg font-bold">Weekly progress</h2>
          <p className="mb-4 text-sm text-muted-foreground">Focus minutes and completed tasks, last 7 days</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekly}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="day" fontSize={11} stroke="var(--muted-foreground)" />
                <YAxis yAxisId="l" fontSize={11} stroke="var(--muted-foreground)" />
                <YAxis yAxisId="r" orientation="right" allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar yAxisId="l" dataKey="focus" name="Focus (min)" fill="var(--electric)" radius={[6, 6, 0, 0]} />
                <Bar yAxisId="r" dataKey="tasks" name="Tasks done" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <AlertTriangle className="size-5 text-warning" /> Areas requiring revision
          </h2>
          {weakSubjects.length === 0 && weakTopics.length === 0 && hardDecks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing flagged yet. Subjects scoring under {REVISION_THRESHOLD}% and difficult flashcards will show up here.</p>
          ) : (
            <div className="space-y-5">
              {weakSubjects.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Subjects</p>
                  <ul className="space-y-2">
                    {weakSubjects.map((s) => (
                      <li key={s.name} className="flex items-center gap-2 text-sm">
                        <SubjectDot color={s.color} />
                        <span className="flex-1 font-semibold">{s.name}</span>
                        <span className="font-display font-bold text-destructive">{s.score}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {weakTopics.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Quiz topics</p>
                  <ul className="space-y-2">
                    {weakTopics.map((a) => (
                      <li key={a.id} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 truncate">{a.topic}</span>
                        <span className="font-display font-bold text-warning">{a.score_percent}%</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {hardDecks.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Difficult flashcards</p>
                  <ul className="space-y-2">
                    {hardDecks.map(([deck, n]) => (
                      <li key={deck} className="flex items-center gap-2 text-sm">
                        <span className="flex-1 truncate">{deck}</span>
                        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-bold text-warning">{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex gap-2">
                <Button asChild variant="electric" size="sm"><Link to="/quiz">Practise now</Link></Button>
                <Button asChild variant="outline" size="sm"><Link to="/flashcards">Revise cards</Link></Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
