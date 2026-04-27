/// <reference types="vitest" />

import { renderHook, waitFor } from "@testing-library/react";
import { useSharedFolders } from "./useSharedFolders";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase
vi.mock("../lib/supabaseClient", () => {
  const mockSelect = vi.fn((columns) => {
    const chain = {
      eq: vi.fn(),
      in: vi.fn(),
      order: vi.fn(),
    };

    // Handle folder_shares query
    chain.eq.mockImplementation((col, val) => {
        if (col === "member_id") {
            return {
                order: vi.fn(() => ({
                    data: [
                        { id: "share1", role: "viewer", created_at: new Date().toISOString(), owner_id: "owner1", folder_id: "folder1" }
                    ],
                    error: null
                }))
            };
        }
        return chain;
    });

    // Handle folders query
    chain.in.mockImplementation((col, ids) => {
        if (col === "id") {
            return {
                data: [
                    { id: "folder1", name: "Shared Folder", description: "Test desc", updated_at: new Date().toISOString() }
                ],
                error: null
            };
        }
        return chain;
    });

    return chain;
  });

  const mockFrom = vi.fn((table: string) => {
    return {
        select: mockSelect
    };
  });

  return { supabase: { from: mockFrom } };
});

describe("useSharedFolders", () => {
  const userId = "user1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches shared folders on mount", async () => {
    const { result } = renderHook(() => useSharedFolders(userId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    
    expect(result.current.sharedFolders).toHaveLength(1);
    expect(result.current.sharedFolders[0].name).toBe("Shared Folder");
    expect(result.current.sharedFolders[0].role).toBe("viewer");
    expect(result.current.error).toBeNull();
  });

  it("returns empty state when userId is undefined", async () => {
    const { result } = renderHook(() => useSharedFolders(undefined));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.sharedFolders).toEqual([]);
  });
});


