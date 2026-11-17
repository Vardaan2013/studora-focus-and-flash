import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Bell, Coffee, Flame, Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { focusSessionsQuery, subjectsQuery } from "@/lib/queries";
import { FOCUS_DEFAULTS, formatMinutes, lastNDays, nextPhase, toISODate, type FocusPhase } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PageHeader, StatCard } from "@/components/page-header";
import { SubjectSelect } from "@/components/subject-select";
import { SubjectDot } from "@/components/subject-dot";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/focus")({
  head: () => ({
    meta: [
      { title: "Focus Room — STUDORA" },
      { name: "description", content: "Pomodoro timer with focus sessions, break reminders and daily focus statistics." },
      { property: "og:title", content: "Focus Room — STUDORA" },
      { property: "og:description", content: "Pomodoro focus sessions with break reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([qc.ensureQueryData(focusSessionsQuery), qc.ensureQueryData(subjectsQuery)]),
  component: FocusRoom,
});

const PHASE_LABEL: Record<FocusPhase, string> = { focus: "Focus", short: "Short break", long: "Long break" };

function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = [660, 880, 990][i] ?? 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.45);
    });
  } catch {
    /* audio unavailable */
  }
}

function FocusRoom() {
  const qc = useQueryClient();
  const { data: sessions } = useSuspenseQuery(focusSessionsQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const [durations, setDurations] = useState({ focus: FOCUS_DEFAULTS.focus, short: FOCUS_DEFAULTS.short, long: FOCUS_DEFAULTS.long });
  const [phase, setPhase] = useState<FocusPhase>("focus");
  const [remaining, setRemaining] = useState(FOCUS_DEFAULTS.focus * 60);
  const [running, setRunning] = useState(false);
  const [blocks, setBlocks] = useState(0);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [reminders, setReminders] = useState(true);
  const endAt = useRef<number | null>(null);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const notify = useCallback(
    (title: string, body: string) => {
      if (!reminders) return;
      chime();
      toast(title, { description: body });
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body });
    },
    [reminders],
  );

  // finished = the timer ran out; skipping early only logs the minutes actually focused.
  const finishPhase = useCallback(async (finished: boolean) => {
    const left = endAt.current ? Math.max(0, Math.round((endAt.current - Date.now()) / 1000)) : remaining;
    setRunning(false);
    endAt.current = null;
    let completed = blocks;
    if (phase === "focus") {
      if (finished) {
        completed = blocks + 1;
        setBlocks(completed);
      }
      const minutes = finished ? durations.focus : Math.floor((durations.focus * 60 - left) / 60);
      if (minutes >= 1) {
        const { error } = await supabase.from("focus_sessions").insert({ duration_minutes: minutes, subject_id: subjectId });
        if (error) toast.error("Couldn't save session: " + error.message);
        qc.invalidateQueries({ queryKey: ["focus_sessions"] });
      }
    }
    const next = nextPhase(phase, completed);
    setPhase(next);
    setRemaining(durations[next] * 60);
    if (next === "focus") notify("Break's over", "Ready for another focus block?");
    else notify("Time for a break", next === "long" ? `Great streak! Take ${durations.long} minutes.` : `Stretch and rest for ${durations.short} minutes.`);
  }, [blocks, phase, durations, subjectId, qc, notify, remaining]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      if (!endAt.current) return;
      const left = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) finishPhase(true);
    }, 250);
    return () => clearInterval(id);
  }, [running, finishPhase]);

  useEffect(() => {
    const m = String(Math.floor(remaining / 60)).padStart(2, "0");
    const s = String(remaining % 60).padStart(2, "0");
    document.title = running ? `${m}:${s} · ${PHASE_LABEL[phase]} — STUDORA` : "Focus Room — STUDORA";
  }, [remaining, running, phase]);

  function toggle() {
    if (running) {
      setRunning(false);
      endAt.current = null;
    } else {
      if (reminders && typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
      endAt.current = Date.now() + remaining * 1000;
      setRunning(true);
    }
  }
  function reset() {
    setRunning(false);
    endAt.current = null;
    setRemaining(durations[phase] * 60);
  }
  function selectPhase(p: FocusPhase) {
    setRunning(false);
    endAt.current = null;
    setPhase(p);
    setRemaining(durations[p] * 60);
  }
  function setDuration(p: FocusPhase, v: number) {
    const val = Math.max(1, Math.min(180, v || 1));
    setDurations({ ...durations, [p]: val });
    if (p === phase && !running) setRemaining(val * 60);
  }

  const total = durations[phase] * 60;
  const pct = 1 - remaining / total;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const today = toISODate(new Date());
  const todays = sessions.filter((s) => toISODate(new Date(s.completed_at)) === today);
  const todayMin = todays.reduce((s, f) => s + f.duration_minutes, 0);
  const days = lastNDays(7);
  const perDay = days.map((d) => sessions.filter((s) => toISODate(new Date(s.completed_at)) === d).reduce((a, f) => a + f.duration_minutes, 0));
  const maxDay = Math.max(30, ...perDay);
  let streak = 0;
  for (let i = perDay.length - 1; i >= 0; i--) {
    if ((perDay[i] ?? 0) > 0) streak++;
    else if (i !== perDay.length - 1) break;
  }
  const R = 130;
  const C = 2 * Math.PI * R;

  return (
    <div>
      <PageHeader eyebrow="Focus Room" title="Deep work, one block at a time" description="Pomodoro sessions with break reminders. Every finished focus block counts toward your daily goal." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-navy p-6 shadow-elevated sm:p-10">
          <div className="absolute inset-0 bg-grid opacity-40" />
          <div className={cn("absolute top-1/2 left-1/2 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-opacity", phase === "focus" ? "bg-electric/25" : "bg-chart-5/20", running ? "opacity-100" : "opacity-50")} />
          <div className="relative flex flex-col items-center">
            <div className="mb-8 grid w-full max-w-md grid-cols-3 gap-1 rounded-xl bg-navy-foreground/5 p-1">
              {(["focus", "short", "long"] as FocusPhase[]).map((p) => (
                <button key={p} onClick={() => selectPhase(p)} className={cn("rounded-lg py-2 text-sm font-semibold transition-all", phase === p ? "bg-navy-foreground/15 text-navy-foreground" : "text-navy-muted hover:text-navy-foreground")}>
                  {PHASE_LABEL[p]}
                </button>
              ))}
            </div>
            <div className="relative size-72 sm:size-80">
              <svg viewBox="0 0 300 300" className="size-full -rotate-90">
                <circle cx="150" cy="150" r={R} fill="none" stroke="var(--sidebar-border)" strokeWidth="10" />
                <circle cx="150" cy="150" r={R} fill="none" stroke={phase === "focus" ? "var(--electric)" : "var(--chart-5)"} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - pct * C} className="transition-[stroke-dashoffset] duration-300" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-navy-muted">
                  {phase === "focus" ? <Timer className="size-3.5" /> : <Coffee className="size-3.5" />} {PHASE_LABEL[phase]}
                </span>
                <span className="font-display text-7xl font-bold tabular-nums text-navy-foreground">{mm}:{ss}</span>
                <span className="mt-2 text-sm text-navy-muted">Block {blocks + (phase === "focus" ? 1 : 0)} · long break every {FOCUS_DEFAULTS.longEvery}</span>
              </div>
            </div>
            <div className="mt-8 flex items-center gap-3">
              <Button variant="glass" size="icon" className="size-12 rounded-full" onClick={reset} aria-label="Reset timer"><RotateCcw /></Button>
              <Button variant="electric" className="h-16 w-40 rounded-full text-base" onClick={toggle}>
                {running ? <><Pause /> Pause</> : <><Play /> {remaining === total ? "Start" : "Resume"}</>}
              </Button>
              <Button variant="glass" size="icon" className="size-12 rounded-full" onClick={() => finishPhase(false)} aria-label="Skip to next phase"><SkipForward /></Button>
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="space-y-4 rounded-2xl border bg-card p-5 shadow-card">
            <h2 className="text-lg font-bold">Session settings</h2>
            <div className="space-y-2">
              <Label>Studying</Label>
              <SubjectSelect value={subjectId} onChange={setSubjectId} placeholder="General study" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(["focus", "short", "long"] as FocusPhase[]).map((p) => (
                <div key={p} className="space-y-1">
                  <Label htmlFor={`d-${p}`} className="text-xs">{PHASE_LABEL[p]}</Label>
                  <Input id={`d-${p}`} type="number" min={1} max={180} value={durations[p]} onChange={(e) => setDuration(p, Number(e.target.value))} />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl bg-muted p-3">
              <Label htmlFor="rem" className="flex items-center gap-2"><Bell className="size-4 text-electric" /> Break reminders</Label>
              <Switch id="rem" checked={reminders} onCheckedChange={setReminders} />
            </div>
          </section>

          <div className="grid grid-cols-2 gap-4">
            <StatCard label="Today" value={formatMinutes(todayMin)} hint={`${todays.length} session(s)`} icon={<Timer className="size-4" />} />
            <StatCard label="Streak" value={`${streak}d`} hint="days with focus" icon={<Flame className="size-4" />} />
          </div>

          <section className="rounded-2xl border bg-card p-5 shadow-card">
            <h2 className="mb-4 text-lg font-bold">Daily focus</h2>
            <div className="flex h-32 items-end gap-2">
              {perDay.map((m, i) => (
                <div key={days[i]} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex w-full flex-1 items-end">
                    <div className={cn("w-full rounded-t-md", days[i] === today ? "bg-gradient-electric" : "bg-electric/30")} style={{ height: `${Math.max(4, (m / maxDay) * 100)}%` }} title={formatMinutes(m)} />
                  </div>
                  <span className="text-[10px] font-semibold text-muted-foreground">{format(new Date(days[i] + "T00:00:00"), "EEEEE")}</span>
                </div>
              ))}
            </div>
            {todays.length > 0 && (
              <ul className="mt-4 space-y-1.5 border-t pt-4">
                {todays.slice(0, 6).map((s) => {
                  const sub = s.subject_id ? subjectById.get(s.subject_id) : undefined;
                  return (
                    <li key={s.id} className="flex items-center gap-2 text-sm">
                      {sub ? <SubjectDot color={sub.color} /> : <span className="size-2.5" />}
                      <span className="flex-1">{sub?.name ?? "General study"}</span>
                      <span className="text-muted-foreground">{format(new Date(s.completed_at), "HH:mm")} · {s.duration_minutes}m</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
