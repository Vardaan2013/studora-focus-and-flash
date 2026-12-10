import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { AlertTriangle, Check, Layers, Loader2, Play, Plus, RotateCcw, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateFlashcards } from "@/lib/ai.functions";
import { flashcardsQuery, type Flashcard } from "@/lib/queries";
import { reviewCard } from "@/lib/study";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader } from "@/components/page-header";
import { SubjectSelect } from "@/components/subject-select";
import { cn } from "@/lib/utils";
import { DocumentUpload } from "@/components/document-upload";

export const Route = createFileRoute("/_authenticated/flashcards")({
  head: () => ({
    meta: [
      { title: "Smart Flashcards — STUDORA" },
      { name: "description", content: "Generate flashcards from notes, save your own and revise the concepts you find difficult." },
      { property: "og:title", content: "Smart Flashcards — STUDORA" },
      { property: "og:description", content: "AI flashcards with revision mode and difficulty tracking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context: { queryClient: qc } }) => qc.ensureQueryData(flashcardsQuery),
  component: FlashcardsPage,
});

function FlashcardsPage() {
  const { data: cards } = useSuspenseQuery(flashcardsQuery);
  const [reviewing, setReviewing] = useState<Flashcard[] | null>(null);
  const [tab, setTab] = useState("decks");
  const decks = useMemo(() => {
    const m = new Map<string, Flashcard[]>();
    for (const c of cards) m.set(c.deck, [...(m.get(c.deck) ?? []), c]);
    return [...m.entries()];
  }, [cards]);
  const difficult = cards.filter((c) => c.difficult);

  if (reviewing) return <ReviewMode cards={reviewing} onExit={() => setReviewing(null)} />;

  return (
    <div>
      <PageHeader
        eyebrow="Smart Flashcards"
        title="Remember more, revise less"
        description="Generate cards from your notes, add your own, and let STUDORA track the ones you find hard."
        actions={
          difficult.length > 0 && (
            <Button variant="electric" onClick={() => setReviewing(shuffle(difficult))}>
              <AlertTriangle /> Revise {difficult.length} difficult
            </Button>
          )
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="decks">My decks</TabsTrigger>
          <TabsTrigger value="generate">Generate from notes</TabsTrigger>
          <TabsTrigger value="add">Add your own</TabsTrigger>
        </TabsList>

        <TabsContent value="decks">
          {decks.length === 0 ? (
            <EmptyState icon={<Layers />} title="No flashcards yet">
              <button className="font-semibold text-electric" onClick={() => setTab("generate")}>Generate some from your notes</button> or add your own.
            </EmptyState>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {decks.map(([deck, list]) => <DeckCard key={deck} deck={deck} cards={list} onReview={() => setReviewing(shuffle(list))} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="generate">
          <GeneratePanel onSaved={() => setTab("decks")} />
        </TabsContent>

        <TabsContent value="add">
          <AddPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function shuffle<T>(arr: T[]) {
  return [...arr].sort(() => Math.random() - 0.5);
}

function DeckCard({ deck, cards, onReview }: { deck: string; cards: Flashcard[]; onReview: () => void }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const hard = cards.filter((c) => c.difficult).length;
  const reviewed = cards.filter((c) => c.review_count > 0).length;
  async function remove(id: string) {
    const { error } = await supabase.from("flashcards").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["flashcards"] });
  }
  return (
    <div className="flex flex-col rounded-2xl border bg-card p-5 shadow-card">
      <div className="relative mb-4 h-24">
        <div className="absolute inset-x-6 top-4 h-20 rounded-xl bg-electric/15" />
        <div className="absolute inset-x-3 top-2 h-20 rounded-xl bg-electric/30" />
        <div className="absolute inset-x-0 top-0 flex h-20 items-center rounded-xl bg-gradient-navy px-4">
          <p className="line-clamp-2 font-display font-semibold text-navy-foreground">{cards[0]?.front}</p>
        </div>
      </div>
      <h3 className="text-lg font-bold">{deck}</h3>
      <p className="text-sm text-muted-foreground">
        {cards.length} cards · {reviewed} reviewed ·{" "}
        <span className={hard ? "font-semibold text-warning" : ""}>{hard} difficult</span>
      </p>
      <div className="mt-4 flex gap-2">
        <Button variant="electric" className="flex-1" onClick={onReview}><Play /> Revise</Button>
        <Button variant="outline" onClick={() => setOpen(!open)}>{open ? "Hide" : "View"}</Button>
      </div>
      {open && (
        <ul className="mt-4 max-h-72 space-y-2 overflow-y-auto">
          {cards.map((c) => (
            <li key={c.id} className="group rounded-xl border p-3 text-sm">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <p className="font-semibold">{c.front}</p>
                  <p className="mt-1 text-muted-foreground">{c.back}</p>
                </div>
                {c.difficult && <AlertTriangle className="size-4 shrink-0 text-warning" aria-label="Difficult" />}
                <button onClick={() => remove(c.id)} className="text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-destructive" aria-label="Delete card">
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GeneratePanel({ onSaved }: { onSaved: () => void }) {
  const qc = useQueryClient();
  const gen = useServerFn(generateFlashcards);
  const [text, setText] = useState("");
  const [reading, setReading] = useState(false);
  const [deck, setDeck] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{ front: string; back: string }[] | null>(null);

  async function run() {
    if (text.trim().length < 10) { toast.error("Paste some notes first."); return; }
    setLoading(true);
    try {
      const res = await gen({ data: { text, count } });
      setPreview(res.cards);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function saveAll() {
    if (!preview) return;
    const name = deck.trim() || "AI deck";
    const { error } = await supabase.from("flashcards").insert(preview.map((c) => ({ ...c, deck: name, subject_id: subjectId })));
    if (error) { toast.error(error.message); return; }
    toast.success(`Saved ${preview.length} cards to “${name}”`);
    qc.invalidateQueries({ queryKey: ["flashcards"] });
    setPreview(null);
    setText("");
    onSaved();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="space-y-4 rounded-2xl border bg-card p-6 shadow-card">
        <div className="space-y-2">
          <Label htmlFor="notes">Your notes</Label>
          <DocumentUpload maxCharacters={20000} disabled={loading} onBusyChange={setReading} onLoaded={(value, name) => { setText(value); setPreview(null); if (!deck) setDeck(name); }} />
          <Textarea id="notes" className="min-h-64" maxLength={20000} disabled={loading || reading} value={text} onChange={(e) => { setText(e.target.value); setPreview(null); }} placeholder="Paste a chapter, lecture notes or a textbook section…" />
          <p className="text-xs text-muted-foreground">{text.length.toLocaleString()} / 20,000 characters</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="deck">Deck name</Label>
            <Input id="deck" value={deck} onChange={(e) => setDeck(e.target.value)} placeholder="Cell biology" />
          </div>
          <div className="space-y-2">
            <Label>Subject</Label>
            <SubjectSelect value={subjectId} onChange={setSubjectId} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="cnt">Cards: {count}</Label>
          <input id="cnt" type="range" min={3} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-electric" />
        </div>
        <Button variant="electric" className="w-full" onClick={run} disabled={loading || reading}>
          {loading ? <><Loader2 className="animate-spin" /> Creating cards…</> : <><Sparkles /> Generate flashcards</>}
        </Button>
      </div>
      <div className="rounded-2xl border bg-card p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">Preview</h3>
          {preview && <Button variant="electric" size="sm" onClick={saveAll}><Check /> Save {preview.length} cards</Button>}
        </div>
        {!preview ? (
          <EmptyState icon={<Sparkles />} title="Cards will appear here">Review them before saving.</EmptyState>
        ) : (
          <ul className="max-h-[480px] space-y-2 overflow-y-auto">
            {preview.map((c, i) => (
              <li key={i} className="group rounded-xl border p-3 text-sm">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <p className="font-semibold">{c.front}</p>
                    <p className="mt-1 text-muted-foreground">{c.back}</p>
                  </div>
                  <button onClick={() => setPreview(preview.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive" aria-label="Remove card">
                    <X className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function AddPanel() {
  const qc = useQueryClient();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [deck, setDeck] = useState("My cards");
  const [subjectId, setSubjectId] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    const { error } = await supabase.from("flashcards").insert({ front: front.trim(), back: back.trim(), deck: deck.trim() || "My cards", subject_id: subjectId });
    if (error) { toast.error(error.message); return; }
    toast.success("Card saved");
    setFront("");
    setBack("");
    qc.invalidateQueries({ queryKey: ["flashcards"] });
  }

  return (
    <form onSubmit={add} className="max-w-2xl space-y-4 rounded-2xl border bg-card p-6 shadow-card">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="a-deck">Deck</Label>
          <Input id="a-deck" value={deck} onChange={(e) => setDeck(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Subject</Label>
          <SubjectSelect value={subjectId} onChange={setSubjectId} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="front">Front (question or term)</Label>
        <Textarea id="front" value={front} onChange={(e) => setFront(e.target.value)} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="back">Back (answer)</Label>
        <Textarea id="back" value={back} onChange={(e) => setBack(e.target.value)} required />
      </div>
      <Button type="submit" variant="electric"><Plus /> Save card</Button>
    </form>
  );
}

function ReviewMode({ cards, onExit }: { cards: Flashcard[]; onExit: () => void }) {
  const qc = useQueryClient();
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const card = cards[i];
  const done = i >= cards.length;

  async function answer(knewIt: boolean) {
    if (!card) return;
    const update = reviewCard(card, knewIt);
    const { error } = await supabase
      .from("flashcards")
      .update({ ...update, last_reviewed_at: new Date().toISOString() })
      .eq("id", card.id);
    if (error) toast.error(error.message);
    if (knewIt) setKnew(knew + 1);
    setFlipped(false);
    setI(i + 1);
    if (i + 1 >= cards.length) qc.invalidateQueries({ queryKey: ["flashcards"] });
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center justify-between">
        <Button variant="ghost" onClick={() => { qc.invalidateQueries({ queryKey: ["flashcards"] }); onExit(); }}>
          <X /> End revision
        </Button>
        <p className="text-sm font-semibold text-muted-foreground">{Math.min(i + 1, cards.length)} / {cards.length}</p>
      </div>
      <div className="mb-8 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-gradient-electric transition-all" style={{ width: `${(i / cards.length) * 100}%` }} />
      </div>
      {done || !card ? (
        <div className="rounded-3xl bg-gradient-navy p-10 text-center shadow-elevated">
          <p className="font-display text-5xl font-extrabold text-gradient-electric">{Math.round((knew / cards.length) * 100)}%</p>
          <p className="mt-2 text-navy-muted">You knew {knew} of {cards.length} cards.</p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="electric" onClick={() => { setI(0); setKnew(0); }}><RotateCcw /> Again</Button>
            <Button variant="glass" onClick={onExit}>Back to decks</Button>
          </div>
        </div>
      ) : (
        <>
          <button onClick={() => setFlipped(!flipped)} className="perspective-1000 block h-80 w-full" aria-label="Flip card">
            <div className={cn("preserve-3d relative h-full w-full transition-transform duration-500", flipped && "rotate-y-180")}>
              <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-gradient-navy p-8 text-center shadow-elevated">
                <span className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-electric">{card.deck}</span>
                <p className="font-display text-2xl font-bold text-navy-foreground">{card.front}</p>
                <span className="mt-6 text-xs text-navy-muted">Tap to reveal</span>
              </div>
              <div className="backface-hidden rotate-y-180 absolute inset-0 flex items-center justify-center rounded-3xl border-2 border-electric/40 bg-card p-8 text-center shadow-elevated">
                <p className="text-xl font-medium">{card.back}</p>
              </div>
            </div>
          </button>
          <div className={cn("mt-6 grid grid-cols-2 gap-3 transition-opacity", flipped ? "opacity-100" : "pointer-events-none opacity-0")}>
            <Button variant="outline" size="lg" onClick={() => answer(false)}><X /> Still learning</Button>
            <Button variant="electric" size="lg" onClick={() => answer(true)}><Check /> I knew it</Button>
          </div>
        </>
      )}
    </div>
  );
}
