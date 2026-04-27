import type { Session } from "@supabase/supabase-js";
import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFolders, type Folder } from "../hooks/useFolders";
import { useNotes, type Note } from "../hooks/useNotes";
import { useFlashcards, type Flashcard } from "../hooks/useFlashcards";
import { useFriends } from "../hooks/useFriends";
import { requestAiFlashcards } from "../lib/aiFlashcards";
import { requestNoteSummary } from "../lib/aiSummary";
import { supabase } from "../lib/supabaseClient";
import { createSnippet, formatTimestamp } from "../lib/utils";
import { parsePdf } from "@/lib/pdf";
import { DashboardHeader } from "../components/dashboard/DashboardHeader";
import { FolderBreadcrumbs } from "../components/dashboard/FolderBreadcrumbs";
import { FolderToolbar } from "../components/dashboard/FolderToolbar";
import { FolderGrid } from "../components/dashboard/FolderGrid";
import { NotesGrid } from "../components/dashboard/NotesGrid";
import { FlashcardsGrid } from "../components/dashboard/FlashcardsGrid";
import { StudySession } from "../components/dashboard/StudySession";
import { ShareFolderModal } from "../components/dashboard/ShareFolderModal";
import { Modals, type ModalState } from "../components/dashboard/Modals";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { Toast } from "../components/ui/Toast";
import {
  generateQuiz,
  submitQuizAnswer,
  finishQuiz,
  type QuizQuestion,
  type QuizAnswerRequest,
} from "../lib/quiz";

type NotesDashboardProps = {
  session: Session;
};

type QuizUiState = {
  noteId: string | null;
  quizId: string | null;
  phase: "idle" | "generating" | "in-progress" | "finishing" | "finished";
  error: string | null;
  questions: QuizQuestion[];
  currentIndex: number;
  userAnswers: Record<number, number | null>;
  lastAnswerResult:
    | {
        questionIndex: number;
        correct: boolean;
        correctOptionIndex?: number | null;
      }
    | null;
  result:
    | {
        score: number;
        total: number;
        percentage: number;
      }
    | null;
  mode: "instant" | "manual";
};

type NoteSummaryState = {
  noteId: string | null;
  phase: "idle" | "request" | "ready";
  summary: string | null;
  keyPoints: string[];
  error: string | null;
};

const QUIZ_QUESTION_CHOICES = [5, 10, 20] as const;
type QuizQuestionChoice = typeof QUIZ_QUESTION_CHOICES[number];

const initialQuizState: QuizUiState = {
  noteId: null,
  quizId: null,
  phase: "idle",
  error: null,
  questions: [],
  currentIndex: 0,
  userAnswers: {},
  lastAnswerResult: null,
  result: null,
  mode: "manual",
};

const initialNoteSummaryState: NoteSummaryState = {
  noteId: null,
  phase: "idle",
  summary: null,
  keyPoints: [],
  error: null,
};

