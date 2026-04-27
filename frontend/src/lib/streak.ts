// frontend/src/lib/streak.ts
import { supabase } from "./supabaseClient";

export async function updateStreak(userId: string) {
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