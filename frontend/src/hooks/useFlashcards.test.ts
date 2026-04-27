/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { vi, describe, test, expect, beforeEach } from "vitest";

//  Mock Supabase 
vi.mock("../lib/supabaseClient", () => {
  const mockInsert = vi.fn(() => ({
    select: vi.fn(() => ({
      single: vi.fn(() => ({
        data: { id: "deck1", title: "Quick cards", folder_id: "folder123" },
        error: null,
      })),
    })),
  }));
  const mockUpdate = vi.fn(() => ({
    select: vi.fn(() => ({
      single: vi.fn(() => ({
        data: { id: "f1", question: "Q", answer: "A", created_at: "", updated_at: "", deck: null },
        error: null,
      })),
    })),
  }));
  const mockDelete = vi.fn(() => ({ data: null, error: null }));
  const sharedQueryResult = {
    data: [],
    error: null
  };
  const chainableQuery = {
    eq: vi.fn(() => chainableQuery),
    order: vi.fn(() => sharedQueryResult),
    limit: vi.fn(() => sharedQueryResult),
    maybeSingle: vi.fn(() => ({ data: null, error: null }))
  };
  const mockSelect = vi.fn(() => chainableQuery);

  const mockFrom = vi.fn((table: string) => {
    switch (table) {
      case "flashcards":
        return { select: mockSelect, insert: mockInsert, update: mockUpdate, delete: mockDelete };
      case "flashcard_decks":
        return { select: mockSelect, insert: mockInsert };
      default:
        throw new Error(`Unexpected table: ${table}`);
    }
  });

  return { supabase: { from: mockFrom } };
});

// Importing the hook
import { useFlashcards } from "./useFlashcards";
import { supabase } from "../lib/supabaseClient";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useFlashcards", () => {
  test("createFlashcard calls Supabase insert", async () => {
    const { result } = renderHook(() => useFlashcards("user123", "folder123"));

    await act(async () => {
      await result.current.createFlashcard({
        folderId: "folder123",
        question: "What is React?",
        answer: "A UI library",
      });
    });

    await waitFor(() => {
      expect((supabase.from("flashcards") as any).insert).toHaveBeenCalled();
    });
  });
});
