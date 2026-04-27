import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import type { Profile } from "./useProfile";

export type FriendProfile = Profile;

export type Friendship = {
  friendId: string;
  acceptedAt: string;
  profile: FriendProfile | null;
};

export type FriendRequest = {
  id: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
  direction: "incoming" | "outgoing";
  otherUserId: string;
  otherProfile: FriendProfile | null;
};

type UseFriendsState = {
  friends: Friendship[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  sendRequest: (userId: string) => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  cancelRequest: (requestId: string) => Promise<void>;
  declineRequest: (requestId: string) => Promise<void>;
  searchProfiles: (term: string) => Promise<FriendProfile[]>;
};

type RawFriendRequest = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: string;
  created_at: string;
};

type RawFriendship = {
  friend_id: string;
  accepted_at: string;
};

function mapProfile(raw: {
  id: string;
  username: string | null;
  full_name: string | null;
  streak_count: number | null;
  created_at: string;
}): FriendProfile {
  return {
    id: raw.id,
    username: raw.username,
    fullName: raw.full_name,
    streakCount: raw.streak_count ?? 0,
    createdAt: raw.created_at
  };
}

async function loadProfiles(profileIds: string[]): Promise<Record<string, FriendProfile>> {
  if (profileIds.length === 0) {
    return {};
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id,username,full_name,streak_count,created_at")
    .in("id", [...new Set(profileIds)]);

  if (error) {
    throw error;
  }

  const result: Record<string, FriendProfile> = {};
  for (const row of data ?? []) {
    result[row.id] = mapProfile(row);
  }
  return result;
}

export function useFriends(userId: string | undefined): UseFriendsState {
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<FriendRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!userId) {
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const [{ data: requestRows, error: requestError }, { data: friendshipRows, error: friendshipError }] =
        await Promise.all([
          supabase
            .from("friend_requests")
            .select("id,requester_id,addressee_id,status,created_at")
            .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
            .order("created_at", { ascending: false }),
          supabase
            .from("v_friendships")
            .select("friend_id,accepted_at")
            .eq("user_id", userId)
            .order("accepted_at", { ascending: false })
        ]);

      if (requestError) {
        throw requestError;
      }
      if (friendshipError) {
        throw friendshipError;
      }

      const profileIds = new Set<string>();
      (requestRows ?? []).forEach((row) => {
        profileIds.add(row.requester_id);
        profileIds.add(row.addressee_id);
      });
      (friendshipRows ?? []).forEach((row) => profileIds.add(row.friend_id));

      const profiles = await loadProfiles(Array.from(profileIds));

      const incoming: FriendRequest[] = [];
      const outgoing: FriendRequest[] = [];

      (requestRows ?? []).forEach((row) => {
        if (row.status !== "pending") {
          return;
        }
        const direction = row.addressee_id === userId ? "incoming" : "outgoing";
        const otherUserId = direction === "incoming" ? row.requester_id : row.addressee_id;
        const request: FriendRequest = {
          id: row.id,
          status: row.status as FriendRequest["status"],
          createdAt: row.created_at,
          direction,
          otherUserId,
          otherProfile: profiles[otherUserId] ?? null
        };
        if (direction === "incoming") {
          incoming.push(request);
        } else {
          outgoing.push(request);
        }
      });

      const mappedFriends: Friendship[] = (friendshipRows ?? []).map((row: RawFriendship) => ({
        friendId: row.friend_id,
        acceptedAt: row.accepted_at,
        profile: profiles[row.friend_id] ?? null
      }));

      setIncomingRequests(incoming);
      setOutgoingRequests(outgoing);
      setFriends(mappedFriends);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "We could not load friends right now. Please try again.";
      setError(message);
      setFriends([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchAll().catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error ? caughtError.message : "Unexpected error while loading friends.";
      setError(message);
      setIsLoading(false);
    });
  }, [fetchAll]);

  const sendRequest = useCallback(
    async (targetUserId: string) => {
      if (!userId) {
        throw new Error("You must be signed in to send friend requests.");
      }
      if (targetUserId === userId) {
        throw new Error("You cannot add yourself.");
      }
      const { error: insertError } = await supabase
        .from("friend_requests")
        .insert({
          requester_id: userId,
          addressee_id: targetUserId
        });

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("You already have a pending or accepted request with this user.");
        }
        throw new Error(insertError.message);
      }

      await fetchAll();
    },
    [fetchAll, userId]
  );

  const updateRequestStatus = useCallback(
    async (requestId: string, status: FriendRequest["status"]) => {
      const { error: updateError } = await supabase
        .from("friend_requests")
        .update({ status })
        .eq("id", requestId);

      if (updateError) {
        throw new Error(updateError.message);
      }

      await fetchAll();
    },
    [fetchAll]
  );

  const acceptRequest = useCallback(
    async (requestId: string) => updateRequestStatus(requestId, "accepted"),
    [updateRequestStatus]
  );

  const cancelRequest = useCallback(
    async (requestId: string) => updateRequestStatus(requestId, "cancelled"),
    [updateRequestStatus]
  );

  const declineRequest = useCallback(
    async (requestId: string) => updateRequestStatus(requestId, "declined"),
    [updateRequestStatus]
  );

  const searchProfiles = useCallback(
    async (term: string) => {
      setSearching(true);
      setSearchError(null);
      const cleaned = term.trim();
      const excludedIds = new Set<string>(
        [
          userId,
          ...friends.map((f) => f.friendId),
          ...incomingRequests.map((r) => r.otherUserId),
          ...outgoingRequests.map((r) => r.otherUserId)
        ].filter(Boolean) as string[]
      );

      try {
        let query = supabase
          .from("profiles")
          .select("id,username,full_name,streak_count,created_at")
          .neq("id", userId ?? "");

        if (cleaned) {
          query = query.ilike("username", `%${cleaned}%`).limit(50);
        } else {
          query = query.order("created_at", { ascending: false }).limit(100);
        }

        const { data, error: searchErr } = await query;

        if (searchErr) {
          throw searchErr;
        }

        const filtered =
          data?.filter((row) => !excludedIds.has(row.id)).map(mapProfile) ?? [];
        return filtered;
      } catch (caughtError) {
        const message =
          caughtError instanceof Error
            ? caughtError.message
            : "We could not search for friends right now.";
        setSearchError(message);
        return [];
      } finally {
        setSearching(false);
      }
    },
    [friends, incomingRequests, outgoingRequests, userId]
  );

  const combinedError = useMemo(() => error ?? searchError, [error, searchError]);

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    isLoading,
    error: combinedError,
    refresh: fetchAll,
    sendRequest,
    acceptRequest,
    cancelRequest,
    declineRequest,
    searchProfiles
  };
}