export function NotesDashboard({ session }: NotesDashboardProps) {
  const [streak, setStreak] = useState<number>(0);
  const userId = session.user.id;
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [movingNoteId, setMovingNoteId] = useState<string | null>(null);
  const [movingFlashcardId, setMovingFlashcardId] = useState<string | null>(
    null
  );
  const [modal, setModal] = useState<ModalState | null>(null);
  const [folderPendingDelete, setFolderPendingDelete] = useState<Folder | null>(
    null
  );
  const [folderDraftName, setFolderDraftName] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState({ title: "", content: "" });
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteUploadingPdf, setNoteUploadingPdf] = useState(false);
  const [noteViewDraft, setNoteViewDraft] = useState({ title: "", content: "" });
  const [noteViewError, setNoteViewError] = useState<string | null>(null);
  const [noteViewSaving, setNoteViewSaving] = useState(false);
  const [flashcardDraft, setFlashcardDraft] = useState({
    question: "",
    answer: "",
  });
  const [flashcardError, setFlashcardError] = useState<string | null>(null);
  const [flashcardEditDraft, setFlashcardEditDraft] = useState({
    question: "",
    answer: "",
  });
  const [flashcardEditError, setFlashcardEditError] = useState<string | null>(
    null
  );
  const [flashcardEditSaving, setFlashcardEditSaving] = useState(false);
  const [flashcardViewEditing, setFlashcardViewEditing] = useState(false);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [pendingDeleteNoteId, setPendingDeleteNoteId] = useState<string | null>(
    null
  );
  const [deletingFlashcardId, setDeletingFlashcardId] = useState<string | null>(
    null
  );
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);
  const [flippedCards, setFlippedCards] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isSharingFolder, setIsSharingFolder] = useState(false);
  const toastTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [aiFlashcardState, setAiFlashcardState] = useState<{
    noteId: string | null;
    phase: "idle" | "request" | "saving";
    error: string | null;
  }>({ noteId: null, phase: "idle", error: null });
  const [quizState, setQuizState] = useState<QuizUiState>(initialQuizState);
  const [quizQuestionCount, setQuizQuestionCount] =
    useState<QuizQuestionChoice>(QUIZ_QUESTION_CHOICES[0]);
  const [noteSummaryState, setNoteSummaryState] = useState<NoteSummaryState>(
    initialNoteSummaryState
  );
  const [studySession, setStudySession] = useState<{
    active: boolean;
    flashcards: Flashcard[];
  }>({ active: false, flashcards: [] });

  const {
    folders,
    isLoading: foldersLoading,
    isRefreshing: foldersRefreshing,
    error: foldersError,
    refresh: refreshFolders,
    createFolder,
    deleteFolder,
  } = useFolders(userId);

  const {
    notes,
    isLoading: notesLoading,
    isRefreshing: notesRefreshing,
    error: notesError,
    refresh: refreshNotes,
    createNote,
    moveNote,
    deleteNote,
    updateNote,
  } = useNotes(userId, currentFolderId);

  const {
    flashcards,
    isLoading: flashcardsLoading,
    isRefreshing: flashcardsRefreshing,
    error: flashcardsError,
    refresh: refreshFlashcards,
    createFlashcard,
    moveFlashcard,
    deleteFlashcard,
    updateFlashcard,
  } = useFlashcards(userId, currentFolderId);

  const {
    friends,
    isLoading: friendsLoading,
    error: friendsError,
    refresh: refreshFriends,
  } = useFriends(userId);

  const welcomeMessage = "Welcome back!";

  const folderMap = useMemo(() => {
    const map = new Map<string, Folder>();
    folders.forEach((folder) => {
      map.set(folder.id, folder);
    });
    return map;
  }, [folders]);

  const currentFolder = currentFolderId
    ? folderMap.get(currentFolderId) ?? null
    : null;
  const isCurrentFolderShared = currentFolder?.isShared ?? false;
  const isCurrentFolderOwner = currentFolder
    ? currentFolder.ownerId === userId
    : true;
  const canCreateSubfolder = isCurrentFolderOwner;
  const canUseAiFlashcards = isCurrentFolderOwner;

  const breadcrumbs = useMemo(() => {
    if (!currentFolderId) {
      return [];
    }
    const path: Folder[] = [];
    let pointer: string | null = currentFolderId;
    const guard = new Set<string>();

    while (pointer) {
      if (guard.has(pointer)) {
        break;
      }
      guard.add(pointer);
      const folder = folderMap.get(pointer);
      if (!folder) {
        break;
      }
      path.unshift(folder);
      pointer = folder.parentId;
    }

    return path;
  }, [currentFolderId, folderMap]);

  const childFolders = useMemo(
    () =>
      folders
        .filter((folder) => (folder.parentId ?? null) === currentFolderId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [currentFolderId, folders]
  );

  const folderOptions = useMemo(
    () => folders.slice().sort((a, b) => a.name.localeCompare(b.name)),
    [folders]
  );

  const isLoadingWorkspace =
    foldersLoading ||
    (currentFolderId !== null && (notesLoading || flashcardsLoading));

  const isRefreshingWorkspace =
    foldersRefreshing ||
    notesRefreshing ||
    flashcardsRefreshing ||
    friendsLoading;

  async function handleRefreshAll() {
    try {
      await Promise.all([
        refreshFolders(),
        refreshNotes(),
        refreshFlashcards(),
        refreshFriends(),
      ]);
    } catch (error) {
      console.error("Failed to refresh workspace", error);
    }
  }
  async function handlePdfSelected(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setNoteError(null);
    setNoteUploadingPdf(true);

    try {
      const result = await parsePdf(file);

      const extractedText = result.text ?? "";
      const filename = result.filename ?? "";

      setNoteDraft((draft) => {
        const baseTitle =
          draft.title || (filename ? filename.replace(/\.pdf$/i, "") : "");
        const combinedContent = draft.content
          ? `${draft.content}\n\n${extractedText}`
          : extractedText;

        return {
          ...draft,
          title: baseTitle,
          content: combinedContent,
        };
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to parse PDF";
      setNoteError(message);
    } finally {
      setNoteUploadingPdf(false);
      // Allow picking the same file again
      event.target.value = "";
    }
  }

  function openCreateFolderModal() {
    setFolderDraftName("");
    setFolderError(null);
    setModal({ type: "create-folder" });
  }

  function openCreateNoteModal() {
    if (!currentFolderId) {
      return;
    }
    setNoteDraft({ title: "", content: "" });
    setNoteError(null);
    setModal({ type: "create-note" });
  }

  function openCreateFlashcardModal() {
    if (!currentFolderId) {
      return;
    }
    setFlashcardDraft({ question: "", answer: "" });
    setFlashcardError(null);
    setModal({ type: "create-flashcard" });
  }

  function openShareFolderModal() {
    if (!currentFolderId) {
      return;
    }
    if (friends.length === 0) {
      window.alert("Add a friend before sharing a folder.");
      return;
    }
    setShareModalOpen(true);
  }

  function closeShareFolderModal() {
    setShareModalOpen(false);
  }

  async function handleShareFolder(friendId: string) {
    if (!currentFolderId || !currentFolder) {
      throw new Error("Select a folder before sharing.");
    }
    if (!userId) {
      throw new Error("You must be signed in to share folders.");
    }
    setIsSharingFolder(true);
    try {
      const { error: insertError } = await supabase
        .from("folder_shares")
        .upsert(
          {
            folder_id: currentFolderId,
            owner_id: userId,
            member_id: friendId,
            role: "viewer",
          },
          { onConflict: "folder_id,member_id" }
        );

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error("This folder is already shared with that friend.");
        }
        throw new Error(insertError.message);
      }

      showToast(`Shared “${currentFolder.name}”`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not share this folder right now.";
      window.alert(message);
      throw error;
    } finally {
      setIsSharingFolder(false);
    }
  }

  async function handleMoveNote(noteId: string, targetFolderId: string) {
    setMovingNoteId(noteId);
    try {
      await moveNote(noteId, targetFolderId);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not move the note. Try again.";
      window.alert(message);
    } finally {
      setMovingNoteId(null);
    }
  }

  async function handleMoveFlashcard(cardId: string, targetFolderId: string) {
    setMovingFlashcardId(cardId);
    try {
      await moveFlashcard({ flashcardId: cardId, folderId: targetFolderId });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not move the flashcard. Try again.";
      window.alert(message);
    } finally {
      setMovingFlashcardId(null);
    }
  }

  async function handleDeleteNote(noteId: string) {
    setDeletingNoteId(noteId);
    try {
      await deleteNote(noteId);
      setModal((current) =>
        current && current.type === "view-note" && current.noteId === noteId
          ? null
          : current
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not delete the note. Try again.";
      window.alert(message);
    } finally {
      setDeletingNoteId(null);
    }
  }

  async function handleDeleteFlashcard(flashcardId: string) {
    const confirmDelete = window.confirm(
      "Delete this flashcard? This action cannot be undone."
    );
    if (!confirmDelete) {
      return;
    }

    setDeletingFlashcardId(flashcardId);
    try {
      await deleteFlashcard(flashcardId);
      setModal((current) =>
        current?.type === "view-flashcard" ? null : current
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not delete the flashcard. Try again.";
      window.alert(message);
    } finally {
      setDeletingFlashcardId(null);
    }
  }

  function openDeleteNoteConfirm(noteId: string) {
    setPendingDeleteNoteId(noteId);
  }

  async function confirmPendingNoteDeletion() {
    if (!pendingDeleteNoteId) {
      return;
    }
    const targetNoteId = pendingDeleteNoteId;
    await handleDeleteNote(targetNoteId);
    setPendingDeleteNoteId(null);
  }

  function makeUniqueFolderName(
    baseName: string,
    parentId: string | null
  ): string {
    const siblings = folders
      .filter((folder) => folder.parentId === parentId)
      .map((folder) => folder.name);
    if (!siblings.includes(baseName)) {
      return baseName;
    }
    let suffix = 2;
    let candidate = `${baseName} (${suffix})`;
    while (siblings.includes(candidate)) {
      suffix += 1;
      candidate = `${baseName} (${suffix})`;
    }
    return candidate;
  }

  async function handleGenerateAiFlashcardsFromNote(note: Note) {
    if (!userId) {
      setAiFlashcardState({
        noteId: note.id,
        phase: "idle",
        error: "You must be signed in to use AI flashcards.",
      });
      return;
    }

    if (!note.content || !note.content.trim()) {
      setAiFlashcardState({
        noteId: note.id,
        phase: "idle",
        error: "Add some content to this note before generating flashcards.",
      });
      return;
    }

    setAiFlashcardState({
      noteId: note.id,
      phase: "request",
      error: null,
    });

    try {
      const { data: aiResponse, debug } = await requestAiFlashcards({
        noteTitle: note.title,
        noteContent: note.content,
        maxFlashcards: 8,
      });

      const sanitizedCards = (aiResponse.flashcards ?? [])
        .map((card) => ({
          question: card.question?.trim() ?? "",
          answer: card.answer?.trim() ?? "",
        }))
        .filter((card) => card.question.length > 0 && card.answer.length > 0);

      if (sanitizedCards.length === 0) {
        throw new Error("AI did not return any usable flashcards.");
      }

      setAiFlashcardState({
        noteId: note.id,
        phase: "saving",
        error: null,
      });

      const parentId = note.folderId ?? null;
      const fallbackName =
        `${note.title} - AI Flashcards`.trim() || "AI Flashcards";
      const suggestedName =
        aiResponse.suggestedFolderName?.trim() || fallbackName;
      const folderName = makeUniqueFolderName(suggestedName, parentId);
      const aiFolder = await createFolder({ name: folderName, parentId });

      const { data: deck, error: deckError } = await supabase
        .from("flashcard_decks")
        .insert({
          title: "AI Flashcards",
          description: `Generated from note “${note.title}”`,
          folder_id: aiFolder.id,
          user_id: userId,
        })
        .select("id")
        .single();

      if (deckError || !deck) {
        throw new Error(
          deckError?.message ?? "We could not create a flashcard deck."
        );
      }

      const payload = sanitizedCards.map((card) => ({
        user_id: userId,
        deck_id: deck.id,
        question: card.question,
        answer: card.answer,
      }));

      const { error: insertError } = await supabase
        .from("flashcards")
        .insert(payload);
      if (insertError) {
        throw new Error(insertError.message);
      }

      await Promise.all([refreshFolders(), refreshFlashcards()]);
      setAiFlashcardState({ noteId: null, phase: "idle", error: null });
      showToast(
        `Created ${payload.length} AI flashcard${
          payload.length === 1 ? "" : "s"
        }`
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not create AI flashcards. Try again.";
      setAiFlashcardState({ noteId: note.id, phase: "idle", error: message });
    }
  }

  async function handleSummarizeNote(note: Note) {
    if (!note.content || !note.content.trim()) {
      setNoteSummaryState({
        noteId: note.id,
        phase: "idle",
        summary: null,
        keyPoints: [],
        error: "Add some content to this note before generating a summary.",
      });
      return;
    }

    setNoteSummaryState({
      noteId: note.id,
      phase: "request",
      summary: null,
      keyPoints: [],
      error: null,
    });

    try {
      const { data } = await requestNoteSummary({
        noteTitle: note.title,
        noteContent: note.content,
        maxSentences: 4,
      });

      setNoteSummaryState({
        noteId: note.id,
        phase: "ready",
        summary: data.summary?.trim() ?? "",
        keyPoints:
          data.keyPoints?.filter((point) => point && point.trim().length > 0) ??
          [],
        error: null,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not summarize this note. Try again.";
      setNoteSummaryState({
        noteId: note.id,
        phase: "idle",
        summary: null,
        keyPoints: [],
        error: message,
      });
    }
  }

  async function handleStartQuizFromNote(note: Note) {
    if (!note.content || !note.content.trim()) {
      setQuizState((prev) => ({
        ...initialQuizState,
        noteId: note.id,
        error: "Add some content to this note before creating a quiz.",
      }));
      return;
    }

    setQuizState({
      ...initialQuizState,
      noteId: note.id,
      phase: "generating",
      mode: "manual",
    });

    try {
      const response = await generateQuiz({
        noteTitle: note.title,
        noteContent: note.content,
        questionCount: quizQuestionCount,
        withCorrection: true,
      });

      if (!response.questions || response.questions.length === 0) {
        throw new Error("Quiz service returned no questions.");
      }

      setQuizState({
        noteId: note.id,
        quizId: response.quizId,
        phase: "in-progress",
        error: null,
        questions: response.questions,
        currentIndex: 0,
        userAnswers: {},
        lastAnswerResult: null,
        result: null,
        mode: "manual",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not create a quiz. Try again.";
      setQuizState((prev) => ({
        ...initialQuizState,
        noteId: note.id,
        error: message,
      }));
    }
  }

  function handleUpdateQuizAnswer(answerIndex: number | null) {
    setQuizState((prev) => {
      if (
        !prev.quizId ||
        prev.phase === "finished" ||
        prev.questions.length === 0
      ) {
        return prev;
      }
      const currentIndex = prev.currentIndex;
      return {
        ...prev,
        userAnswers: { ...prev.userAnswers, [currentIndex]: answerIndex },
      };
    });
  }

  async function handleSubmitQuizAnswer(answerIndex: number | null) {
    if (typeof answerIndex !== "number" || Number.isNaN(answerIndex)) {
      return;
    }

    setQuizState((prev) => {
      if (
        !prev.quizId ||
        prev.phase === "finished" ||
        prev.questions.length === 0
      ) {
        return prev;
      }
      const currentIndex = prev.currentIndex;
      return {
        ...prev,
        userAnswers: { ...prev.userAnswers, [currentIndex]: answerIndex },
        lastAnswerResult: null,
      };
    });

    setQuizState((prev) => ({ ...prev, phase: "in-progress", error: null }));

    try {
      const current = quizState;
      if (!current.quizId) {
        return;
      }
      const questionIndex = current.currentIndex;
      const res = await submitQuizAnswer({
        quizId: current.quizId,
        questionIndex,
        answerIndex,
      });

      setQuizState((prev) => ({
        ...prev,
        phase: "in-progress",
        lastAnswerResult: {
          questionIndex,
          correct: res.correct,
          correctOptionIndex: res.correctOptionIndex ?? null,
        },
      }));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not check this answer. Try again.";
      setQuizState((prev) => ({
        ...prev,
        error: message,
      }));
    }
  }

  function handleNextQuizQuestion() {
    setQuizState((prev) => {
      if (prev.questions.length === 0) {
        return prev;
      }
      const nextIndex = Math.min(
        prev.currentIndex + 1,
        prev.questions.length - 1
      );
      return {
        ...prev,
        currentIndex: nextIndex,
        lastAnswerResult: null,
      };
    });
  }

  async function handleFinishQuiz() {
    setQuizState((prev) => {
      if (!prev.quizId || prev.questions.length === 0) {
        return prev;
      }
      return {
        ...prev,
        phase: "finishing",
        error: null,
      };
    });

    try {
      const current = quizState;
      if (!current.quizId || current.questions.length === 0) {
        return;
      }

      const answers: QuizAnswerRequest[] = current.questions.map((_, index) => ({
        quizId: current.quizId as string,
        questionIndex: index,
        answerIndex:
          typeof current.userAnswers[index] === "number"
            ? (current.userAnswers[index] as number)
            : null,
      }));

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const result = await finishQuiz(current.quizId, answers, user.id);

      setQuizState((prev) => ({
        ...prev,
        phase: "finished",
        result: {
          score: result.score,
          total: result.total,
          percentage: result.percentage,
        },
      }));
      setStreak(result.streak);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not finish the quiz. Try again.";
      setQuizState((prev) => ({
        ...prev,
        phase: "in-progress",
        error: message,
      }));
    }
  }

  function handleRestartQuiz() {
    setQuizState((prev) => {
      if (!prev.noteId) {
        return initialQuizState;
      }
      return {
        ...initialQuizState,
        noteId: prev.noteId,
        mode: prev.mode,
      };
    });
  }

  function handleToggleQuizMode() {
    setQuizState((prev) => ({
      ...prev,
      mode: prev.mode === "instant" ? "manual" : "instant",
      lastAnswerResult: null,
    }));
  }

  function handleStartStudy() {
    setStudySession({
      active: true,
      flashcards: flashcards,
    });
  }

  async function submitFolderForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFolderError(null);
    if (!folderDraftName.trim()) {
      setFolderError("Please enter a folder name.");
      return;
    }

    setModalSubmitting(true);
    try {
      await createFolder({ name: folderDraftName, parentId: currentFolderId });
      setModal(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not create the folder. Try again.";
      setFolderError(message);
    } finally {
      setModalSubmitting(false);
    }
  }

  async function submitNoteForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentFolderId) {
      return;
    }
    setNoteError(null);

    const title = noteDraft.title.trim();
    if (!title) {
      setNoteError("Please enter a title for this note.");
      return;
    }

    setModalSubmitting(true);
    try {
      await createNote({
        folderId: currentFolderId,
        title,
        content: noteDraft.content.trim() ? noteDraft.content : null,
      });
      setModal(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not create the note. Try again.";
      setNoteError(message);
    } finally {
      setModalSubmitting(false);
    }
  }

  async function submitFlashcardForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!currentFolderId) {
      return;
    }
    setFlashcardError(null);

    const question = flashcardDraft.question.trim();
    const answer = flashcardDraft.answer.trim();

    if (!question) {
      setFlashcardError("Please enter a question.");
      return;
    }

    if (!answer) {
      setFlashcardError("Please provide an answer.");
      return;
    }

    setModalSubmitting(true);
    try {
      await createFlashcard({
        folderId: currentFolderId,
        question,
        answer,
      });
      setModal(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not create the flashcard. Try again.";
      setFlashcardError(message);
    } finally {
      setModalSubmitting(false);
    }
  }

  async function submitFlashcardEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modalFlashcard) {
      return;
    }
    setFlashcardEditError(null);
    const question = flashcardEditDraft.question.trim();
    const answer = flashcardEditDraft.answer.trim();
    if (!question) {
      setFlashcardEditError("Please enter a question.");
      return;
    }
    if (!answer) {
      setFlashcardEditError("Please provide an answer.");
      return;
    }

    setFlashcardEditSaving(true);
    try {
      await updateFlashcard(modalFlashcard.id, {
        question,
        answer,
      });
      setFlashcardEditDraft({
        question,
        answer,
      });
      setFlashcardViewEditing(false);
      showToast("Flashcard updated");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not update the flashcard. Try again.";
      setFlashcardEditError(message);
    } finally {
      setFlashcardEditSaving(false);
    }
  }

  async function submitNoteEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modalNote) {
      return;
    }
    if (!noteViewIsDirty) {
      return;
    }
    const title = noteViewDraft.title.trim();
    if (!title) {
      setNoteViewError("Title is required.");
      return;
    }
    setNoteViewSaving(true);
    setNoteViewError(null);
    try {
      await updateNote(modalNote.id, {
        title,
        content: noteViewDraft.content.trim() ? noteViewDraft.content : null,
      });
      setNoteViewDraft({ title, content: noteViewDraft.content });
      showToast("Note updated");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not update the note. Try again.";
      setNoteViewError(message);
    } finally {
      setNoteViewSaving(false);
    }
  }

  function openNoteModal(noteId: string) {
    const target = notes.find((note) => note.id === noteId);
    setNoteViewDraft({
      title: target?.title ?? "",
      content: target?.content ?? "",
    });
    setNoteViewError(null);
    setNoteViewSaving(false);
    setModal({ type: "view-note", noteId });
  }

  function openFlashcardModal(flashcardId: string) {
    const target = flashcards.find((card) => card.id === flashcardId);
    setFlashcardEditDraft({
      question: target?.question ?? "",
      answer: target?.answer ?? "",
    });
    setFlashcardViewEditing(false);
    setFlashcardEditError(null);
    setFlashcardEditSaving(false);
    setModal({ type: "view-flashcard", flashcardId });
  }

  function toggleFlashcard(cardId: string) {
    setFlippedCards((previous) => ({
      ...previous,
      [cardId]: !previous[cardId],
    }));
  }

  function startEditingFlashcard() {
    setFlashcardViewEditing(true);
    setFlashcardEditError(null);
    if (modalFlashcard) {
      setFlashcardEditDraft({
        question: modalFlashcard.question,
        answer: modalFlashcard.answer,
      });
    }
  }

  function cancelEditingFlashcard() {
    setFlashcardViewEditing(false);
    setFlashcardEditError(null);
    if (modalFlashcard) {
      setFlashcardEditDraft({
        question: modalFlashcard.question,
        answer: modalFlashcard.answer,
      });
    }
  }

  const modalNote =
    modal?.type === "view-note"
      ? notes.find((note) => note.id === modal.noteId) ?? null
      : null;
  const modalNoteId = modal?.type === "view-note" ? modal.noteId : null;
  const modalFlashcard =
    modal?.type === "view-flashcard"
      ? flashcards.find((card) => card.id === modal.flashcardId) ?? null
      : null;
  const modalNoteHasContent = modalNote?.content
    ? modalNote.content.trim().length > 0
    : false;
  const pendingDeleteNote = pendingDeleteNoteId
    ? notes.find((note) => note.id === pendingDeleteNoteId) ?? null
    : null;
  const isDeletingPendingNote =
    pendingDeleteNoteId !== null && deletingNoteId === pendingDeleteNoteId;
  const noteViewIsDirty =
    modal?.type === "view-note" && modalNote
      ? noteViewDraft.title !== (modalNote.title ?? "") ||
        noteViewDraft.content !== (modalNote.content ?? "")
      : false;

  function showToast(message: string) {
    setToast(message);
    if (toastTimeout.current) {
      clearTimeout(toastTimeout.current);
    }
    toastTimeout.current = setTimeout(() => {
      setToast(null);
      toastTimeout.current = null;
    }, 3000);
  }

  useEffect(() => {
    if (modal?.type === "view-note") {
      setNoteViewDraft({
        title: modalNote?.title ?? "",
        content: modalNote?.content ?? "",
      });
      setNoteViewError(null);
      setNoteViewSaving(false);
    }
  }, [modal?.type, modalNoteId, modalNote?.title, modalNote?.content]);

  useEffect(() => {
    if (!modalNoteId) {
      setAiFlashcardState({ noteId: null, phase: "idle", error: null });
      setQuizState(initialQuizState);
      setNoteSummaryState(initialNoteSummaryState);
      return;
    }

    if (quizState.noteId && quizState.noteId !== modalNoteId) {
      setQuizState(initialQuizState);
    }
    if (noteSummaryState.noteId && noteSummaryState.noteId !== modalNoteId) {
      setNoteSummaryState(initialNoteSummaryState);
    }
  }, [modalNoteId, quizState.noteId, noteSummaryState.noteId]);

  useEffect(() => {
    return () => {
      if (toastTimeout.current) {
        clearTimeout(toastTimeout.current);
      }
    };
  }, []);

  function openDeleteFolderDialog() {
    if (!currentFolder) {
      return;
    }
    setFolderPendingDelete(currentFolder);
  }

  function closeDeleteFolderDialog() {
    setFolderPendingDelete(null);
  }

  async function confirmPendingFolderDeletion() {
    if (!folderPendingDelete) {
      return;
    }
    setIsDeletingFolder(true);
    try {
      await deleteFolder(folderPendingDelete);
      setFolderPendingDelete(null);
      setCurrentFolderId(folderPendingDelete.parentId ?? null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We could not delete the folder. Try again.";
      window.alert(message);
    } finally {
      setIsDeletingFolder(false);
    }
  }

  const canShowWorkspaceContent = !foldersError && !isLoadingWorkspace;

  return (
    <div className="notes-dashboard notes-dashboard--layout">
      <div className="workspace-stack">
        <DashboardHeader
          welcomeMessage={welcomeMessage}
          isRefreshing={isRefreshingWorkspace}
          onRefresh={handleRefreshAll}
          streak={streak}
        />
        <section className="folder-section">
          <FolderBreadcrumbs
            breadcrumbs={breadcrumbs}
            currentFolderId={currentFolderId}
            onNavigate={setCurrentFolderId}
          />
          <FolderToolbar
            currentFolder={currentFolder}
            onDelete={openDeleteFolderDialog}
            isDeleting={isDeletingFolder}
            onShare={openShareFolderModal}
            isSharing={isSharingFolder}
          />
          {foldersError ? (
            <section className="notes-state notes-state--error">
              <strong>We were unable to load your folders.</strong>
              <span>{foldersError}</span>
            </section>
          ) : isLoadingWorkspace ? (
            <section className="notes-state">Loading your workspace…</section>
          ) : (
            <FolderGrid
              folders={childFolders}
              currentFolder={currentFolder}
              onFolderClick={setCurrentFolderId}
              onAddFolder={openCreateFolderModal}
              canAddFolder={canCreateSubfolder}
            />
          )}
        </section>
      </div>
      {canShowWorkspaceContent ? (
        <div className="workspace-panes">
          {currentFolderId ? (
            <>
              <NotesGrid
                notes={notes}
                notesError={notesError}
                folderOptions={folderOptions}
                movingNoteId={movingNoteId}
                canAdd={true}
                canMove={true}
                readOnly={false}
                onAddNote={openCreateNoteModal}
                onOpenNote={openNoteModal}
                onMoveNote={handleMoveNote}
              />
              <FlashcardsGrid
                flashcards={flashcards}
                flashcardsError={flashcardsError}
                flippedCards={flippedCards}
                folderOptions={folderOptions}
                movingFlashcardId={movingFlashcardId}
                currentFolderId={currentFolderId}
                canAdd={true}
                canMove={true}
                readOnly={false}
                onAddFlashcard={openCreateFlashcardModal}
                onToggleFlashcard={toggleFlashcard}
                onOpenFlashcard={openFlashcardModal}
                onMoveFlashcard={handleMoveFlashcard}
                onStudy={handleStartStudy}
              />
            </>
          ) : (
            <section className="notes-state notes-state--subtle workspace-panes__placeholder">
              <strong>Select a folder to manage its content.</strong>
              <span>
                Use the folder area above to drill into folders, or create one
                to get started.
              </span>
            </section>
          )}
        </div>
      ) : null}
      {/* Modals and dialogs */}
      <Modals
        modal={modal}
        setModal={setModal}
        currentFolder={currentFolder}
        folderDraftName={folderDraftName}
        setFolderDraftName={setFolderDraftName}
        folderError={folderError}
        submitFolderForm={submitFolderForm}
        modalSubmitting={modalSubmitting}
        noteDraft={noteDraft}
        setNoteDraft={setNoteDraft}
        noteError={noteError}
        submitNoteForm={submitNoteForm}
        noteUploadingPdf={noteUploadingPdf}
        handlePdfSelected={handlePdfSelected}
        flashcardDraft={flashcardDraft}
        setFlashcardDraft={setFlashcardDraft}
        flashcardError={flashcardError}
        submitFlashcardForm={submitFlashcardForm}
        modalNote={modalNote}
        noteViewDraft={noteViewDraft}
        setNoteViewDraft={setNoteViewDraft}
        noteViewError={noteViewError}
        noteViewIsDirty={noteViewIsDirty}
        noteViewSaving={noteViewSaving}
        submitNoteEdit={submitNoteEdit}
        deletingNoteId={deletingNoteId}
        openDeleteNoteConfirm={openDeleteNoteConfirm}
        aiFlashcardState={aiFlashcardState}
        handleGenerateAiFlashcardsFromNote={handleGenerateAiFlashcardsFromNote}
        noteSummaryState={noteSummaryState}
        handleSummarizeNote={handleSummarizeNote}
        modalNoteHasContent={modalNoteHasContent}
        quizQuestionCount={quizQuestionCount}
        onSelectQuizQuestionCount={(count) => {
          if (QUIZ_QUESTION_CHOICES.includes(count as QuizQuestionChoice)) {
            setQuizQuestionCount(count as QuizQuestionChoice);
          }
        }}
        quizState={quizState}
        onStartQuizFromNote={handleStartQuizFromNote}
        onSubmitQuizAnswer={handleSubmitQuizAnswer}
        onNextQuizQuestion={handleNextQuizQuestion}
        onFinishQuiz={handleFinishQuiz}
        onRestartQuiz={handleRestartQuiz}
        onUpdateQuizAnswer={handleUpdateQuizAnswer}
        onToggleQuizMode={handleToggleQuizMode}
        canUseAiFlashcards={canUseAiFlashcards}
        modalFlashcard={modalFlashcard}
        flashcardViewEditing={flashcardViewEditing}
        flashcardEditDraft={flashcardEditDraft}
        setFlashcardEditDraft={setFlashcardEditDraft}
        flashcardEditError={flashcardEditError}
        flashcardEditSaving={flashcardEditSaving}
        submitFlashcardEdit={submitFlashcardEdit}
        cancelEditingFlashcard={cancelEditingFlashcard}
        startEditingFlashcard={startEditingFlashcard}
        handleDeleteFlashcard={handleDeleteFlashcard}
        deletingFlashcardId={deletingFlashcardId}
      />
      {folderPendingDelete ? (
        <ConfirmDialog
          title={folderPendingDelete.ownerId === userId ? "Delete folder?" : "Leave folder?"}
          description={
            folderPendingDelete.ownerId === userId
              ? `This will permanently remove “${folderPendingDelete.name}”.`
              : `Are you sure you want to leave “${folderPendingDelete.name}”?`
          }
          details={
            folderPendingDelete.ownerId === userId
              ? "All nested folders, notes, and flashcards inside will also be deleted."
              : "You will no longer have access to this folder."
          }
          confirmLabel={
            folderPendingDelete.ownerId === userId ? "Delete folder" : "Leave folder"
          }
          cancelLabel="Cancel"
          onCancel={closeDeleteFolderDialog}
          onConfirm={confirmPendingFolderDeletion}
          busy={isDeletingFolder}
        />
      ) : null}
      {pendingDeleteNoteId ? (
        <ConfirmDialog
          title="Delete note?"
          description={`This will permanently remove “${
            pendingDeleteNote?.title || "Untitled note"
          }”. This action cannot be undone.`}
          details={
            pendingDeleteNote?.content
              ? `Preview: ${createSnippet(pendingDeleteNote.content)}`
              : undefined
          }
          confirmLabel="Delete note"
          cancelLabel="Keep note"
          onCancel={() => setPendingDeleteNoteId(null)}
          onConfirm={confirmPendingNoteDeletion}
          busy={isDeletingPendingNote}
        />
      ) : null}
      <ShareFolderModal
        open={shareModalOpen && Boolean(currentFolder)}
        folderName={currentFolder?.name ?? "Folder"}
        friends={friends}
        onClose={() => {
          setShareModalOpen(false);
          setIsSharingFolder(false);
        }}
        onShare={handleShareFolder}
      />
      {studySession.active && (
        <StudySession
          flashcards={studySession.flashcards}
          onClose={() => setStudySession({ active: false, flashcards: [] })}
        />
      )}
      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
