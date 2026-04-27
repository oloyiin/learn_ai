// frontend/src/components/dashboard/DashboardHeader.tsx
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient"; // your existing Supabase client
import { finishQuiz } from "@/lib/quiz";

type DashboardHeaderProps = {
  welcomeMessage: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  streak: number;
  onStreakUpdate?: (newStreak: number) => void;
};

export function DashboardHeader({
  welcomeMessage,
  isRefreshing,
  onRefresh,
  streak,
  onStreakUpdate,
}: DashboardHeaderProps) {

  // Fetch streak on component mount
  useEffect(() => {
    async function fetchStreak() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) return;

      const { data, error } = await supabase
        .from("profiles")
        .select("streak_count")
        .eq("id", user.id)
        .single();

      if (error) console.error("Error fetching streak:", error.message);
      else if (onStreakUpdate) onStreakUpdate(data.streak_count);
    }

    fetchStreak();
  }, [onStreakUpdate]);

  // Function to call after finishing a quiz
  async function handleQuizFinish(quizId: string, answers: any[]) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    // Call backend to finish quiz
    const result = await finishQuiz(quizId, answers, user.id);

    // Update local streak state
    if (onStreakUpdate) {
      onStreakUpdate(result.streak);
    };
  }

  return (
    <header className="notes-hero">
      <div className="notes-hero__text">
        <p className="notes-hero__eyebrow">Workspace overview</p>
        <h2>{welcomeMessage}</h2>
        <p>
          All of your folders, notes, and flashcards stay in sync with Supabase.
          Jump back into work or create something new with the quick shortcuts
          on the right.
        </p>
      </div>
      <div className="notes-hero__actions">
        <button
          type="button"
          className="notes-hero-card notes-hero-card--ghost"
          onClick={onRefresh}
          disabled={isRefreshing}
        >
          <span className="notes-hero-card__label">
            {isRefreshing ? "Refreshing…" : "Refresh workspace"}
          </span>
          <span className="notes-hero-card__hint">
            Pull the latest folders, notes, and cards.
          </span>
        </button>
      </div>

      {/* Streak displayed in the corner */}
      <div
        style={{
          position: "absolute",
          top: "2rem",
          right: "9rem",
          backgroundColor: "#f0f0f0",
          padding: "0.5rem 1rem",
          borderRadius: "1rem",
          fontWeight: "bold",
          color: "#111",
        }}
      >
        🔥 Streak: {streak}
      </div>
    </header>
  );
}