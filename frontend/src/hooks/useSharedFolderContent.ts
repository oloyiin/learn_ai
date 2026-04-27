import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import type { Note } from "./useNotes";
import type { Flashcard } from "./useFlashcards";

type UseSharedContentState = {
  notes: Note[];
  flashcards: Flashcard[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

type RawNote = {
  id: string;
  title: string;
  content: string | null;
  created_at: string;
  updated_at: string;
  folder_id: string | null;
  folder?: { name: string | null } | Array<{ name: string | null }> | null;
};

type RawDeck = {
  id: string;
  title: string;
  folder_id: string;
} | null;

type RawFlashcard = {
  id: string;
  question: string;
  answer: string;
  hint: string | null;
  created_at: string;
  updated_at: string;
  deck: RawDeck | RawDeck[] | null;
};

function mapNote(raw: RawNote): Note {
  const folderRelation = raw.folder;
  let folderName: string | null = null;
  if (Array.isArray(folderRelation)) {
    folderName = folderRelation[0]?.name ?? null;
  } else if (folderRelation) {
    folderName = folderRelation.name ?? null;
  }

  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    folderId: raw.folder_id,
    folderName
  };
}

function normaliseDeck(relation: RawDeck | RawDeck[] | null): RawDeck | null {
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

export function useSharedFolderContent(folderId: string | null): UseSharedContentState {
  const [notes, setNotes] = useState<Note[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchContent = useCallback(
    async (options?: { isInitial?: boolean }) => {
      if (!folderId) {
        setNotes([]);
        setFlashcards([]);
        setIsLoading(false);
        setError(null);
        return;
      }

      const isInitial = options?.isInitial ?? false;
      if (isInitial) {
        setIsLoading(true);
      }
      setError(null);

      try {
        const [{ data: noteRows, error: notesError }, { data: flashcardRows, error: cardsError }] =
          await Promise.all([
            supabase
              .from("notes")
              .select("id,title,content,created_at,updated_at,folder_id,folder:folders(name)")
              .eq("folder_id", folderId)
              .order("updated_at", { ascending: false }),
            supabase
              .from("flashcards")
              .select(
                "id,question,answer,hint,created_at,updated_at,deck:flashcard_decks!inner(id,title,folder_id)"
              )
              .eq("deck.folder_id", folderId)
              .order("updated_at", { ascending: false })
          ]);

        if (notesError) {
          throw notesError;
        }
        if (cardsError) {
          throw cardsError;
        }

        setNotes((noteRows ?? []).map(mapNote));
        setFlashcards((flashcardRows ?? []).map(mapFlashcard));
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "We could not load shared folder content right now.";
        setError(message);
        setNotes([]);
        setFlashcards([]);
      } finally {
        setIsLoading(false);
      }
    },
    [folderId]
  );

  useEffect(() => {
    fetchContent({ isInitial: true }).catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading shared folder.";
      setError(message);
      setIsLoading(false);
    });
  }, [fetchContent]);

  return {
    notes,
    flashcards,
    isLoading,
    error,
    refresh: () => fetchContent()
  };
}
