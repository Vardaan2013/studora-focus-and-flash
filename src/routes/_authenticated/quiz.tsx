import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, ArrowRight, BrainCircuit, Check, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateQuiz, gradeWrittenAnswers } from "@/lib/ai.functions";
import { quizAttemptsQuery, subjectsQuery } from "@/lib/queries";
import { scoreQuiz, type GeneratedQuestion } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/page-header";
import { SubjectSelect } from "@/components/subject-select";
import { SubjectDot } from "@/components/subject-dot";
import { cn } from "@/lib/utils";
import { DocumentUpload } from "@/components/document-upload";

export const Route = createFileRoute("/_authenticated/quiz")({
  head: () => ({
    meta: [
      { title: "AI Quiz Generator — STUDORA" },
      { name: "description", content: "Generate quizzes on any topic with multiple-choice and written questions, scored with explanations." },
      { property: "og:title", content: "AI Quiz Generator — STUDORA" },
      { property: "og:description", content: "AI quizzes on any topic, any difficulty." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([qc.ensureQueryData(subjectsQuery), qc.ensureQueryData(quizAttemptsQuery)]),
  component: QuizPage,
});

type Difficulty = "easy" | "medium" | "hard";
type Format = "mixed" | "mcq" | "written";
type Result = { score: number; feedback: string };

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-xl bg-muted p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={cn("rounded-lg py-2 text-sm font-semibold transition-all", value === o.v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

function QuizPage() {
  const qc = useQueryClient();
  const { data: attempts } = useSuspenseQuery(quizAttemptsQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const generate = useServerFn(generateQuiz);
  const grade = useServerFn(gradeWrittenAnswers);

  const [topic, setTopic] = useState("");
  const [source, setSource] = useState("");
  const [reading, setReading] = useState(false);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [format, setFormat] = useState<Format>("mixed");
  const [count, setCount] = useState(8);
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState<GeneratedQuestion[] | null>(null);
  const [answers, setAnswers] = useState<(number | string | null)[]>([]);
  const [idx, setIdx] = useState(0);
  const [grading, setGrading] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  async function start(e: React.FormEvent) {
    e.preventDefault();
    if (topic.trim().length < 2) { toast.error("Enter a topic for your quiz."); return; }
    setLoading(true);
    try {
      const res = await generate({ data: { topic: topic.trim(), difficulty, count, format, source } });
      setQuestions(res.questions);
      setAnswers(res.questions.map(() => null));
      setIdx(0);
      setResults(null);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!questions) return;
    setGrading(true);
    try {
      const written = questions
        .map((q, i) => ({ q, i }))
        .filter(({ q }) => q.type === "written");
      let writtenResults: Result[] = [];
      if (written.length) {
        const res = await grade({
          data: {
            items: written.map(({ q, i }) => ({
              question: q.question,
              modelAnswer: q.model_answer,
              userAnswer: String(answers[i] ?? ""),
            })),
          },
        });
        writtenResults = res.results;
      }
      const all: Result[] = questions.map((q, i) => {
        if (q.type === "mcq") {
          const ok = answers[i] === q.correct_index;
          return { score: ok ? 1 : 0, feedback: "" };
        }
        return writtenResults[written.findIndex((w) => w.i === i)] ?? { score: 0, feedback: "" };
      });
      setResults(all);
      const s = scoreQuiz(all.map((r) => r.score));
      const { error } = await supabase.from("quiz_attempts").insert({
        topic: topic.trim(),
        subject_id: subjectId,
        difficulty,
        total_questions: s.total,
        correct_answers: s.correct,
        score_percent: s.percent,
      });
      if (error) toast.error("Couldn't save your score: " + error.message);
      qc.invalidateQueries({ queryKey: ["quiz_attempts"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setGrading(false);
    }
  }

  function reset() {
    setQuestions(null);
    setResults(null);
    setAnswers([]);
  }

  const sidebar = (
    <aside className="rounded-2xl border bg-card p-5 shadow-card">
      <h2 className="mb-3 text-lg font-bold">Recent quizzes</h2>
      {attempts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Your scores will appear here.</p>
      ) : (
        <ul className="space-y-2">
          {attempts.slice(0, 8).map((a) => {
            const s = a.subject_id ? subjectById.get(a.subject_id) : undefined;
            return (
              <li key={a.id} className="flex items-center gap-3 rounded-xl border p-2.5">
                <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold", a.score_percent >= 70 ? "bg-success-soft text-success" : a.score_percent >= 50 ? "bg-warning-soft text-warning" : "bg-destructive/10 text-destructive")}>
                  {a.score_percent}%
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{a.topic}</p>
                  <p className="flex items-center gap-1.5 text-xs capitalize text-muted-foreground">
                    {s && <SubjectDot color={s.color} />}
                    {a.difficulty} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );

  if (!questions) {
    return (
      <div>
        <PageHeader eyebrow="AI Quiz Generator" title="Test yourself on anything" description="Pick a topic and difficulty — the AI writes the questions, scores your answers and explains every one." />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <form onSubmit={start} className="space-y-6 rounded-2xl border bg-card p-6 shadow-card sm:p-8">
            <div className="space-y-2">
              <Label htmlFor="topic">Topic</Label>
              <Input id="topic" className="h-12 text-base" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Photosynthesis, World War II causes, Integration by parts" />
            </div>
            <div className="space-y-3">
              <Label htmlFor="quiz-source">Study material (optional)</Label>
              <DocumentUpload maxCharacters={40000} disabled={loading} onBusyChange={setReading} onLoaded={(text, name) => { setSource(text); if (!topic) setTopic(name.slice(0, 300)); }} />
              <Textarea id="quiz-source" className="min-h-40" maxLength={40000} value={source} onChange={(e) => setSource(e.target.value)} placeholder="Paste notes or upload a document to create a quiz from your material…" disabled={loading || reading} />
              <p className="text-xs text-muted-foreground">{source.length.toLocaleString()} / 40,000 characters</p>
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Subject (for analytics)</Label>
                <SubjectSelect value={subjectId} onChange={setSubjectId} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="count">Number of questions: {count}</Label>
                <input id="count" type="range" min={3} max={15} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-electric" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Difficulty</Label>
              <Segmented value={difficulty} onChange={setDifficulty} options={[{ v: "easy", l: "Easy" }, { v: "medium", l: "Medium" }, { v: "hard", l: "Hard" }]} />
            </div>
            <div className="space-y-2">
              <Label>Question types</Label>
              <Segmented value={format} onChange={setFormat} options={[{ v: "mixed", l: "Mixed" }, { v: "mcq", l: "Multiple choice" }, { v: "written", l: "Written" }]} />
            </div>
            <Button type="submit" variant="electric" size="lg" className="w-full" disabled={loading || reading}>
              {loading ? <><Loader2 className="animate-spin" /> Writing your quiz…</> : <><Sparkles /> Generate quiz</>}
            </Button>
          </form>
          {sidebar}
        </div>
      </div>
    );
  }

  if (results) {
    const s = scoreQuiz(results.map((r) => r.score));
    return (
      <div>
        <PageHeader eyebrow="Quiz results" title={topic} actions={<Button variant="electric" onClick={reset}><RotateCcw /> New quiz</Button>} />
        <div className="mb-6 flex flex-col items-center gap-2 rounded-3xl bg-gradient-navy p-8 text-center shadow-elevated">
          <p className="text-sm font-semibold text-navy-muted">Your score</p>
          <p className="font-display text-6xl font-extrabold text-gradient-electric">{s.percent}%</p>
          <p className="text-navy-muted">
            {s.correct} of {s.total} correct · <span className="capitalize">{difficulty}</span>
          </p>
        </div>
        <div className="space-y-4">
          {questions.map((q, i) => {
            const r = results[i] ?? { score: 0, feedback: "" };
            return (
              <div key={i} className="rounded-2xl border bg-card p-5 shadow-card">
                <div className="flex items-start gap-3">
                  <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", r.score === 1 ? "bg-success-soft text-success" : r.score > 0 ? "bg-warning-soft text-warning" : "bg-destructive/10 text-destructive")}>
                    {r.score === 1 ? <Check className="size-4" /> : r.score > 0 ? <span className="text-xs font-bold">½</span> : <X className="size-4" />}
                  </span>
                  <div className="flex-1 space-y-2">
                    <p className="font-semibold">{i + 1}. {q.question}</p>
                    {q.type === "mcq" ? (
                      <p className="text-sm">
                        Your answer: <span className="font-semibold">{typeof answers[i] === "number" ? q.options[answers[i] as number] : "—"}</span>
                        {r.score !== 1 && <> · Correct: <span className="font-semibold text-success">{q.options[q.correct_index ?? 0]}</span></>}
                      </p>
                    ) : (
                      <>
                        <p className="text-sm">Your answer: <span className="font-semibold">{String(answers[i] || "—")}</span></p>
                        <p className="text-sm">Model answer: <span className="font-semibold text-success">{q.model_answer}</span></p>
                        {r.feedback && <p className="text-sm italic text-muted-foreground">{r.feedback}</p>}
                      </>
                    )}
                    <p className="rounded-xl bg-electric-soft p-3 text-sm text-accent-foreground">{q.explanation}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const q = questions[idx] ?? questions[0];
  if (!q) return null;
  const answered = answers.filter((a) => a !== null && a !== "").length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" onClick={reset}><ArrowLeft /> Exit</Button>
        <p className="text-sm font-semibold text-muted-foreground">
          Question {idx + 1} of {questions.length} · {answered} answered
        </p>
      </div>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-gradient-electric transition-all" style={{ width: `${((idx + 1) / questions.length) * 100}%` }} />
      </div>
      <div className="rounded-3xl border bg-card p-6 shadow-card sm:p-8">
        <span className="rounded-full bg-electric-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-electric">
          {q.type === "mcq" ? "Multiple choice" : "Written answer"}
        </span>
        <h2 className="mt-4 text-2xl leading-snug font-bold">{q.question}</h2>
        {q.type === "mcq" ? (
          <div className="mt-6 grid gap-3">
            {q.options.map((o, oi) => (
              <button
                key={oi}
                onClick={() => setAnswers(answers.map((a, ai) => (ai === idx ? oi : a)))}
                className={cn(
                  "flex items-center gap-3 rounded-xl border-2 p-4 text-left font-medium transition-all",
                  answers[idx] === oi ? "border-electric bg-electric-soft" : "border-border hover:border-electric/40",
                )}
              >
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold", answers[idx] === oi ? "bg-gradient-electric text-electric-foreground" : "bg-muted")}>
                  {String.fromCharCode(65 + oi)}
                </span>
                {o}
              </button>
            ))}
          </div>
        ) : (
          <Textarea
            className="mt-6 min-h-36 text-base"
            placeholder="Type your answer…"
            value={String(answers[idx] ?? "")}
            onChange={(e) => setAnswers(answers.map((a, ai) => (ai === idx ? e.target.value : a)))}
          />
        )}
        <div className="mt-8 flex justify-between">
          <Button variant="outline" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ArrowLeft /> Back</Button>
          {idx < questions.length - 1 ? (
            <Button variant="electric" onClick={() => setIdx(idx + 1)}>Next <ArrowRight /></Button>
          ) : (
            <Button variant="electric" onClick={submit} disabled={grading}>
              {grading ? <><Loader2 className="animate-spin" /> Scoring…</> : <><BrainCircuit /> Submit quiz</>}
            </Button>
          )}
        </div>
      </div>
      {questions.length > 1 && (
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {questions.map((_, i) => (
            <button key={i} onClick={() => setIdx(i)} aria-label={`Go to question ${i + 1}`} className={cn("size-9 rounded-lg font-display text-sm font-bold", i === idx ? "bg-gradient-electric text-electric-foreground" : answers[i] !== null && answers[i] !== "" ? "bg-electric-soft text-electric" : "bg-muted text-muted-foreground")}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
