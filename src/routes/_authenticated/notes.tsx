import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { format } from "date-fns";
import { BookOpenText, FileUp, Layers, Lightbulb, ListChecks, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { analyzeNotes, generateFlashcards } from "@/lib/ai.functions";
import { notesQuery, subjectsQuery, type Note } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SubjectSelect } from "@/components/subject-select";
import { SubjectDot } from "@/components/subject-dot";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notes")({
  head: () => ({
    meta: [
      { title: "AI Notes Assistant — STUDORA" },
      { name: "description", content: "Upload study notes to get summaries, key points and revision material." },
      { property: "og:title", content: "AI Notes Assistant — STUDORA" },
      { property: "og:description", content: "Summaries, key points and revision questions from your notes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) =>
    Promise.all([qc.ensureQueryData(notesQuery), qc.ensureQueryData(subjectsQuery)]),
  component: NotesPage,
});

type Revision = { question: string; answer: string };

function NotesPage() {
  const { data: notes } = useSuspenseQuery(notesQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const [selectedId, setSelectedId] = useState<string | "new" | null>(null);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const current = selectedId === "new" ? null : (notes.find((n) => n.id === selectedId) ?? notes[0] ?? null);
  const showEditor = selectedId === "new" || notes.length === 0;

  return (
    <div>
      <PageHeader
        eyebrow="AI Notes Assistant"
        title="Turn notes into revision"
        description="Upload or paste notes — get a summary, the key points and practice questions in seconds."
        actions={<Button variant="electric" onClick={() => setSelectedId("new")}><Plus /> New notes</Button>}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-2">
          {notes.length === 0 && <p className="px-1 text-sm text-muted-foreground">Your saved notes will appear here.</p>}
          {notes.map((n) => {
            const s = n.subject_id ? subjectById.get(n.subject_id) : undefined;
            const active = !showEditor && current?.id === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setSelectedId(n.id)}
                className={cn("w-full rounded-xl border p-3 text-left transition-all", active ? "border-electric/50 bg-electric-soft shadow-sm" : "bg-card hover:border-electric/30")}
              >
                <p className="truncate font-semibold">{n.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  {s && <><SubjectDot color={s.color} /> {s.name} ·</>}
                  {format(new Date(n.created_at), "d MMM")}
                  {n.summary && <Sparkles className="ml-auto size-3 text-electric" />}
                </p>
              </button>
            );
          })}
        </aside>
        {showEditor ? (
          <NoteEditor onSaved={(id) => setSelectedId(id)} />
        ) : current ? (
          <NoteView key={current.id} note={current} onDeleted={() => setSelectedId(null)} />
        ) : null}
      </div>
    </div>
  );
}

function NoteEditor({ onSaved }: { onSaved: (id: string) => void }) {
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeNotes);
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "ai" | null>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 1_000_000) { toast.error("That file is too large. Use a text file under 1 MB."); return; }
    const text = await f.text();
    setContent(text);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    toast.success(`Loaded ${f.name}`);
  }

  async function save(withAi: boolean) {
    if (content.trim().length < 20) { toast.error("Add at least a few sentences of notes."); return; }
    setBusy(withAi ? "ai" : "save");
    try {
      let extra: { summary?: string; key_points?: string[]; revision_questions?: Revision[] } = {};
      if (withAi) extra = await analyze({ data: { title, content } });
      const { data, error } = await supabase
        .from("notes")
        .insert({ title: title.trim() || "Untitled notes", content, subject_id: subjectId, ...extra })
        .select("id")
        .single();
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["notes"] });
      toast.success(withAi ? "Notes analysed and saved" : "Notes saved");
      onSaved(data.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="n-title">Title</Label>
          <Input id="n-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chapter 3 — Thermodynamics" />
        </div>
        <div className="space-y-2">
          <Label>Subject</Label>
          <SubjectSelect value={subjectId} onChange={setSubjectId} />
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="n-content">Notes</Label>
          <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.csv,text/plain" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
            <FileUp /> Upload text file
          </Button>
        </div>
        <Textarea id="n-content" className="min-h-80 font-mono text-sm" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Paste your notes here, or upload a .txt / .md file…" />
        <p className="text-xs text-muted-foreground">{content.length.toLocaleString()} characters</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="electric" onClick={() => save(true)} disabled={!!busy}>
          {busy === "ai" ? <><Loader2 className="animate-spin" /> Analysing…</> : <><Sparkles /> Save & analyse with AI</>}
        </Button>
        <Button variant="outline" onClick={() => save(false)} disabled={!!busy}>Save only</Button>
      </div>
    </div>
  );
}

