/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { useFolders } from "./useFolders";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase 
vi.mock("../lib/supabaseClient", () => {
  const mockEq = vi.fn(() => ({
    eq: mockEq,
    order: vi.fn(() => ({ data: [], error: null })),
    select: vi.fn(() => ({ data: [], error: null })),
    delete: vi.fn(() => ({ eq: mockEq }))
  }));

  const mockOrder = vi.fn(() => ({
    data: [],
    error: null
  }));

  const mockContains = vi.fn(() => ({
    order: mockOrder
  }));

  const mockSingle = vi.fn(() => ({
    data: { 
      id: "folder1", 
      name: "New Folder", 
      parent_id: null, 
      description: null,
      created_at: new Date().toISOString(), 
      updated_at: new Date().toISOString(),
      user_id: "user1"
    },
    error: null
  }));

  const mockInsert = vi.fn(() => ({
    select: vi.fn(() => ({
      single: mockSingle
    }))
  }));

  const mockSelect = vi.fn((query: string) => {
      // For profile lookup
      if (query.includes("id,username")) {
          return {
              in: vi.fn(() => ({
                  data: [{ id: "user1", username: "testuser" }],
                  error: null
              }))
          };
      }
      // For folder fetch
      return {
        eq: mockEq,
        contains: mockContains,
        order: mockOrder
      };
  });

  const mockDelete = vi.fn(() => ({ eq: mockEq }));

  const mockFrom = vi.fn((table: string) => {
    if (table === "v_user_folders") {
      return {
        select: mockSelect
      };
    }
    if (table === "folders") {
      return {
        insert: mockInsert,
        delete: mockDelete
      };
    }
    if (table === "profiles") {
        return {
            select: mockSelect
        };
    }
    if (table === "folder_shares") {
      return {
        delete: mockDelete
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return { supabase: { from: mockFrom } };
});

describe("useFolders", () => {
  const userId = "user1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches folders on mount", async () => {
    const { result } = renderHook(() => useFolders(userId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.folders).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("createFolder calls Supabase insert and updates state", async () => {
    const { result } = renderHook(() => useFolders(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      const folder = await result.current.createFolder({ name: "New Folder", parentId: null });
      expect(folder.name).toBe("New Folder");
    });

    expect(result.current.folders.length).toBe(1);
    expect(result.current.folders[0].name).toBe("New Folder");
  });

  it("deleteFolder calls Supabase delete and updates state", async () => {
    const { result } = renderHook(() => useFolders(userId));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Manually populate state for testing delete (since fetch is mocked to return empty)
    await act(async () => {
       await result.current.createFolder({ name: "Folder To Delete", parentId: null });
    });
    
    const folder = result.current.folders[0];
    expect(result.current.folders.length).toBe(1);

    await act(async () => {
      await result.current.deleteFolder(folder);
    });

    expect(result.current.folders.length).toBe(0);
  });

  it("returns empty state when userId is undefined", async () => {
    const { result } = renderHook(() => useFolders(undefined));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.folders).toEqual([]);
  });
});


