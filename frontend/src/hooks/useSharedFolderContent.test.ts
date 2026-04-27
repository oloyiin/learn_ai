/// <reference types="vitest" />

import { renderHook, waitFor } from "@testing-library/react";
import { useSharedFolderContent } from "./useSharedFolderContent";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase
vi.mock("../lib/supabaseClient", () => {
  const mockSelect = vi.fn((columns) => {
    const chain = {
      eq: vi.fn(),
      order: vi.fn(),
    };

    chain.eq.mockImplementation((col, val) => {
        // Notes query
        if (col === "folder_id") {
             return {
                 order: vi.fn(() => ({
                     data: [
                         { id: "note1", title: "Shared Note", content: "Content", created_at: "", updated_at: "", folder_id: val, folder: { name: "Folder" } }
                     ],
                     error: null
                 }))
             };
        }
        // Flashcards query
        if (col === "deck.folder_id") {
            return {
                order: vi.fn(() => ({
                    data: [
                        { 
                            id: "card1", 
                            question: "Q", 
                            answer: "A", 
                            hint: null, 
                            created_at: "", 
                            updated_at: "", 
                            deck: { id: "deck1", title: "Deck", folder_id: "folder1" }
                        }
                    ],
                    error: null
                }))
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

describe("useSharedFolderContent", () => {
  const folderId = "folder1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches content on mount", async () => {
    const { result } = renderHook(() => useSharedFolderContent(folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    
    expect(result.current.notes).toHaveLength(1);
    expect(result.current.notes[0].title).toBe("Shared Note");
    
    expect(result.current.flashcards).toHaveLength(1);
    expect(result.current.flashcards[0].question).toBe("Q");
    
    expect(result.current.error).toBeNull();
  });

  it("returns empty state when folderId is null", async () => {
    const { result } = renderHook(() => useSharedFolderContent(null));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.notes).toEqual([]);
    expect(result.current.flashcards).toEqual([]);
  });
});


