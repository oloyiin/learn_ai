import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

type FolderRelation =
  | {
      name: string | null;
    }
  | Array<{
      name: string | null;
    }>
  | null;

type RawNote = {
  id: string;
  title: string;
  content: string | null;
  created_at: string;
  updated_at: string;
  folder_id: string | null;
  folder?: FolderRelation;
};

export type Note = {
  id: string;
  title: string;
  content: string | null;
  createdAt: string;
  updatedAt: string;
  folderId: string | null;
  folderName: string | null;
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

type UseNotesState = {
  notes: Note[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createNote: (input: { folderId: string; title: string; content: string | null }) => Promise<void>;
  moveNote: (noteId: string, targetFolderId: string) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  updateNote: (noteId: string, input: { title: string; content: string | null }) => Promise<void>;
};

export function useNotes(userId: string | undefined, folderId: string | null): UseNotesState {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotes = useCallback(
    async (options?: { isInitial?: boolean }) => {
      if (!userId || !folderId) {
        setError(null);
        setNotes([]);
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
        .from("notes")
        .select("id,title,content,created_at,updated_at,folder_id,folder:folders(name)")
        .eq("folder_id", folderId)
        .order("updated_at", { ascending: false });

        if (queryError) {
          throw new Error(queryError.message);
        }

        setNotes((data ?? []).map(mapNote));
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "We could not load your notes. Please try refreshing.";
        setError(message);
        setNotes([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [folderId, userId]
  );

  useEffect(() => {
    fetchNotes({ isInitial: true }).catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading notes.";
      setError(message);
      setIsLoading(false);
      setIsRefreshing(false);
    });
  }, [fetchNotes]);

  const createNote = useCallback(
    async ({ folderId: targetFolderId, title, content }: { folderId: string; title: string; content: string | null }) => {
      if (!userId) {
        throw new Error("You must be signed in to create notes.");
      }

      const cleanedTitle = title.trim();
      if (cleanedTitle.length === 0) {
        throw new Error("Note title cannot be empty.");
      }

      const { error: insertError } = await supabase.from("notes").insert({
        user_id: userId,
        folder_id: targetFolderId,
        title: cleanedTitle,
        content: content && content.trim().length > 0 ? content : null
      });

      if (insertError) {
        throw new Error(insertError.message);
      }

      await fetchNotes();
    },
    [fetchNotes, userId]
  );

  const moveNote = useCallback(
    async (noteId: string, targetFolderId: string) => {
      if (!userId) {
        throw new Error("You must be signed in to move notes.");
      }

      const { error: updateError } = await supabase
        .from("notes")
        .update({ folder_id: targetFolderId })
        .eq("id", noteId);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await fetchNotes();
    },
    [fetchNotes, userId]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!userId) {
        throw new Error("You must be signed in to delete notes.");
      }

      const { error: deleteError } = await supabase
        .from("notes")
        .delete()
        .eq("id", noteId);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setNotes((previous) => previous.filter((note) => note.id !== noteId));
    },
    [userId]
  );

  const updateNote = useCallback(
    async (noteId: string, { title, content }: { title: string; content: string | null }) => {
      if (!userId) {
        throw new Error("You must be signed in to edit notes.");
      }

      const trimmedTitle = title.trim();
      if (!trimmedTitle) {
        throw new Error("Note title cannot be empty.");
      }

      const payload = {
        title: trimmedTitle,
        content: content && content.trim() ? content : null
      };

      const { data, error: updateError } = await supabase
        .from("notes")
        .update(payload)
        .eq("id", noteId)
        .eq("user_id", userId)
        .select("id,title,content,updated_at")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      setNotes((previous) =>
        previous.map((note) =>
          note.id === noteId
            ? {
                ...note,
                title: data.title,
                content: data.content,
                updatedAt: data.updated_at
              }
            : note
        )
      );
    },
    [userId]
  );

  return {
    notes,
    isLoading,
    isRefreshing,
    error,
    refresh: () => fetchNotes(),
    createNote,
    moveNote,
    deleteNote,
    updateNote
  };
}
