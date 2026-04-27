/// <reference types="vitest" />

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// mock supabaseClient BEFORE importing NotesDashboard
vi.mock("../lib/supabaseClient", () => ({
  supabase: {
    from: vi.fn().mockReturnThis(),
    insert: vi.fn().mockResolvedValue({ data: null, error: null }),
    upsert: vi.fn().mockResolvedValue({ data: null, error: null }),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null })
    }
  }
}));

import type { Session } from "@supabase/supabase-js";
import { NotesDashboard } from "./NotesDashboard";
import { requestAiFlashcards } from "../lib/aiFlashcards";
// ---- Mock hooks ----

vi.mock("../hooks/useFolders", () => ({
  useFolders: () => ({
    folders: [
      {
        id: "f1",
        name: "CS Notes",
        parentId: null,
        description: null,
        createdAt: "2024-01-01T12:00:00Z",
        updatedAt: "2024-01-02T12:00:00Z",
        ownerId: "user-1",
        ownerUsername: null,
        isShared: false,
        sharedWith: [],
        sharedWithUsernames: [],
      },
    ],
    isLoading: false,
    isRefreshing: false,
    error: null,
    refresh: vi.fn(),
    createFolder: vi.fn(),
    deleteFolder: vi.fn(),
  }),
}));

const mockCreateNote = vi.fn();
const mockUpdateNote = vi.fn();

vi.mock("../hooks/useNotes", () => ({
  useNotes: () => ({
    notes: [
      {
        id: "n1",
        folderId: "f1",
        title: "Algorithms",
        content: "Binary search and sorting.",
        createdAt: "2024-01-01T12:00:00Z",
        updatedAt: "2024-01-01T12:00:00Z",
      },
    ],
    isLoading: false,
    isRefreshing: false,
    error: null,
    refresh: vi.fn(),
    createNote: mockCreateNote,
    moveNote: vi.fn(),
    deleteNote: vi.fn(),
    updateNote: mockUpdateNote,
  }),
}));

vi.mock("../hooks/useFlashcards", () => ({
  useFlashcards: () => ({
    flashcards: [],
    isLoading: false,
    isRefreshing: false,
    error: null,
    refresh: vi.fn(),
    createFlashcard: vi.fn(),
    moveFlashcard: vi.fn(),
    deleteFlashcard: vi.fn(),
    updateFlashcard: vi.fn(),
  }),
}));

vi.mock("../hooks/useFriends", () => ({
  useFriends: () => ({
    friends: [],
    sharedFolders: [],
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}));

// ---- Mock AI helpers ----

vi.mock("../lib/aiFlashcards", () => ({
  requestAiFlashcards: vi.fn(),
}));

vi.mock("../lib/aiSummary", () => ({
  requestNoteSummary: vi.fn(),
}));

// ---- Fake session ----

const fakeSession: Session = {
  access_token: "token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "refresh",
  user: {
    id: "user-1",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "",
    role: "authenticated",
    updated_at: "",
  },
};

describe("NotesDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders folders and notes from hooks", () => {
    render(<NotesDashboard session={fakeSession} />);

    const folderTitles = screen.getAllByText("CS Notes");
    expect(folderTitles.length).toBeGreaterThan(0);

    // Select the folder so notes are rendered
    fireEvent.click(folderTitles[0]);

    expect(screen.getByText("Algorithms")).toBeInTheDocument();
  });

  it("can open create-note modal and call createNote via 'Add note' button", async () => {
    render(<NotesDashboard session={fakeSession} />);

    // Select a folder first (create note requires a selected folder)
    const folderTitle = screen.getAllByText("CS Notes")[0];
    fireEvent.click(folderTitle);

    // Open the "New note" modal (adjust text if your UI uses a different label)
    const newNoteButton = screen.getByRole("button", { name: /add note/i });
    fireEvent.click(newNoteButton);

    // Fill in the title input (label is "Note title" in your screenshot)
    const titleInput = await screen.findByLabelText(/note title/i);
    fireEvent.change(titleInput, { target: { value: "Derivatives 101" } });

    // Optionally fill the content textarea if required
    const contentInput = screen.getByLabelText(/content/i);
    fireEvent.change(contentInput, {
      target: { value: "Intro to derivatives." },
    });

    // Click the purple "Create note" button
    const createButton = screen.getByRole("button", {
      name: /create note/i,
    });
    fireEvent.click(createButton);

    await waitFor(() => {
      expect(mockCreateNote).toHaveBeenCalled();
    });
  });

  it("calls requestAiFlashcards when 'Generate AI flashcards' is clicked", async () => {
    (requestAiFlashcards as any).mockResolvedValueOnce({
      data: {
        suggestedFolderName: "Algorithms flashcards",
        flashcards: [
          {
            question: "What is binary search?",
            answer: "A divide-and-conquer search algorithm.",
          },
        ],
      },
      debug: { phase: "success", status: 200 },
    });

    render(<NotesDashboard session={fakeSession} />);

    // Select folder
    const folderTitle = screen.getAllByText("CS Notes")[0];
    fireEvent.click(folderTitle);

    // Open the existing note so its modal shows AI actions.
    fireEvent.click(screen.getByText("Algorithms"));

    // Click the "Generate AI flashcards" button from your screenshot
    const generateButton = await screen.findByRole("button", {
      name: /generate ai flashcards/i,
    });
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(requestAiFlashcards).toHaveBeenCalledTimes(1);
    });
  });
});
