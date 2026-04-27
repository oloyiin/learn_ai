import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export type Folder = {
  id: string;
  name: string;
  parentId: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  ownerUsername: string | null;
  isShared: boolean;
  sharedWith: string[];
  sharedWithUsernames: string[];
};

type RawFolderOwned = {
  id: string;
  name: string;
  parent_id: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  shared_with?: string[] | null;
};

type FetchOptions = {
  isInitial?: boolean;
};

export type UseFoldersState = {
  folders: Folder[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createFolder: (input: { name: string; parentId: string | null }) => Promise<Folder>;
  deleteFolder: (folder: Folder) => Promise<void>;
};

export function useFolders(userId: string | undefined): UseFoldersState {
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFolders = useCallback(
    async ({ isInitial = false }: FetchOptions = {}) => {
      if (!userId) {
        setFolders([]);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      setError(null);
      if (isInitial) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }

      try {
        const [ownedResp, sharedResp] = await Promise.all([
          supabase
            .from("v_user_folders")
            .select("id,name,parent_id,description,created_at,updated_at,user_id,shared_with")
            .eq("user_id", userId)
            .order("name", { ascending: true }),
          supabase
            .from("v_user_folders")
            .select("id,name,parent_id,description,created_at,updated_at,user_id,shared_with")
            .contains("shared_with", [userId])
            .order("updated_at", { ascending: false })
        ]);

        if (ownedResp.error) {
          throw new Error(ownedResp.error.message);
        }
        if (sharedResp.error) {
          throw new Error(sharedResp.error.message);
        }

        const owned = (ownedResp.data ?? []).map((row: RawFolderOwned): Folder => {
          const sharedWith = row.shared_with ?? [];
          return {
            id: row.id,
            name: row.name,
            parentId: row.parent_id,
            description: row.description,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            ownerId: row.user_id,
            ownerUsername: null,
            isShared: false,
            sharedWith,
            sharedWithUsernames: []
          };
        });

        const sharedRows = (sharedResp.data ?? []).filter(
          (row: RawFolderOwned) => row.user_id !== userId
        );

        const shared = sharedRows.map((row: RawFolderOwned): Folder => {
          const sharedWith = row.shared_with ?? [];
          return {
            id: row.id,
            name: row.name,
            parentId: row.parent_id,
            description: row.description,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            ownerId: row.user_id,
            ownerUsername: null,
            isShared: row.user_id !== userId,
            sharedWith,
            sharedWithUsernames: []
          };
        });

        const ownerIds = new Set<string>();
        const memberIds = new Set<string>();
        owned.forEach((f) => {
          ownerIds.add(f.ownerId);
          f.sharedWith.forEach((id) => memberIds.add(id));
        });
        shared.forEach((f) => {
          ownerIds.add(f.ownerId);
          f.sharedWith.forEach((id) => memberIds.add(id));
        });

        let profiles: Record<string, string | null> = {};
        if (ownerIds.size > 0 || memberIds.size > 0) {
          const { data: profileRows, error: profileError } = await supabase
            .from("profiles")
            .select("id,username")
            .in("id", Array.from(new Set<string>([...ownerIds, ...memberIds])));

          if (profileError) {
            throw new Error(profileError.message);
          }

          profiles = (profileRows ?? []).reduce<Record<string, string | null>>((acc, row) => {
            acc[row.id] = row.username;
            return acc;
          }, {});
        }

        const combinedWithProfiles = owned.concat(shared).map((folder) => ({
          ...folder,
          ownerUsername: profiles[folder.ownerId] ?? folder.ownerUsername,
          sharedWithUsernames:
            folder.sharedWith.length > 0
              ? folder.sharedWith
                  .map((id) => profiles[id] ?? "Unknown")
                  .filter((name) => Boolean(name))
              : []
        }));

        const seen = new Set<string>();
        const unique = combinedWithProfiles.filter((folder) => {
          if (seen.has(folder.id)) {
            return false;
          }
          seen.add(folder.id);
          return true;
        });

        const sorted = unique.sort((a, b) => a.name.localeCompare(b.name));
        setFolders(sorted);
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "We could not load your folders. Please try again.";
        setError(message);
        setFolders([]);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    fetchFolders({ isInitial: true }).catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading folders.";
      setError(message);
      setIsLoading(false);
      setIsRefreshing(false);
    });
  }, [fetchFolders]);

  const createFolder = useCallback(
    async ({ name, parentId }: { name: string; parentId: string | null }) => {
      if (!userId) {
        throw new Error("You must be signed in to create folders.");
      }

      const trimmedName = name.trim();
      if (trimmedName.length === 0) {
        throw new Error("Folder name cannot be empty.");
      }

      const { data, error: insertError } = await supabase
        .from("folders")
        .insert({
          name: trimmedName,
          parent_id: parentId,
          user_id: userId
        })
        .select("id,name,parent_id,description,created_at,updated_at,user_id")
        .single();

      if (insertError) {
        throw new Error(insertError.message);
      }

      const folder: Folder = {
        id: data.id,
        name: data.name,
        parentId: data.parent_id,
        description: data.description,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        ownerId: userId,
        ownerUsername: null,
        isShared: false,
        sharedWith: [],
        sharedWithUsernames: []
      };

      setFolders((previous) => {
        const next = previous.concat(folder);
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });

      return folder;
    },
    [userId]
  );

  const deleteFolder = useCallback(
    async (folder: Folder) => {
      if (!userId) {
        throw new Error("You must be signed in to delete folders.");
      }

      if (folder.ownerId === userId) {
        // User is the owner -> Delete the folder entirely
        const { error: deleteError } = await supabase
          .from("folders")
          .delete()
          .eq("id", folder.id)
          .eq("user_id", userId);

        if (deleteError) {
          throw new Error(deleteError.message);
        }
      } else {
        // User is a viewer/editor -> Delete the share record (leave folder)
        const { error: deleteError } = await supabase
          .from("folder_shares")
          .delete()
          .eq("folder_id", folder.id)
          .eq("member_id", userId);

        if (deleteError) {
          throw new Error(deleteError.message);
        }
      }

      setFolders((previous) => previous.filter((f) => f.id !== folder.id));
    },
    [userId]
  );

  return {
    folders,
    isLoading,
    isRefreshing,
    error,
    refresh: () => fetchFolders(),
    createFolder,
    deleteFolder
  };
}
