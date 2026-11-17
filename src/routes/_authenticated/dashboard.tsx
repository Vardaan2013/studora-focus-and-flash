import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format } from "date-fns";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Flame,
  GraduationCap,
  Layers,
  Pencil,
  Target,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  examsQuery,
  flashcardsQuery,
  focusSessionsQuery,
  profileQuery,
  quizAttemptsQuery,
  subjectsQuery,
  tasksQuery,
} from "@/lib/queries";
import { useToggleTask } from "@/lib/mutations";
import { daysUntil, formatMinutes, lastNDays, toISODate } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EmptyState, StatCard } from "@/components/page-header";
import { SubjectDot } from "@/components/subject-dot";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "My Dashboard — STUDORA" },
      { name: "description", content: "Your study schedule, exams, assignments, goals and progress for today." },
      { property: "og:title", content: "My Dashboard — STUDORA" },
      { property: "og:description", content: "Today's study plan at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([
      qc.ensureQueryData(profileQuery),
      qc.ensureQueryData(subjectsQuery),
      qc.ensureQueryData(examsQuery),
      qc.ensureQueryData(tasksQuery),
      qc.ensureQueryData(quizAttemptsQuery),
      qc.ensureQueryData(focusSessionsQuery),
      qc.ensureQueryData(flashcardsQuery),
    ]),
  component: Dashboard,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const { data: exams } = useSuspenseQuery(examsQuery);
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: attempts } = useSuspenseQuery(quizAttemptsQuery);
  const { data: focus } = useSuspenseQuery(focusSessionsQuery);
  const { data: cards } = useSuspenseQuery(flashcardsQuery);
  const toggle = useToggleTask();

  const today = toISODate(new Date());
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const todays = tasks.filter((t) => t.kind === "study" && t.due_date === today);
  const assignments = tasks.filter((t) => t.kind === "assignment" && !t.completed).slice(0, 6);
  const upcomingExams = exams.filter((e) => daysUntil(e.exam_date) >= 0).slice(0, 5);
  const focusToday = focus
    .filter((f) => toISODate(new Date(f.completed_at)) === today)
    .reduce((s, f) => s + f.duration_minutes, 0);
  const goal = profile?.daily_goal_minutes ?? 120;
  const goalPct = Math.min(100, Math.round((focusToday / Math.max(goal, 1)) * 100));
  const days = lastNDays(7);
  const chart = days.map((d) => ({
    day: format(new Date(d + "T00:00:00"), "EEE"),
    minutes: focus.filter((f) => toISODate(new Date(f.completed_at)) === d).reduce((s, f) => s + f.duration_minutes, 0),
  }));
  const weekTasksDone = tasks.filter((t) => t.completed_at && days.includes(toISODate(new Date(t.completed_at)))).length;
  const recentAvg = attempts.length
    ? Math.round(attempts.slice(0, 10).reduce((s, a) => s + a.score_percent, 0) / Math.min(attempts.length, 10))
    : null;
  const difficult = cards.filter((c) => c.difficult).length;
  const name = profile?.display_name?.split(" ")[0] ?? "there";

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-navy p-7 shadow-elevated sm:p-9">
        <div className="absolute inset-0 bg-grid opacity-50" />
        <div className="absolute -top-24 right-0 h-72 w-72 rounded-full bg-electric/30 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-navy-muted">{format(new Date(), "EEEE, d MMMM")}</p>
            <h1 className="mt-1 text-3xl font-bold text-navy-foreground sm:text-4xl">
              {greeting()}, {name} 👋
            </h1>
            <p className="mt-2 text-navy-muted">
              {todays.filter((t) => !t.completed).length
                ? `You have ${todays.filter((t) => !t.completed).length} study block(s) left today.`
                : "Your schedule is clear — perfect time for a quick quiz."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="electric">
              <Link to="/focus">
                <Timer /> Start focusing
              </Link>
            </Button>
            <Button asChild variant="glass">
              <Link to="/quiz">
                <BrainCircuit /> Quick quiz
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {subjects.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-electric/30 bg-electric-soft p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-display font-semibold">Set up your subjects first</p>
            <p className="text-sm text-muted-foreground">Add subjects, exam dates and tasks so every section can track your progress.</p>
          </div>
          <Button asChild variant="electric">
            <Link to="/planner">
              Open Study Planner <ArrowRight />
            </Link>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Focused today" value={formatMinutes(focusToday)} hint={`Goal: ${formatMinutes(goal)}`} icon={<Flame className="size-4" />} />
        <StatCard label="Tasks done this week" value={weekTasksDone} hint={`${tasks.filter((t) => !t.completed).length} still open`} icon={<CheckCircle2 className="size-4" />} />
        <StatCard label="Upcoming exams" value={upcomingExams.length} hint={upcomingExams[0] ? `Next in ${daysUntil(upcomingExams[0].exam_date)} days` : "None scheduled"} icon={<GraduationCap className="size-4" />} />
        <StatCard label="Recent quiz average" value={recentAvg === null ? "—" : `${recentAvg}%`} hint={`${difficult} difficult flashcards`} icon={<Target className="size-4" />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border bg-card p-6 shadow-card lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">Today's study schedule</h2>
            <Button asChild variant="ghost" size="sm">
              <Link to="/planner">Planner <ArrowRight /></Link>
            </Button>
          </div>
          {todays.length === 0 ? (
            <EmptyState icon={<CalendarClock />} title="Nothing scheduled today">
              Add study blocks in the <Link to="/planner" className="font-semibold text-electric">Study Planner</Link>.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {todays.map((t) => {
                const s = t.subject_id ? subjectById.get(t.subject_id) : undefined;
                return (
                  <li key={t.id} className="flex items-center gap-3 py-3 sm:gap-4">
                    <Checkbox checked={t.completed} onCheckedChange={() => toggle.mutate(t)} aria-label={`Complete ${t.title}`} />
                    <div className="w-11 shrink-0 font-display sm:w-14 text-sm font-semibold text-muted-foreground">
                      {t.start_time ? t.start_time.slice(0, 5) : "Any"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate font-semibold ${t.completed ? "text-muted-foreground line-through" : ""}`}>{t.title}</p>
                      <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        {s && <><SubjectDot color={s.color} /> {s.name}</>}
                        {t.chapter && <span>· {t.chapter}</span>}
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                      {formatMinutes(t.duration_minutes)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <DailyGoalCard goal={goal} focusToday={focusToday} pct={goalPct} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-4 text-lg font-bold">Upcoming examinations</h2>
          {upcomingExams.length === 0 ? (
            <EmptyState icon={<GraduationCap />} title="No exams yet">Add exam dates in the planner.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {upcomingExams.map((e) => {
                const d = daysUntil(e.exam_date);
                const s = e.subject_id ? subjectById.get(e.subject_id) : undefined;
                return (
                  <li key={e.id} className="flex items-center gap-3 rounded-xl border p-3">
                    <div className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl ${d <= 7 ? "bg-gradient-electric text-electric-foreground" : "bg-secondary text-secondary-foreground"}`}>
                      <span className="font-display text-lg leading-none font-bold">{d}</span>
                      <span className="text-[10px] font-semibold uppercase">days</span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{e.title}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {s && <SubjectDot color={s.color} />}
                        {format(new Date(e.exam_date + "T00:00:00"), "EEE, d MMM yyyy")}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="mb-4 text-lg font-bold">Pending assignments</h2>
          {assignments.length === 0 ? (
            <EmptyState icon={<ClipboardList />} title="All caught up">No pending assignments.</EmptyState>
          ) : (
            <ul className="space-y-2">
              {assignments.map((t) => {
                const d = daysUntil(t.due_date);
                return (
                  <li key={t.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-muted">
                    <Checkbox checked={t.completed} onCheckedChange={() => toggle.mutate(t)} aria-label={`Complete ${t.title}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.title}</p>
                      <p className={`text-xs ${d < 0 ? "font-semibold text-destructive" : d <= 2 ? "font-semibold text-warning" : "text-muted-foreground"}`}>
                        {d < 0 ? `Overdue by ${-d} day(s)` : d === 0 ? "Due today" : `Due in ${d} day(s)`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-card p-6 shadow-card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-bold">Progress overview</h2>
            <Button asChild variant="ghost" size="sm">
              <Link to="/analytics">Details <ArrowRight /></Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">Focus minutes, last 7 days</p>
          <div className="mt-2 h-36">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart}>
                <defs>
                  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--electric)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--electric)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} stroke="var(--muted-foreground)" />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid var(--border)" }} />
                <Area type="monotone" dataKey="minutes" stroke="var(--electric)" strokeWidth={2.5} fill="url(#g)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Link to="/quiz" className="rounded-xl bg-muted p-3 hover:bg-accent">
              <BrainCircuit className="mb-1 size-4 text-electric" />
              <span className="font-semibold">{attempts.length}</span> quizzes taken
            </Link>
            <Link to="/flashcards" className="rounded-xl bg-muted p-3 hover:bg-accent">
              <Layers className="mb-1 size-4 text-electric" />
              <span className="font-semibold">{cards.length}</span> flashcards
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function DailyGoalCard({ goal, focusToday, pct }: { goal: number; focusToday: number; pct: number }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(goal));
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: async () => {
      const minutes = Math.max(10, Math.min(960, Number(value) || 0));
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("profiles").update({ daily_goal_minutes: minutes }).eq("id", u.user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      setOpen(false);
      toast.success("Daily goal updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const r = 54;
  const c = 2 * Math.PI * r;

  return (
    <section className="flex flex-col rounded-2xl border bg-card p-6 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Daily study goal</h2>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Edit daily goal">
              <Pencil />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-60">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate();
              }}
              className="space-y-3"
            >
              <label className="text-sm font-semibold" htmlFor="goal">Minutes per day</label>
              <Input id="goal" type="number" min={10} max={960} value={value} onChange={(e) => setValue(e.target.value)} />
              <Button type="submit" variant="electric" className="w-full" disabled={save.isPending}>Save goal</Button>
            </form>
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <div className="relative size-40">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90">
            <circle cx="60" cy="60" r={r} fill="none" stroke="var(--muted)" strokeWidth="10" />
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="var(--electric)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c - (pct / 100) * c}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-3xl font-bold">{pct}%</span>
            <span className="text-xs text-muted-foreground">
              {formatMinutes(focusToday)} / {formatMinutes(goal)}
            </span>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {pct >= 100 ? "Goal reached — brilliant work today!" : "Focus sessions count toward your goal."}
        </p>
      </div>
    </section>
  );
}