function NoteView({ note, onDeleted }: { note: Note; onDeleted: () => void }) {
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeNotes);
  const makeCards = useServerFn(generateFlashcards);
  const [busy, setBusy] = useState<"ai" | "cards" | null>(null);
  const keyPoints = (note.key_points as string[] | null) ?? [];
  const revision = (note.revision_questions as Revision[] | null) ?? [];

  async function runAnalysis() {
    setBusy("ai");
    try {
      const res = await analyze({ data: { title: note.title, content: note.content } });
      const { error } = await supabase.from("notes").update({ ...res, updated_at: new Date().toISOString() }).eq("id", note.id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["notes"] });
      toast.success("Revision material ready");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toFlashcards() {
    setBusy("cards");
    try {
      const res = await makeCards({ data: { text: note.content.slice(0, 20000), count: 12 } });
      const { error } = await supabase
        .from("flashcards")
        .insert(res.cards.map((c) => ({ ...c, deck: note.title, subject_id: note.subject_id })));
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["flashcards"] });
      toast.success(`${res.cards.length} flashcards added to the “${note.title}” deck`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    const { error } = await supabase.from("notes").delete().eq("id", note.id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["notes"] });
    onDeleted();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">{note.title}</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={toFlashcards} disabled={!!busy}>
            {busy === "cards" ? <Loader2 className="animate-spin" /> : <Layers />} Make flashcards
          </Button>
          <Button variant="electric" onClick={runAnalysis} disabled={!!busy}>
            {busy === "ai" ? <Loader2 className="animate-spin" /> : <Sparkles />} {note.summary ? "Re-analyse" : "Analyse with AI"}
          </Button>
          <Button variant="ghost" size="icon" onClick={remove} aria-label="Delete notes"><Trash2 /></Button>
        </div>
      </div>

      {note.summary ? (
        <>
          <section className="relative overflow-hidden rounded-2xl bg-gradient-navy p-6 shadow-elevated">
            <div className="absolute inset-0 bg-glow opacity-60" />
            <div className="relative">
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-electric"><BookOpenText className="size-4" /> Summary</p>
              <p className="whitespace-pre-line leading-relaxed text-navy-foreground">{note.summary}</p>
            </div>
          </section>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <section className="rounded-2xl border bg-card p-6 shadow-card">
              <h3 className="mb-4 flex items-center gap-2 text-lg font-bold"><Lightbulb className="size-5 text-electric" /> Key points</h3>
              <ul className="space-y-3">
                {keyPoints.map((k, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-electric-soft font-display text-xs font-bold text-electric">{i + 1}</span>
                    <span className="pt-0.5">{k}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border bg-card p-6 shadow-card">
              <h3 className="mb-2 flex items-center gap-2 text-lg font-bold"><ListChecks className="size-5 text-electric" /> Revision questions</h3>
              <Accordion type="multiple">
                {revision.map((r, i) => (
                  <AccordionItem key={i} value={String(i)}>
                    <AccordionTrigger className="text-left text-sm font-semibold">{r.question}</AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground">{r.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          </div>
        </>
      ) : (
        <EmptyState icon={<Sparkles />} title="No revision material yet">Click “Analyse with AI” to get a summary, key points and questions.</EmptyState>
      )}

      <details className="rounded-2xl border bg-card p-6 shadow-card">
        <summary className="cursor-pointer font-display font-semibold">Original notes</summary>
        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{note.content}</p>
      </details>
    </div>
  );
}
