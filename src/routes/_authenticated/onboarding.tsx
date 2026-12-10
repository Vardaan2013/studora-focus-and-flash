import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, GraduationCap, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/queries";
import { onboardingSchema, starterPlan } from "@/lib/onboarding";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [
    { title: "Welcome to STUDORA — Your first study plan" },
    { name: "description", content: "Set up your first subject and a personal starter study plan." },
    { property: "og:title", content: "Welcome to STUDORA — Your first study plan" },
    { property: "og:description", content: "Start studying with your first subject and a three-day plan." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQuery),
  component: Onboarding,
});

function Onboarding() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile?.display_name ?? "");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [start, setStart] = useState(format(new Date(), "yyyy-MM-dd"));
  const [busy, setBusy] = useState(false);
  async function finish() {
    const parsed = onboardingSchema.safeParse({ name, subject, chapter, minutes, start });
    if (!parsed.success) { toast.error("Add your name, subject, chapter, valid date and a goal between 15 and 240 minutes."); return; }
    setBusy(true);
    try {
      const p = parsed.data;
      const { error } = await supabase.rpc("complete_onboarding", { p_name: p.name, p_subject: p.subject, p_chapter: p.chapter, p_minutes: p.minutes, p_start: p.start });
      if (error) throw error;
      await Promise.all(["profile", "subjects", "study_tasks"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success("Your first study plan is ready");
      await navigate({ to: "/dashboard" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Your plan couldn't be saved. Try again."); }
    finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-2xl space-y-8 py-6">
    <div className="flex items-center gap-3 text-electric"><GraduationCap className="size-9" /><p className="font-display text-xl font-bold">Welcome to STUDORA</p></div>
    <ol className="grid grid-cols-3 gap-2" aria-label="Setup progress">
      {["Welcome", "First subject", "Study plan"].map((label, i) => <li key={label} className={`border-b-2 pb-3 text-sm font-semibold ${i <= step ? "border-electric text-electric" : "border-border text-muted-foreground"}`} aria-current={i === step ? "step" : undefined}>{i + 1}. {label}</li>)}
    </ol>
    {step === 0 && <section className="space-y-6">
      <div><h1 className="text-3xl font-bold">Your next chapter starts here.</h1><p className="mt-3 text-muted-foreground">Welcome aboard. Let’s give your first subject a little time and a clear plan.</p></div>
      <div className="space-y-2"><Label htmlFor="welcome-name">What should we call you?</Label><Input id="welcome-name" autoComplete="given-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></div>
      <Button variant="electric" disabled={!name.trim()} onClick={() => setStep(1)}>Let’s get started <ArrowRight /></Button>
    </section>}
    {step === 1 && <section className="space-y-6">
      <div><h1 className="text-3xl font-bold">What are you studying, {name}?</h1><p className="mt-3 text-muted-foreground">Choose one subject and a chapter you want to work on first.</p></div>
      <div className="space-y-2"><Label htmlFor="first-subject">First subject</Label><Input id="first-subject" maxLength={100} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Biology" /></div>
      <div className="space-y-2"><Label htmlFor="first-chapter">Chapter or topic</Label><Input id="first-chapter" maxLength={200} value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="e.g. Cell structure" /></div>
      <div className="flex justify-between"><Button variant="outline" onClick={() => setStep(0)}><ArrowLeft /> Back</Button><Button variant="electric" disabled={subject.trim().length < 2 || chapter.trim().length < 2} onClick={() => setStep(2)}>Build my plan <ArrowRight /></Button></div>
    </section>}
    {step === 2 && <section className="space-y-6">
      <div><h1 className="text-3xl font-bold">A strong start in {subject}</h1><p className="mt-3 text-muted-foreground">Three days, one chapter, steady progress.</p></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="study-minutes">Daily study goal (minutes)</Label><Input id="study-minutes" type="number" min={15} max={240} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></div>
        <div className="space-y-2"><Label htmlFor="study-start">Start date</Label><Input id="study-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
      </div>
      <ul className="divide-y border-y">{onboardingSchema.shape.start.safeParse(start).success && starterPlan(chapter, minutes, start).map((task) => <li key={task.date} className="flex gap-3 py-4"><BookOpen className="mt-1 size-5 shrink-0 text-electric" /><div><p className="break-words font-semibold">{task.title}</p><p className="text-sm text-muted-foreground">{format(new Date(task.date + "T12:00:00"), "EEE, d MMM")} · {task.minutes} minutes</p></div></li>)}</ul>
      <div className="flex justify-between"><Button variant="outline" disabled={busy} onClick={() => setStep(1)}><ArrowLeft /> Back</Button><Button variant="electric" disabled={busy} onClick={finish}>{busy ? <Loader2 className="animate-spin" /> : <Check />} {busy ? "Saving your plan…" : "Start studying"}</Button></div>
    </section>}
  </div>;
}