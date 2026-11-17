import { describe, expect, it } from "vitest";
import { daysUntil, nextPhase, reviewCard, scoreQuiz, subjectAverages } from "@/lib/study";

describe("quiz scoring", () => {
  it("counts written half-marks and rounds the percentage", () => {
    expect(scoreQuiz([1, 0, 0.5])).toEqual({ total: 3, correct: 1.5, percent: 50 });
  });
});

describe("focus room", () => {
  it("gives a short break after a focus block", () => {
    expect(nextPhase("focus", 1)).toBe("short");
  });
  it("gives a long break after every 4th focus block", () => {
    expect(nextPhase("focus", 4)).toBe("long");
  });
  it("returns to focus after any break", () => {
    expect(nextPhase("long", 4)).toBe("focus");
  });
});

describe("flashcard difficulty", () => {
  it("marks a missed card as difficult", () => {
    expect(reviewCard({ review_count: 5, correct_count: 5 }, false).difficult).toBe(true);
  });
  it("clears difficulty once accuracy reaches 60%", () => {
    expect(reviewCard({ review_count: 4, correct_count: 2 }, true)).toEqual({
      review_count: 5,
      correct_count: 3,
      difficult: false,
    });
  });
});

describe("exam countdown", () => {
  it("counts whole days until the exam", () => {
    expect(daysUntil("2026-11-20", new Date(2026, 10, 17, 22, 0))).toBe(3);
  });
});

describe("subject averages", () => {
  it("averages quiz scores per subject and ignores attempts without a subject", () => {
    const avg = subjectAverages([
      { subject_id: "a", score_percent: 60 },
      { subject_id: "a", score_percent: 81 },
      { subject_id: null, score_percent: 10 },
    ]);
    expect(avg.get("a")).toBe(71);
    expect(avg.size).toBe(1);
  });
});
