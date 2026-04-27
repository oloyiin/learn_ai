/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { useEnsureProfile } from "./useProfile";
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../lib/supabaseClient", () => {
  const mockSingle = vi.fn(() => ({
    data: { id: "user1", username: "testuser", full_name: "Test User", streak_count: 5, created_at: new Date().toISOString() },
    error: null
  }));

  const mockMaybeSingle = vi.fn(() => ({
    data: { id: "user1", username: "testuser", full_name: "Test User", streak_count: 5, created_at: new Date().toISOString() },
    error: null
  }));

  const mockUpdate = vi.fn(() => ({
    eq: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(() => ({
           data: { id: "user1", username: "updateduser", full_name: "Test User", streak_count: 5, created_at: new Date().toISOString() },
           error: null
        }))
      }))
    }))
  }));

  const mockFrom = vi.fn((table: string) => {
    if (table === "profiles") {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: mockMaybeSingle
          }))
        })),
        update: mockUpdate,
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
             single: mockSingle
          }))
        }))
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return { supabase: { from: mockFrom } };
});

describe("useEnsureProfile", () => {
  const userId = "user1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches profile on mount", async () => {
    const { result } = renderHook(() => useEnsureProfile(userId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.profile?.username).toBe("testuser");
    expect(result.current.error).toBeNull();
  });

  it("updateProfile calls Supabase update and updates state", async () => {
    const { result } = renderHook(() => useEnsureProfile(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.updateProfile({ username: "updateduser" });
    });

    expect(result.current.profile?.username).toBe("updateduser");
  });

  it("returns null profile when userId is undefined", async () => {
    const { result } = renderHook(() => useEnsureProfile(undefined));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.profile).toBeNull();
  });
});


