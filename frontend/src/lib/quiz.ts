// frontend/src/lib/quiz.ts

import { resolveBackend } from "@/lib/aiFlashcards";
import { supabase } from "./supabaseClient";

export type QuizQuestion = {
  question: string;
  options: string[];
  correctOptionIndex?: number | null;
};

export type QuizGenerateRequest = {
  noteTitle: string;
  noteContent: string;
  questionCount?: number;
  withCorrection?: boolean;
};

export type QuizGenerateResponse = {
  quizId: string;
  questions: QuizQuestion[];
};

export type QuizAnswerRequest = {
  quizId: string;
  questionIndex: number;
  answerIndex: number | null;
};

export type QuizAnswerResponse = {
  correct: boolean;
  correctOptionIndex?: number | null;
};

export type QuizFinishResponse = {
  score: number;
  total: number;
  percentage: number;
  streak: number;
};

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const data = await res.json();
      if (typeof data?.message === "string") {
        message = data.message;
      }
    } catch {
      // ignore JSON parse errors
    }
    throw new Error(message);
  }
  return await res.json() as Promise<T>;
}

export async function generateQuiz(
  payload: QuizGenerateRequest
): Promise<QuizGenerateResponse> {
  const backend = resolveBackend();

  const url =
    backend.baseUrl.length > 0
      ? `${backend.baseUrl}/api/quiz/generate`
      : "/api/quiz/generate";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return handleResponse<QuizGenerateResponse>(res);
}

// Do the same pattern for other calls if you have them:
export async function submitQuizAnswer(
  payload: QuizAnswerRequest
): Promise<QuizAnswerResponse> {
  const backend = resolveBackend();
  const url =
    backend.baseUrl.length > 0
      ? `${backend.baseUrl}/api/quiz/answer`
      : "/api/quiz/answer";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return handleResponse<QuizAnswerResponse>(res);
}

export async function finishQuiz(
  quizId: string,
  answers: QuizAnswerRequest[],
  userId: string // <-- pass the userId
): Promise<QuizFinishResponse> {
  const backend = resolveBackend();
  const url =
    backend.baseUrl.length > 0
      ? `${backend.baseUrl}/api/quiz/finish/${encodeURIComponent(quizId)}`
      : `/api/quiz/finish/${encodeURIComponent(quizId)}`;

  // call backend to compute score
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(answers),
  });

  const result = await handleResponse<{
    score: number;
    total: number;
    percentage: number;
  }>(res);

  // Update streak directly in Supabase
  const streak = await updateStreak(userId);

  // Return combined result
  return { ...result, streak };
}

async function updateStreak(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from("profiles")
    .select("streak_count, streak_updated_at")
    .eq("id", userId)
    .single();

  if (error) throw error;

  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  let newStreak = 1;

  if (data) {
    const lastDate = data.streak_updated_at?.slice(0, 10);
    if (lastDate === today) {
      newStreak = data.streak_count; // already counted today
    } else if (
      lastDate &&
      new Date(lastDate).getTime() === new Date(today).getTime() - 86400000
    ) {
      newStreak = data.streak_count + 1; // consecutive day
    }
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ streak_count: newStreak, streak_updated_at: today })
    .eq("id", userId);

  if (updateError) throw updateError;

  return newStreak;
}
