import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

const DEFAULT_DECK_TITLE = "Quick cards";

type RawDeck = {
  id: string;
  title: string;
  folder_id: string;
};

type DeckRelation = RawDeck | RawDeck[] | null;

type RawFlashcard = {
  id: string;
  question: string;
  answer: string;
  hint: string | null;
  created_at: string;
  updated_at: string;
  deck: DeckRelation;
};

export type Flashcard = {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
  updatedAt: string;
  deckId: string | null;
  deckTitle: string | null;
  folderId: string | null;
};

function normaliseDeck(relation: DeckRelation): RawDeck | null {
  if (!relation) {
    return null;
  }
  if (Array.isArray(relation)) {
    return relation[0] ?? null;
  }
  return relation;
}

function mapFlashcard(raw: RawFlashcard): Flashcard {
  const deck = normaliseDeck(raw.deck);

  return {
    id: raw.id,
    question: raw.question,
    answer: raw.answer,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    deckId: deck?.id ?? null,
    deckTitle: deck?.title ?? null,
    folderId: deck?.folder_id ?? null
  };
}

type UseFlashcardsState = {
  flashcards: Flashcard[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createFlashcard: (input: { folderId: string; question: string; answer: string }) => Promise<void>;
  moveFlashcard: (input: { flashcardId: string; folderId: string }) => Promise<void>;
  deleteFlashcard: (flashcardId: string) => Promise<void>;
  updateFlashcard: (flashcardId: string, input: { question: string; answer: string }) => Promise<void>;
};

export function useFlashcards(
  userId: string | undefined,
  folderId: string | null
): UseFlashcardsState {
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFlashcards = useCallback(
    async (options?: { isInitial?: boolean }) => {
      if (!userId || !folderId) {
        setError(null);
        setFlashcards([]);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const isInitial = options?.isInitial ?? false;
      setError(null);
      if (isInitial) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const { data, error: queryError } = await supabase
          .from("flashcards")
          .select("id,question,answer,hint,created_at,updated_at,deck:flashcard_decks!inner(id,title,folder_id)")
          // rely on RLS; do not filter by user_id so shared members can see
          .eq("deck.folder_id", folderId)
          .order("updated_at", { ascending: false });

        if (queryError) {
          throw new Error(queryError.message);
        }

        setFlashcards((data ?? []).map(mapFlashcard));
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "We could not load your flashcards. Please try again.";
        setError(message);
        setFlashcards([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [folderId, userId]
  );

  useEffect(() => {
    fetchFlashcards({ isInitial: true }).catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading flashcards.";
      setError(message);
      setIsLoading(false);
      setIsRefreshing(false);
    });
  }, [fetchFlashcards]);

  const ensureDeck = useCallback(
    async (targetFolderId: string) => {
      if (!userId) {
        throw new Error("You must be signed in to manage flashcards.");
      }

      const { data, error: lookupError } = await supabase
        .from("flashcard_decks")
        .select("id,title,folder_id")
        .eq("folder_id", targetFolderId)
        .eq("title", DEFAULT_DECK_TITLE)
        .maybeSingle();

      if (lookupError) {
        throw new Error(lookupError.message);
      }

      const existing = data ?? undefined;

      if (existing) {
        return existing as RawDeck;
      }

      const { data: created, error: insertError } = await supabase
        .from("flashcard_decks")
        .insert({
          title: DEFAULT_DECK_TITLE,
          description: null,
          folder_id: targetFolderId,
          user_id: userId
        })
        .select("id,title,folder_id")
        .single();

      if (insertError || !created) {
        throw new Error(insertError?.message ?? "Failed to create a new flashcard deck.");
      }

      return created as RawDeck;
    },
    [userId]
  );

  const createFlashcard = useCallback(
    async ({
      folderId: targetFolderId,
      question,
      answer
    }: {
      folderId: string;
      question: string;
      answer: string;
    }) => {
      if (!userId) {
        throw new Error("You must be signed in to create flashcards.");
      }

      const trimmedQuestion = question.trim();
      const trimmedAnswer = answer.trim();

      if (trimmedQuestion.length === 0) {
        throw new Error("Flashcard question cannot be empty.");
      }

      if (trimmedAnswer.length === 0) {
        throw new Error("Flashcard answer cannot be empty.");
      }

      const deck = await ensureDeck(targetFolderId);

      const { error: insertError } = await supabase.from("flashcards").insert({
        user_id: userId,
        deck_id: deck.id,
        question: trimmedQuestion,
        answer: trimmedAnswer
      });

      if (insertError) {
        throw new Error(insertError.message);
      }

      await fetchFlashcards();
    },
    [ensureDeck, fetchFlashcards, userId]
  );

  const moveFlashcard = useCallback(
    async ({ flashcardId, folderId: targetFolderId }: { flashcardId: string; folderId: string }) => {
      if (!userId) {
        throw new Error("You must be signed in to move flashcards.");
      }

      const deck = await ensureDeck(targetFolderId);

      const { error: updateError } = await supabase
        .from("flashcards")
        .update({ deck_id: deck.id })
        .eq("id", flashcardId);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await fetchFlashcards();
    },
    [ensureDeck, fetchFlashcards, userId]
  );

  const deleteFlashcard = useCallback(
    async (flashcardId: string) => {
      if (!userId) {
        throw new Error("You must be signed in to delete flashcards.");
      }

      const { error: deleteError } = await supabase
        .from("flashcards")
        .delete()
        .eq("id", flashcardId);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setFlashcards((previous) => previous.filter((card) => card.id !== flashcardId));
    },
    [userId]
  );

  const updateFlashcard = useCallback(
    async (
      flashcardId: string,
      { question, answer }: { question: string; answer: string }
    ) => {
      if (!userId) {
        throw new Error("You must be signed in to edit flashcards.");
      }

      const trimmedQuestion = question.trim();
      const trimmedAnswer = answer.trim();
      if (!trimmedQuestion) {
        throw new Error("Question cannot be empty.");
      }
      if (!trimmedAnswer) {
        throw new Error("Answer cannot be empty.");
      }

      const payload = {
        question: trimmedQuestion,
        answer: trimmedAnswer
      };

      const { data, error: updateError } = await supabase
        .from("flashcards")
        .update(payload)
        .eq("id", flashcardId)
        .select("id,question,answer,hint,created_at,updated_at,deck:flashcard_decks(id,title,folder_id)")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      const updated = mapFlashcard(data as RawFlashcard);
      setFlashcards((previous) =>
        previous.map((card) => (card.id === flashcardId ? { ...card, ...updated } : card))
      );
    },
    [userId]
  );

  return {
    flashcards,
    isLoading,
    isRefreshing,
    error,
    refresh: () => fetchFlashcards(),
    createFlashcard,
    moveFlashcard,
    deleteFlashcard,
    updateFlashcard
  };
}
