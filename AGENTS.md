<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- App pages live under `src/routes/_authenticated/` (client-only gate + sidebar shell in its `route.tsx`); `/`, `/auth`, `/reset-password` are the only public pages. Why: all study data is private per student.
- Plain table reads/writes go straight from the browser through the generated Cloud client with per-user RLS, wrapped in `queryOptions` in `src/lib/queries.ts`. Why: one place for query keys and invalidation.
- AI calls only go through `src/lib/ai.functions.ts` (auth-required server functions) using the `generateStructured` helper in `src/lib/ai.server.ts` (streamed, strict JSON schema). Why: keeps the AI key server-side and only signed-in users spend credits.
- Pure study rules (quiz scoring, focus phases, flashcard difficulty, revision threshold) live in `src/lib/study.ts` with tests in `src/test/study.test.ts`. Why: rules stay testable and shared across pages.
- Subject colours are stored as chart token names (`chart-1`…`chart-5`) and mapped to classes in `src/components/subject-dot.tsx`. Why: no hardcoded colours outside the design system.
- Document extraction is shared by quiz, flashcards and notes and dynamically loads browser PDF/Word readers on upload. Why: private source files stay local and browser dependencies never execute during SSR.
- New students are gated into onboarding until their profile is complete; the authenticated complete_onboarding RPC saves their subject and starter tasks atomically and idempotently. Why: failed or repeated setup cannot leave partial or duplicate plans.
