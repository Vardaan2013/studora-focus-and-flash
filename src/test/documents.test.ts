import { describe, expect, it } from "vitest";
import { validateDocument, validateExtractedText, MAX_DOCUMENT_BYTES } from "@/lib/documents";
import { onboardingSchema, starterPlan } from "@/lib/onboarding";

describe("Study documents", () => {
  it("accepts PDF study material", () => expect(validateDocument("notes.PDF", 500)).toBe("pdf"));
  it("accepts Word study material", () => expect(validateDocument("notes.docx", 500)).toBe("docx"));
  it("accepts text notes", () => expect(validateDocument("notes.txt", 500)).toBe("txt"));
  it("rejects unsupported binary files instead of reading garbage", () => expect(() => validateDocument("notes.exe", 500)).toThrow());
  it("rejects oversized uploads", () => expect(() => validateDocument("notes.pdf", MAX_DOCUMENT_BYTES + 1)).toThrow());
  it("rejects unreadable scans", () => expect(() => validateExtractedText(" ", 40000)).toThrow("No readable notes"));
  it("never silently truncates study material", () => expect(() => validateExtractedText("a".repeat(40001), 40000)).toThrow());
});

describe("First study plan", () => {
  it("includes the first chapter in three consecutive study days", () => {
    const plan = starterPlan("Cell structure", 30, "2026-12-10");
    expect(plan).toEqual([
      { title: "Read and take notes: Cell structure", date: "2026-12-10", minutes: 30 },
      { title: "Practise and make flashcards: Cell structure", date: "2026-12-11", minutes: 30 },
      { title: "Quiz and revise: Cell structure", date: "2026-12-12", minutes: 30 },
    ]);
  });
  it("requires a first subject", () => expect(onboardingSchema.safeParse({ name: "Riya", subject: "", chapter: "Cells", minutes: 30, start: "2026-12-10" }).success).toBe(false));
  it("rejects impossible dates", () => expect(onboardingSchema.shape.start.safeParse("2026-02-31").success).toBe(false));
});