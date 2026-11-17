import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  BookOpenText,
  BrainCircuit,
  CalendarDays,
  Layers,
  LayoutDashboard,
  Sparkles,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { userQuery } from "@/lib/queries";
import heroImg from "@/assets/studora-hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "STUDORA — Study smarter, all in one place" },
      {
        name: "description",
        content:
          "STUDORA brings AI quizzes, smart flashcards, notes summaries, a study planner, analytics and a focus timer into one platform for students.",
      },
      { property: "og:title", content: "STUDORA — Study smarter, all in one place" },
      {
        property: "og:description",
        content: "Stop switching between five apps. Plan, learn, revise and track progress in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: LayoutDashboard, title: "My Dashboard", text: "Today's schedule, upcoming exams, pending assignments and daily goals at a glance." },
  { icon: BrainCircuit, title: "AI Quiz Generator", text: "Quizzes on any topic, any difficulty — multiple-choice and written, scored with explanations." },
  { icon: Layers, title: "Smart Flashcards", text: "Turn notes into flashcards, revise in focus mode and track the concepts you find hard." },
  { icon: CalendarDays, title: "Study Planner", text: "Personal timetables with subjects, chapters, exam dates and completed tasks." },
  { icon: BookOpenText, title: "AI Notes Assistant", text: "Upload notes to get summaries, key points and ready-made revision material." },
  { icon: BarChart3, title: "Performance Analytics", text: "Subject-wise scores, weekly progress and the areas that need revision." },
  { icon: Timer, title: "Focus Room", text: "Pomodoro sessions with break reminders and daily focus statistics." },
];

function Landing() {
  const { data: user } = useQuery(userQuery);
  const signedIn = !!user;

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-gradient-navy">
        <div className="absolute inset-0 bg-grid opacity-70 [mask-image:radial-gradient(70%_60%_at_50%_30%,black,transparent)]" />
        <div className="absolute inset-x-0 top-0 h-[520px] bg-glow" />
        <header className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <Logo light />
          <div className="flex items-center gap-2">
            {signedIn ? (
              <Button asChild variant="electric">
                <Link to="/dashboard">
                  Open dashboard <ArrowRight />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="glass" className="hidden sm:inline-flex">
                  <Link to="/auth">Sign in</Link>
                </Button>
                <Button asChild variant="electric">
                  <Link to="/auth">Get started</Link>
                </Button>
              </>
            )}
          </div>
        </header>

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 pt-10 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-16 lg:pb-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-navy-foreground/15 bg-navy-foreground/5 px-3 py-1 text-xs font-semibold text-navy-foreground/90 backdrop-blur">
              <Sparkles className="size-3.5 text-electric" /> AI-powered study platform
            </span>
            <h1 className="mt-6 text-5xl leading-[1.05] font-extrabold text-navy-foreground sm:text-6xl">
              Stop switching apps. <span className="text-gradient-electric">Start mastering.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-muted">
              Notes, quizzes, flashcards, timetables and revision — STUDORA puts your entire study life in one calm, focused place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="electric" size="lg">
                <Link to={signedIn ? "/dashboard" : "/auth"}>
                  {signedIn ? "Go to my dashboard" : "Create free account"} <ArrowRight />
                </Link>
              </Button>
            </div>
            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6">
              {[
                ["7", "tools in one"],
                ["25m", "focus blocks"],
                ["∞", "AI quizzes"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="font-display text-2xl font-bold text-navy-foreground">{v}</dt>
                  <dd className="text-xs text-navy-muted">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative">
            <div className="absolute -inset-6 rounded-[2rem] bg-electric/20 blur-3xl" />
            <img
              src={heroImg}
              alt="Floating study cards, flashcards, a timer and a progress chart"
              width={1536}
              height={1024}
              className="relative animate-float rounded-3xl border border-navy-foreground/10 shadow-elevated"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-electric">Everything you need</p>
          <h2 className="mt-3 text-4xl font-bold">Seven tools. One study flow.</h2>
          <p className="mt-4 text-muted-foreground">
            Every section shares your subjects, so your planner, quizzes and analytics always tell the same story.
          </p>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <div
              key={title}
              className={`group rounded-2xl border bg-card p-6 shadow-card transition-all hover:-translate-y-1 hover:shadow-elevated ${i === 0 ? "lg:col-span-2" : ""}`}
            >
              <div className="flex size-11 items-center justify-center rounded-xl bg-electric-soft text-electric transition-colors group-hover:bg-gradient-electric group-hover:text-electric-foreground">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-navy px-8 py-14 text-center shadow-elevated">
          <div className="absolute inset-0 bg-glow" />
          <div className="relative">
            <h2 className="text-3xl font-bold text-navy-foreground sm:text-4xl">Your next exam starts with today's plan.</h2>
            <p className="mx-auto mt-3 max-w-xl text-navy-muted">Free to start. Set up your subjects in under a minute.</p>
            <Button asChild variant="electric" size="lg" className="mt-8">
              <Link to={signedIn ? "/dashboard" : "/auth"}>
                Start studying <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} STUDORA. Built for students.
      </footer>
    </div>
  );
}
