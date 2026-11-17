import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Subject = Tables<"subjects">;
export type Exam = Tables<"exams">;
export type StudyTask = Tables<"study_tasks">;
export type QuizAttempt = Tables<"quiz_attempts">;
export type Flashcard = Tables<"flashcards">;
export type Note = Tables<"notes">;
export type FocusSession = Tables<"focus_sessions">;
export type Profile = Tables<"profiles">;

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const userQuery = queryOptions({
  queryKey: ["user"],
  queryFn: async () => {
    const { data } = await supabase.auth.getUser();
    return data.user;
  },
});

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const res = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
    if (res.error) throw new Error(res.error.message);
    return res.data as Profile | null;
  },
});

export const subjectsQuery = queryOptions({
  queryKey: ["subjects"],
  queryFn: async () => must(await supabase.from("subjects").select("*").order("created_at")),
});

export const examsQuery = queryOptions({
  queryKey: ["exams"],
  queryFn: async () => must(await supabase.from("exams").select("*").order("exam_date")),
});

export const tasksQuery = queryOptions({
  queryKey: ["study_tasks"],
  queryFn: async () =>
    must(
      await supabase
        .from("study_tasks")
        .select("*")
        .order("due_date")
        .order("start_time", { nullsFirst: false }),
    ),
});

export const quizAttemptsQuery = queryOptions({
  queryKey: ["quiz_attempts"],
  queryFn: async () =>
    must(await supabase.from("quiz_attempts").select("*").order("created_at", { ascending: false })),
});

export const flashcardsQuery = queryOptions({
  queryKey: ["flashcards"],
  queryFn: async () =>
    must(await supabase.from("flashcards").select("*").order("created_at", { ascending: false })),
});

export const notesQuery = queryOptions({
  queryKey: ["notes"],
  queryFn: async () =>
    must(await supabase.from("notes").select("*").order("created_at", { ascending: false })),
});

export const focusSessionsQuery = queryOptions({
  queryKey: ["focus_sessions"],
  queryFn: async () =>
    must(
      await supabase.from("focus_sessions").select("*").order("completed_at", { ascending: false }).limit(500),
    ),
});

export { must };
