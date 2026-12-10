import { z } from "zod";
import { addDays, format } from "date-fns";

export const onboardingSchema = z.object({
  name: z.string().trim().min(1).max(100),
  subject: z.string().trim().min(2).max(100),
  chapter: z.string().trim().min(2).max(200),
  minutes: z.number().int().min(15).max(240),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(value + "T12:00:00");
    return !Number.isNaN(date.getTime()) && format(date, "yyyy-MM-dd") === value;
  }, "Choose a valid start date"),
});

export function starterPlan(chapter: string, minutes: number, start: string) {
  return ["Read and take notes", "Practise and make flashcards", "Quiz and revise"].map((activity, i) => ({
    title: `${activity}: ${chapter.trim()}`,
    date: format(addDays(new Date(start + "T12:00:00"), i), "yyyy-MM-dd"),
    minutes,
  }));
}