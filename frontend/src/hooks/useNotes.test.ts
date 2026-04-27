/// <reference types="vitest" />

import { renderHook, act, waitFor } from "@testing-library/react";
import { useNotes } from "./useNotes";
import { describe, it, expect, beforeEach, vi } from "vitest";

// Mock Supabase 
vi.mock("../lib/supabaseClient", () => {
  const mockEq = vi.fn(() => ({ eq: mockEq, order: vi.fn(() => ({ data: [], error: null })), select: vi.fn(() => ({ data: [], error: null })) }));

  const mockDelete = vi.fn(() => ({ eq: mockEq }));

  const mockSingle = vi.fn(() => ({
    data: { id: "note1", title: "Updated Note", content: "Updated", updated_at: new Date().toISOString() },
    error: null
  }));

  const mockSelect = vi.fn(() => ({ single: mockSingle }));

  const mockUpdate = vi.fn(() => ({
    eq: vi.fn(() => ({ eq: vi.fn(() => ({ select: mockSelect })) }))
  }));

  const mockInsert = vi.fn(() => ({
    select: vi.fn(() => ({
      single: vi.fn(() => ({
        data: { id: "note1", title: "Test Note", content: "Content", updated_at: new Date().toISOString() },
        error: null
      }))
    }))
  }));

  const mockFrom = vi.fn((table: string) => {
    switch (table) {
      case "notes":
        return { select: vi.fn(() => ({ eq: mockEq, order: vi.fn(() => ({ data: [], error: null })) })), insert: mockInsert, delete: mockDelete, update: mockUpdate };
      default:
        throw new Error(`Unexpected table: ${table}`);
    }
  });

  return { supabase: { from: mockFrom } };
});

describe("useNotes", () => {
  const userId = "user1";
  const folderId = "folder1";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches notes on mount", async () => {
    const { result } = renderHook(() => useNotes(userId, folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.notes).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("createNote calls Supabase insert and refreshes notes", async () => {
    const { result } = renderHook(() => useNotes(userId, folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createNote({ folderId, title: "New Note", content: "Some content" });
    });

    const { supabase } = await import("../lib/supabaseClient");
    expect(supabase.from).toHaveBeenCalledWith("notes");
  });

  it("updateNote calls Supabase update and updates note in state", async () => {
    const { result } = renderHook(() => useNotes(userId, folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Pre-populate a note
    act(() => {
      result.current.notes.push({
        id: "note1",
        title: "Old Note",
        content: "Old Content",
        createdAt: "",
        updatedAt: "",
        folderId,
        folderName: null
      });
    });

    await act(async () => {
      await result.current.updateNote("note1", { title: "Updated Note", content: "Updated" });
    });

    const updated = result.current.notes.find((n) => n.id === "note1");
    expect(updated?.title).toBe("Updated Note");
    expect(updated?.content).toBe("Updated");
  });

  it("deleteNote calls Supabase delete and removes note from state", async () => {
    const { result } = renderHook(() => useNotes(userId, folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    // Pre-populate a note
    act(() => {
      result.current.notes.push({
        id: "note1",
        title: "Note To Delete",
        content: "Some Content",
        createdAt: "",
        updatedAt: "",
        folderId,
        folderName: null
      });
    });

    await act(async () => {
      await result.current.deleteNote("note1");
    });

    const { supabase } = await import("../lib/supabaseClient");
    expect(supabase.from).toHaveBeenCalledWith("notes");

    // Check note was removed
    expect(result.current.notes.find((n) => n.id === "note1")).toBeUndefined();
  });

  it("moveNote calls Supabase update and refreshes notes", async () => {
    const { result } = renderHook(() => useNotes(userId, folderId));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.notes.push({
        id: "note1",
        title: "Movable Note",
        content: "Content",
        createdAt: "",
        updatedAt: "",
        folderId,
        folderName: null
      });
    });

    await act(async () => {
      await result.current.moveNote("note1", "new-folder");
    });

    const { supabase } = await import("../lib/supabaseClient");
    expect(supabase.from).toHaveBeenCalledWith("notes");
  });
});