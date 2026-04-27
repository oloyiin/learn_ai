/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { useFriendMessages } from "./useFriendMessages";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase
vi.mock("../lib/supabaseClient", () => {
  const mockSelect = vi.fn(() => ({
    or: vi.fn(() => ({
        order: vi.fn(() => ({
            data: [
                { id: "msg1", sender_id: "friend1", recipient_id: "user1", content: "Hello", created_at: new Date().toISOString() }
            ],
            error: null
        }))
    }))
  }));

  const mockInsert = vi.fn(() => ({
      select: vi.fn(() => ({
          single: vi.fn(() => ({
              data: { id: "msg2", sender_id: "user1", recipient_id: "friend1", content: "Hi back", created_at: new Date().toISOString() },
              error: null
          }))
      }))
  }));

  const mockFrom = vi.fn((table: string) => {
    if (table === "friend_messages") {
      return {
        select: mockSelect,
        insert: mockInsert
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return { supabase: { from: mockFrom } };
});

describe("useFriendMessages", () => {
  const userId = "user1";
  const friendId = "friend1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches messages on mount", async () => {
    const { result } = renderHook(() => useFriendMessages(userId, friendId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].content).toBe("Hello");
    expect(result.current.error).toBeNull();
  });

  it("sendMessage calls Supabase insert and updates state", async () => {
    const { result } = renderHook(() => useFriendMessages(userId, friendId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.sendMessage("Hi back");
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].content).toBe("Hi back");
  });

  it("sendMessage throws when content is empty", async () => {
    const { result } = renderHook(() => useFriendMessages(userId, friendId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await expect(result.current.sendMessage("   ")).rejects.toThrow("Message cannot be empty.");
  });

  it("returns empty state when friendId is null", async () => {
    const { result } = renderHook(() => useFriendMessages(userId, null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.messages).toEqual([]);
  });
});


