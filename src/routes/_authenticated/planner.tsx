import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { addDays, format, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, GraduationCap, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { examsQuery, subjectsQuery, tasksQuery } from "@/lib/queries";
import { useToggleTask } from "@/lib/mutations";
import { daysUntil, formatMinutes, SUBJECT_COLORS, toISODate } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SubjectDot, subjectColorClass } from "@/components/subject-dot";
import { SubjectSelect } from "@/components/subject-select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({
    meta: [
      { title: "Study Planner — STUDORA" },
      { name: "description", content: "Build your personal timetable with subjects, chapters, exam dates and tasks." },
      { property: "og:title", content: "Study Planner — STUDORA" },
      { property: "og:description", content: "Personal timetables, subjects and exam dates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([qc.ensureQueryData(subjectsQuery), qc.ensureQueryData(examsQuery), qc.ensureQueryData(tasksQuery)]),
  component: Planner,
});

function useInvalidate() {
  const qc = useQueryClient();
  return (key: string) => qc.invalidateQueries({ queryKey: [key] });
}

function Planner() {
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const toggle = useToggleTask();
  const invalidate = useInvalidate();
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = toISODate(new Date());
  const weekIsos = days.map(toISODate);
  const weekTasks = tasks.filter((t) => weekIsos.includes(t.due_date));
  const done = weekTasks.filter((t) => t.completed).length;

  async function removeTask(id: string) {
    const { error } = await supabase.from("study_tasks").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    invalidate("study_tasks");
  }

  return (
    <div>
      <PageHeader
        eyebrow="Study Planner"
        title="Your timetable"
        description="Add subjects, chapters and exam dates, then plan each day of the week."
        actions={<TaskDialog />}
      />

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[1fr_320px]">
        <section className="rounded-2xl border bg-card p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week">
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week">
                <ChevronRight />
              </Button>
              <h2 className="ml-2 font-display text-lg font-bold">
                {format(weekStart, "d MMM")} – {format(addDays(weekStart, 6), "d MMM yyyy")}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">
                {done}/{weekTasks.length} completed
              </span>
              <div className="h-2 w-28 overflow-hidden rounded-full bg-muted">
                <div className="h-full bg-gradient-electric" style={{ width: `${weekTasks.length ? (done / weekTasks.length) * 100 : 0}%` }} />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
            {days.map((d) => {
              const iso = toISODate(d);
              const list = tasks.filter((t) => t.due_date === iso);
              const isToday = iso === today;
              return (
                <div key={iso} className={cn("min-w-0 rounded-xl border p-2 md:min-h-40", isToday ? "border-electric/50 bg-electric-soft/60" : "bg-muted/40")}>
                  <div className="mb-2 flex items-baseline justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{format(d, "EEE")}</span>
                    <span className={cn("font-display text-sm font-bold", isToday && "text-electric")}>{format(d, "d")}</span>
                  </div>
                  <div className="space-y-2">
                    {list.map((t) => {
                      const s = t.subject_id ? subjectById.get(t.subject_id) : undefined;
                      return (
                        <div key={t.id} className="group relative rounded-lg border bg-card p-2 text-xs shadow-sm">
                          <span className={cn("absolute inset-y-2 left-0 w-1 rounded-r", subjectColorClass(s?.color))} />
                          <div className="min-w-0 pl-1.5">
                            <div className="flex items-center gap-1.5">
                              <Checkbox className="shrink-0" checked={t.completed} onCheckedChange={() => toggle.mutate(t)} aria-label={`Complete ${t.title}`} />
                              <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-muted-foreground">
                                {t.start_time ? t.start_time.slice(0, 5) : ""}
                              </span>
                              <button
                                onClick={() => removeTask(t.id)}
                                className="shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100 hover:text-destructive"
                                aria-label={`Delete ${t.title}`}
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                            <p className={cn("mt-1.5 font-semibold leading-snug [overflow-wrap:anywhere]", t.completed && "text-muted-foreground line-through")}>{t.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {formatMinutes(t.duration_minutes)}
                              {t.chapter ? ` · ${t.chapter}` : ""}
                            </p>
                            {t.kind === "assignment" && (
                              <span className="mt-1 inline-block rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-bold text-warning">Assignment</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    <TaskDialog
                      defaultDate={iso}
                      trigger={
                        <button className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed py-1.5 text-xs font-semibold text-muted-foreground hover:border-electric hover:text-electric">
                          <Plus className="size-3" /> Add
                        </button>
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
          <SubjectsPanel />
          <ExamsPanel />
        </div>
      </div>
    </div>
  );
}

function TaskDialog({ defaultDate, trigger }: { defaultDate?: string; trigger?: React.ReactNode }) {
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [kind, setKind] = useState<"study" | "assignment">("study");
  const [date, setDate] = useState(defaultDate ?? toISODate(new Date()));
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState("45");

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("study_tasks").insert({
        title: title.trim(),
        chapter: chapter.trim() || null,
        subject_id: subjectId,
        kind,
        due_date: date,
        start_time: time || null,
        duration_minutes: Math.max(5, Number(duration) || 45),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate("study_tasks");
      toast.success("Added to your planner");
      setOpen(false);
      setTitle("");
      setChapter("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o && defaultDate) setDate(defaultDate); }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="electric">
            <Plus /> Add task
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Plan a study task</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) save.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
            {(["study", "assignment"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={cn("rounded-lg py-2 text-sm font-semibold capitalize", kind === k ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                {k === "study" ? "Study session" : "Assignment"}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="t-title">Title</Label>
            <Input id="t-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "study" ? "Revise organic reactions" : "Lab report"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Subject</Label>
              <SubjectSelect value={subjectId} onChange={setSubjectId} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-ch">Chapter</Label>
              <Input id="t-ch" value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Chapter 4" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="t-date">{kind === "assignment" ? "Due date" : "Date"}</Label>
              <Input id="t-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-time">Start time</Label>
              <Input id="t-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-dur">Minutes</Label>
              <Input id="t-dur" type="number" min={5} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <Button type="submit" variant="electric" className="w-full" disabled={save.isPending}>
            Save task
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubjectsPanel() {
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const invalidate = useInvalidate();
  const [name, setName] = useState("");
  const [color, setColor] = useState<string>(SUBJECT_COLORS[0]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await supabase.from("subjects").insert({ name: name.trim(), color });
    if (error) { toast.error(error.message); return; }
    setName("");
    setColor(SUBJECT_COLORS[(subjects.length + 1) % SUBJECT_COLORS.length] ?? "chart-1");
    invalidate("subjects");
  }
  async function remove(id: string) {
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    invalidate("subjects");
  }

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="mb-3 text-lg font-bold">Subjects</h2>
      <form onSubmit={add} className="space-y-2">
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chemistry" />
          <Button type="submit" variant="electric" size="icon" aria-label="Add subject">
            <Plus />
          </Button>
        </div>
        <div className="flex gap-2">
          {SUBJECT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Colour ${c}`}
              className={cn("size-6 rounded-full ring-offset-2 ring-offset-card", subjectColorClass(c), color === c && "ring-2 ring-ring")}
            />
          ))}
        </div>
      </form>
      {subjects.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No subjects yet — add your first one above.</p>
      ) : (
        <ul className="mt-4 space-y-1">
          {subjects.map((s) => (
            <li key={s.id} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted">
              <SubjectDot color={s.color} />
              <span className="flex-1 text-sm font-semibold">{s.name}</span>
              <button onClick={() => remove(s.id)} className="text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive" aria-label={`Delete ${s.name}`}>
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ExamsPanel() {
  const { data: exams } = useSuspenseQuery(examsQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const invalidate = useInvalidate();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !date) return;
    const { error } = await supabase.from("exams").insert({ title: title.trim(), exam_date: date, subject_id: subjectId });
    if (error) { toast.error(error.message); return; }
    setTitle("");
    setDate("");
    invalidate("exams");
    toast.success("Exam date saved");
  }
  async function remove(id: string) {
    const { error } = await supabase.from("exams").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    invalidate("exams");
  }

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="mb-3 text-lg font-bold">Examination dates</h2>
      <form onSubmit={add} className="space-y-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Physics mid-term" />
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Exam date" />
          <SubjectSelect value={subjectId} onChange={setSubjectId} placeholder="Subject" />
        </div>
        <Button type="submit" variant="outline" className="w-full">
          <GraduationCap /> Add exam
        </Button>
      </form>
      <div className="mt-4 space-y-2">
        {exams.length === 0 ? (
          <EmptyState icon={<CalendarDays />} title="No exams yet" />
        ) : (
          exams.map((e) => {
            const d = daysUntil(e.exam_date);
            const s = e.subject_id ? subjectById.get(e.subject_id) : undefined;
            return (
              <div key={e.id} className="group flex items-center gap-3 rounded-xl border p-2.5">
                {s ? <SubjectDot color={s.color} /> : <span className="size-2.5" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{e.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(e.exam_date + "T00:00:00"), "d MMM yyyy")} ·{" "}
                    {d < 0 ? "done" : d === 0 ? "today" : `in ${d} days`}
                  </p>
                </div>
                <button onClick={() => remove(e.id)} className="text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive" aria-label={`Delete ${e.title}`}>
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

