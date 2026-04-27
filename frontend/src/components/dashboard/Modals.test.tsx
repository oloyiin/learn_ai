import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { Modals } from "./Modals";

type ModalsProps = ComponentProps<typeof Modals>;
type ModalsOverrides = Partial<Omit<ModalsProps, "quizState">> & {
  quizState?: Partial<ModalsProps["quizState"]>;
};

const baseNote = {
  id: "note-1",
  title: "Test note",
  content: "Some content",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-02T00:00:00.000Z",
  folderId: null,
  folderName: null
};

function createProps(overrides: ModalsOverrides = {}): ModalsProps {
  const baseQuizState: ModalsProps["quizState"] = {
    noteId: baseNote.id,
    quizId: "quiz-1",
    phase: "in-progress",
    error: null,
    questions: [
      {
        question: "Pick the right option",
        options: ["Mercury", "Venus", "Earth"],
        correctOptionIndex: 1
      }
    ],
    currentIndex: 0,
    userAnswers: {},
    lastAnswerResult: null,
    result: null,
    mode: "manual"
  };

  const baseProps: ModalsProps = {
    modal: { type: "view-note", noteId: baseNote.id },
    setModal: vi.fn(),
    currentFolder: null,
    folderDraftName: "",
    setFolderDraftName: vi.fn(),
    folderError: null,
    submitFolderForm: vi.fn(),
    modalSubmitting: false,
    noteDraft: { title: "", content: "" },
    setNoteDraft: vi.fn(),
    noteError: null,
    submitNoteForm: vi.fn(),
    flashcardDraft: { question: "", answer: "" },
    setFlashcardDraft: vi.fn(),
    flashcardError: null,
    submitFlashcardForm: vi.fn(),
    modalNote: baseNote,
    noteViewDraft: { title: baseNote.title, content: baseNote.content ?? "" },
    setNoteViewDraft: vi.fn(),
    noteViewError: null,
    noteViewIsDirty: false,
    noteViewSaving: false,
    submitNoteEdit: vi.fn(),
    deletingNoteId: null,
    openDeleteNoteConfirm: vi.fn(),
    aiFlashcardState: { noteId: null, phase: "idle", error: null },
    handleGenerateAiFlashcardsFromNote: vi.fn(),
    noteSummaryState: {
      noteId: null,
      phase: "idle",
      summary: null,
      keyPoints: [],
      error: null
    },
    handleSummarizeNote: vi.fn(),
    modalNoteHasContent: true,
    quizQuestionCount: 5,
    onSelectQuizQuestionCount: vi.fn(),
    quizState: baseQuizState,
    onStartQuizFromNote: vi.fn(),
    onSubmitQuizAnswer: vi.fn(),
    onNextQuizQuestion: vi.fn(),
    onFinishQuiz: vi.fn(),
    onRestartQuiz: vi.fn(),
    onUpdateQuizAnswer: vi.fn(),
    onToggleQuizMode: vi.fn(),
    modalFlashcard: null,
    flashcardViewEditing: false,
    flashcardEditDraft: { question: "", answer: "" },
    setFlashcardEditDraft: vi.fn(),
    flashcardEditError: null,
    flashcardEditSaving: false,
    submitFlashcardEdit: vi.fn(),
    cancelEditingFlashcard: vi.fn(),
    startEditingFlashcard: vi.fn(),
    handleDeleteFlashcard: vi.fn(),
    deletingFlashcardId: null
  };

  return {
    ...baseProps,
    ...overrides,
    quizState: {
      ...baseQuizState,
      ...overrides.quizState
    }
  };
}

describe("Modals quiz interactions", () => {
  it("keeps Check answer disabled until a choice exists and submits the selection when clicked", async () => {
    const onSubmitQuizAnswer = vi.fn();
    const initialProps = createProps({ onSubmitQuizAnswer });
    const { rerender } = render(<Modals {...initialProps} />);

    const checkButton = screen.getByRole("button", { name: /check answer/i });
    expect(checkButton).toBeDisabled();

    const updatedProps = createProps({
      onSubmitQuizAnswer,
      quizState: {
        userAnswers: { 0: 2 }
      }
    });
    rerender(<Modals {...updatedProps} />);

    const enabledButton = screen.getByRole("button", { name: /check answer/i });
    expect(enabledButton).toBeEnabled();

    const user = userEvent.setup();
    await user.click(enabledButton);
    expect(onSubmitQuizAnswer).toHaveBeenCalledWith(2);
  });

  it("submits instantly when in instant feedback mode and an option is chosen", async () => {
    const onSubmitQuizAnswer = vi.fn();
    const onUpdateQuizAnswer = vi.fn();
    render(
      <Modals
        {...createProps({
          onSubmitQuizAnswer,
          onUpdateQuizAnswer,
          quizState: { mode: "instant" }
        })}
      />
    );

    const user = userEvent.setup();
    const optionButton = screen.getByRole("button", { name: /Venus/i });
    await user.click(optionButton);

    expect(onUpdateQuizAnswer).toHaveBeenCalledWith(1);
    expect(onSubmitQuizAnswer).toHaveBeenCalledWith(1);
  });
});
