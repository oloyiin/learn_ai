/// <reference types="vitest" />

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  generateQuiz,
  submitQuizAnswer,
  finishQuiz,
  type QuizGenerateResponse,
  type QuizAnswerResponse,
} from "./quiz";
import { resolveBackend } from "@/lib/aiFlashcards";

vi.mock("@/lib/aiFlashcards", () => ({
  resolveBackend: vi.fn(),
}));

const {
  mockSelectSingle,
  mockSelectEq,
  mockSelect,
  mockUpdateEq,
  mockUpdate,
  mockFrom,
} = vi.hoisted(() => {
  const hoistedSelectSingle = vi.fn();
  const hoistedSelectEq = vi.fn(() => ({ single: hoistedSelectSingle }));
  const hoistedSelect = vi.fn(() => ({ eq: hoistedSelectEq }));
  const hoistedUpdateEq = vi.fn(() => ({ error: null }));
  const hoistedUpdate = vi.fn(() => ({ eq: hoistedUpdateEq }));
  const hoistedFrom = vi.fn(() => ({
    select: hoistedSelect,
    update: hoistedUpdate,
  }));

  return {
    mockSelectSingle: hoistedSelectSingle,
    mockSelectEq: hoistedSelectEq,
    mockSelect: hoistedSelect,
    mockUpdateEq: hoistedUpdateEq,
    mockUpdate: hoistedUpdate,
    mockFrom: hoistedFrom,
  };
});

vi.mock("./supabaseClient", () => ({
  supabase: {
    from: mockFrom,
  },
}));

const mockedResolveBackend = resolveBackend as unknown as { mockReturnValue: (v: any) => void };

describe("quiz API helpers", () => {
  const backend = { baseUrl: "https://api.example.com" };

  beforeEach(() => {
    mockedResolveBackend.mockReturnValue(backend);
    vi.spyOn(global, "fetch");
    mockFrom.mockClear();
    mockSelect.mockClear();
    mockSelectEq.mockClear();
    mockSelectSingle.mockClear();
    mockUpdate.mockClear();
    mockUpdateEq.mockClear();

    mockSelectSingle.mockReturnValue({
      data: { streak_count: 0, streak_updated_at: null },
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generateQuiz sends POST and returns data on success", async () => {
    const payload = {
      noteTitle: "Title",
      noteContent: "Content",
      questionCount: 5,
      withCorrection: true,
    };

    const fakeResponse: QuizGenerateResponse = {
      quizId: "quiz-123",
      questions: [{ question: "Q1", answer: null }],
    };

    (fetch as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => fakeResponse,
    } as Response);

    const result = await generateQuiz(payload);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/api/quiz/generate",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );
    expect(result).toEqual(fakeResponse);
  });

  it("generateQuiz throws on non-OK response", async () => {
    const payload = { noteTitle: "T", noteContent: "C" };

    (fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ message: "Bad request" }),
    } as Response);

    await expect(generateQuiz(payload)).rejects.toThrow("Bad request");
  });

  it("submitQuizAnswer sends POST and returns data", async () => {
    const payload = { quizId: "q1", questionIndex: 0, answerIndex: 2 };

    const fakeResponse: QuizAnswerResponse = {
      correct: true,
      correctOptionIndex: 2,
    };

    (fetch as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => fakeResponse,
    } as Response);

    const result = await submitQuizAnswer(payload);

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/api/quiz/answer",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );
    expect(result).toEqual(fakeResponse);
  });

  it("finishQuiz sends POST with answers and returns data", async () => {
    const quizId = "quiz-xyz";
    const answers = [{ quizId, questionIndex: 0, answerIndex: 1 }];

    const backendResponse = {
      score: 1,
      total: 1,
      percentage: 100,
    };

    (fetch as any).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => backendResponse,
    } as Response);

    const result = await finishQuiz(quizId, answers, "user-123");

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.com/api/quiz/finish/quiz-xyz",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      }),
    );
    expect(mockFrom).toHaveBeenCalledWith("profiles");
    expect(result).toEqual({ ...backendResponse, streak: 1 });
  });
});
