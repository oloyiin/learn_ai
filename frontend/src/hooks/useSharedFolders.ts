import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export type SharedFolder = {
  shareId: string;
  folderId: string;
  name: string;
  description: string | null;
  role: string;
  updatedAt: string;
  sharedAt: string;
  ownerId: string | null;
};

type RawSharedFolder = {
  id: string;
  role: string;
  created_at: string;
  owner_id: string | null;
  folder_id: string;
};

type FolderRow = {
  id: string;
  name: string;
  description: string | null;
  updated_at: string;
};

type UseSharedFoldersState = {
  sharedFolders: SharedFolder[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

function mapSharedFolder(
  raw: RawSharedFolder,
  ownerId: string | null,
  folder: FolderRow | null
): SharedFolder | null {
  if (!folder) {
    return null;
  }
  return {
    shareId: raw.id,
    folderId: folder.id,
    name: folder.name,
    description: folder.description,
    role: raw.role,
    updatedAt: folder.updated_at,
    sharedAt: raw.created_at,
    ownerId
  };
}

export function useSharedFolders(userId: string | undefined): UseSharedFoldersState {
  const [sharedFolders, setSharedFolders] = useState<SharedFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchShared = useCallback(async () => {
    if (!userId) {
      setSharedFolders([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("folder_shares")
        .select("id,role,created_at,owner_id,folder_id")
        .eq("member_id", userId)
        .order("created_at", { ascending: false });

      if (queryError) {
        throw queryError;
      }

      const folderIds = Array.from(new Set((data ?? []).map((row) => row.folder_id)));
      let folders: Record<string, FolderRow> = {};

      if (folderIds.length > 0) {
        const { data: folderRows, error: folderError } = await supabase
          .from("folders")
          .select("id,name,description,updated_at")
          .in("id", folderIds);

        if (folderError) {
          throw folderError;
        }

        folders = (folderRows ?? []).reduce<Record<string, FolderRow>>((acc, row) => {
          acc[row.id] = row;
          return acc;
        }, {});
      }

      const mapped = (data ?? []).map((raw) =>
        mapSharedFolder(raw, raw.owner_id, folders[raw.folder_id] ?? null)
      );
      const filtered = mapped.filter((entry): entry is SharedFolder => Boolean(entry));

      setSharedFolders(filtered);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "We could not load shared folders right now.";
      setError(message);
      setSharedFolders([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchShared().catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading shared folders.";
      setError(message);
      setIsLoading(false);
    });
  }, [fetchShared]);

  return {
    sharedFolders,
    isLoading,
    error,
    refresh: () => fetchShared()
  };
}
