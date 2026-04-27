import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export type FriendMessage = {
  id: string;
  senderId: string;
  recipientId: string;
  content: string;
  createdAt: string;
};

type UseFriendMessagesState = {
  messages: FriendMessage[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  sendMessage: (content: string) => Promise<void>;
};

function mapMessage(raw: {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
}): FriendMessage {
  return {
    id: raw.id,
    senderId: raw.sender_id,
    recipientId: raw.recipient_id,
    content: raw.content,
    createdAt: raw.created_at
  };
}

export function useFriendMessages(
  userId: string | undefined,
  friendId: string | null
): UseFriendMessagesState {
  const [messages, setMessages] = useState<FriendMessage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!userId || !friendId) {
      setMessages([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("friend_messages")
        .select("id,sender_id,recipient_id,content,created_at")
        .or(
          `and(sender_id.eq.${userId},recipient_id.eq.${friendId}),and(sender_id.eq.${friendId},recipient_id.eq.${userId})`
        )
        .order("created_at", { ascending: true });

      if (queryError) {
        throw queryError;
      }

      setMessages((data ?? []).map(mapMessage));
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "We could not load messages right now.";
      setError(message);
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  }, [friendId, userId]);

  useEffect(() => {
    fetchMessages().catch((caughtError: unknown) => {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "Unexpected error while loading messages.";
      setError(message);
      setIsLoading(false);
    });
  }, [fetchMessages]);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!userId || !friendId) {
        throw new Error("Select a friend before sending a message.");
      }
      const trimmed = content.trim();
      if (!trimmed) {
        throw new Error("Message cannot be empty.");
      }

      const { data, error: insertError } = await supabase
        .from("friend_messages")
        .insert({
          sender_id: userId,
          recipient_id: friendId,
          content: trimmed
        })
        .select("id,sender_id,recipient_id,content,created_at")
        .single();

      if (insertError || !data) {
        throw new Error(insertError?.message ?? "We could not send this message.");
      }

      setMessages((previous) => previous.concat(mapMessage(data)));
    },
    [friendId, userId]
  );

  return {
    messages,
    isLoading,
    error,
    refresh: () => fetchMessages(),
    sendMessage
  };
}
