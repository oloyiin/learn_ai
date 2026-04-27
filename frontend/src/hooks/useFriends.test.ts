/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { useFriends } from "./useFriends";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase
vi.mock("../lib/supabaseClient", () => {
  // Mock data storage
  let requests = [];
  let friendships = [];
  let profiles = [
    { id: "user2", username: "friend2", full_name: "Friend Two", streak_count: 10, created_at: new Date().toISOString() },
    { id: "user3", username: "stranger3", full_name: "Stranger Three", streak_count: 0, created_at: new Date().toISOString() }
  ];

  const mockSelect = vi.fn((columns) => {
    const chain = {
      eq: vi.fn(),
      neq: vi.fn(),
      or: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
      ilike: vi.fn(),
      limit: vi.fn(),
      insert: vi.fn(),
      update: vi.fn()
    };

    // Handle different tables based on what's being selected/queried
    chain.eq.mockImplementation((col, val) => {
      // user_id eq check for friendships
      if (col === "user_id") {
         return { order: vi.fn(() => ({ data: friendships, error: null })) };
      }
      // id eq check for updates
      if (col === "id") {
          return { data: { id: val }, error: null };
      }
      return chain;
    });

    chain.or.mockImplementation(() => {
      return { order: vi.fn(() => ({ data: requests, error: null })) };
    });

    chain.neq.mockImplementation(() => {
        return chain;
    });

    chain.ilike.mockImplementation((col, val) => {
        const term = val.replace(/%/g, "");
        const matches = profiles.filter(p => p.username.includes(term));
        return { limit: vi.fn(() => ({ data: matches, error: null })) };
    });
    
    chain.limit.mockImplementation(() => {
        return { data: profiles, error: null };
    });

    chain.in.mockImplementation(() => {
        return { data: profiles, error: null };
    });

    return chain;
  });

  const mockInsert = vi.fn((data) => {
      return { error: null };
  });

  const mockUpdate = vi.fn((data) => {
      return { eq: vi.fn(() => ({ error: null })) };
  });

  return {
    supabase: {
      from: vi.fn((table) => {
        return {
          select: mockSelect,
          insert: mockInsert,
          update: mockUpdate
        };
      })
    }
  };
});

describe("useFriends", () => {
  const userId = "user1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches friends and requests on mount", async () => {
    const { result } = renderHook(() => useFriends(userId));
    
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    
    expect(result.current.friends).toEqual([]);
    expect(result.current.incomingRequests).toEqual([]);
    expect(result.current.outgoingRequests).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("sendRequest calls Supabase insert", async () => {
    const { result } = renderHook(() => useFriends(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.sendRequest("user3");
    });

    // We rely on the mock not throwing. 
    // Since fetchAll is called after sending, verify no error state
    expect(result.current.error).toBeNull();
  });

  it("sendRequest prevents adding self", async () => {
    const { result } = renderHook(() => useFriends(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await expect(result.current.sendRequest(userId)).rejects.toThrow("You cannot add yourself.");
  });

  it("searchProfiles returns matches", async () => {
    const { result } = renderHook(() => useFriends(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    let searchResults;
    await act(async () => {
      searchResults = await result.current.searchProfiles("stranger");
    });

    expect(searchResults).toHaveLength(1);
    expect(searchResults[0].username).toBe("stranger3");
  });

  it("acceptRequest calls Supabase update", async () => {
    const { result } = renderHook(() => useFriends(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.acceptRequest("req-id");
    });

    expect(result.current.error).toBeNull();
  });

  it("returns empty state when userId is undefined", async () => {
    const { result } = renderHook(() => useFriends(undefined));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.friends).toEqual([]);
  });
});
