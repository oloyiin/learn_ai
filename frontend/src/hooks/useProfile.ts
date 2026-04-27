import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export type Profile = {
  id: string;
  username: string | null;
  fullName: string | null;
  streakCount: number;
  createdAt: string;
};

type UseProfileState = {
  profile: Profile | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  updateProfile: (input: { username: string }) => Promise<void>;
};

function deriveUsername(email: string | null | undefined, userId: string): string {
  if (email && email.includes("@")) {
    const [local] = email.split("@");
    if (local && local.length >= 3) {
      return local.toLowerCase();
    }
  }
  return `user-${userId.slice(0, 8)}`;
}

function mapProfile(raw: {
  id: string;
  username: string | null;
  full_name: string | null;
  streak_count: number | null;
  created_at: string;
}): Profile {
  return {
    id: raw.id,
    username: raw.username,
    fullName: raw.full_name,
    streakCount: raw.streak_count ?? 0,
    createdAt: raw.created_at
  };
}

export function useEnsureProfile(userId: string | undefined, email?: string | null): UseProfileState {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data: existing, error: fetchError } = await supabase
        .from("profiles")
        .select("id,username,full_name,streak_count,created_at")
        .eq("id", userId)
        .maybeSingle();

      if (fetchError) {
        throw fetchError;
      }

      if (existing) {
        setProfile(mapProfile(existing));
        return;
      }

      const baseUsername = deriveUsername(email, userId);
      let candidate = baseUsername;
      let attempts = 0;
      // Try a few variants in case of collision.
      while (attempts < 3) {
        const { data: inserted, error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: userId,
            username: candidate,
            full_name: null
          })
          .select("id,username,full_name,streak_count,created_at")
          .single();

        if (!insertError && inserted) {
          setProfile(mapProfile(inserted));
          return;
        }

        if (insertError && insertError.code === "23505") {
          attempts += 1;
          candidate = `${baseUsername}-${attempts + 1}`;
          continue;
        }

        if (insertError) {
          throw insertError;
        }
      }

      throw new Error("We could not create your profile. Please try again.");
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading your profile.";
      setError(message);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  }, [email, userId]);

  useEffect(() => {
    fetchProfile().catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading your profile.";
      setError(message);
      setIsLoading(false);
    });
  }, [fetchProfile]);

  const updateProfile = useCallback(
    async ({ username }: { username: string }) => {
      if (!userId) {
        throw new Error("You must be signed in to update your profile.");
      }
      const trimmed = username.trim();
      if (!trimmed) {
        throw new Error("Username cannot be empty.");
      }

      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({ username: trimmed })
        .eq("id", userId)
        .select("id,username,full_name,streak_count,created_at")
        .single();

      if (updateError) {
        if (updateError.code === "23505") {
          throw new Error("That username is taken. Try another one.");
        }
        throw new Error(updateError.message);
      }

      if (data) {
        setProfile(mapProfile(data));
      }
    },
    [userId]
  );

  return {
    profile,
    isLoading,
    error,
    refresh: () => fetchProfile(),
    updateProfile
  };
}
