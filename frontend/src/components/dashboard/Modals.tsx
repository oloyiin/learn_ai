import type { FormEvent, Dispatch, SetStateAction, ChangeEvent, MouseEvent } from 'react';
import type { Folder } from '../../hooks/useFolders';
import type { Note } from '../../hooks/useNotes';
import type { Flashcard } from '../../hooks/useFlashcards';
import type { QuizQuestion } from '../../lib/quiz';
import { Modal } from '../ui/Modal';
import { formatTimestamp } from '../../lib/utils';
import saveIcon from '../../assets/save-icon.svg';
import checkCircleIcon from '../../assets/check-circle-icon.svg';
import trashIcon from '../../assets/trash-icon.svg';
import magicWandIcon from '../../assets/magic-wand-icon.png';
import { useRef } from "react";

type QuizUiStateForModal = {
    noteId: string | null;
    quizId: string | null;
    phase: 'idle' | 'generating' | 'in-progress' | 'finishing' | 'finished';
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
    mode: 'instant' | 'manual';
};

export type ModalState =
    | { type: 'create-folder' }
    | { type: 'create-note' }
    | { type: 'create-flashcard' }
    | { type: 'view-note'; noteId: string }
    | { type: 'view-flashcard'; flashcardId: string };

type ModalsProps = {
    modal: ModalState | null;
    setModal: (modal: ModalState | null) => void;
    // Create Folder
    currentFolder: Folder | null;
    folderDraftName: string;
    setFolderDraftName: (name: string) => void;
    folderError: string | null;
    submitFolderForm: (event: FormEvent<HTMLFormElement>) => void;
    modalSubmitting: boolean;
    // Create Note
    noteDraft: { title: string; content: string };
    setNoteDraft: Dispatch<SetStateAction<{ title: string; content: string }>>;
    noteError: string | null;
    submitNoteForm: (event: FormEvent<HTMLFormElement>) => void;
    noteUploadingPdf: boolean;
    handlePdfSelected: (event: ChangeEvent<HTMLInputElement>) => void;
    // Create Flashcard
    flashcardDraft: { question: string; answer: string };
    setFlashcardDraft: Dispatch<
        SetStateAction<{ question: string; answer: string }>
    >;
    flashcardError: string | null;
    submitFlashcardForm: (event: FormEvent<HTMLFormElement>) => void;
    // View Note
    modalNote: Note | null;
    noteViewDraft: { title: string; content: string };
    setNoteViewDraft: Dispatch<
        SetStateAction<{ title: string; content: string }>
    >;
    noteViewError: string | null;
    noteViewIsDirty: boolean;
    noteViewSaving: boolean;
    submitNoteEdit: (event: FormEvent<HTMLFormElement>) => void;
    deletingNoteId: string | null;
    openDeleteNoteConfirm: (noteId: string) => void;
    aiFlashcardState: {
        noteId: string | null;
        phase: 'idle' | 'request' | 'saving';
        error: string | null;
    };
    handleGenerateAiFlashcardsFromNote: (note: Note) => void;
    noteSummaryState: {
        noteId: string | null;
        phase: 'idle' | 'request' | 'ready';
        summary: string | null;
        keyPoints: string[];
        error: string | null;
    };
    handleSummarizeNote: (note: Note) => void;
    modalNoteHasContent: boolean;
    quizQuestionCount: number;
    onSelectQuizQuestionCount: (count: number) => void;
    quizState: QuizUiStateForModal;
    onStartQuizFromNote: (note: Note) => void;
    onSubmitQuizAnswer: (answerIndex: number | null) => void;
    onNextQuizQuestion: () => void;
    onFinishQuiz: () => void;
    onRestartQuiz: () => void;
    onUpdateQuizAnswer: (answerIndex: number | null) => void;
    onToggleQuizMode: () => void;
    canUseAiFlashcards: boolean;
    // View Flashcard
    modalFlashcard: Flashcard | null;
    flashcardViewEditing: boolean;
    flashcardEditDraft: { question: string; answer: string };
    setFlashcardEditDraft: Dispatch<
        SetStateAction<{ question: string; answer: string }>
    >;
    flashcardEditError: string | null;
    flashcardEditSaving: boolean;
    submitFlashcardEdit: (event: FormEvent<HTMLFormElement>) => void;
    cancelEditingFlashcard: () => void;
    startEditingFlashcard: () => void;
    handleDeleteFlashcard: (flashcardId: string) => void;
    deletingFlashcardId: string | null;
};

export function Modals({
                           modal,
                           setModal,
                           currentFolder,
                           folderDraftName,
                           setFolderDraftName,
                           folderError,
                           submitFolderForm,
                           modalSubmitting,
                           noteDraft,
                           setNoteDraft,
                           noteError,
                           submitNoteForm,
                           flashcardDraft,
                           setFlashcardDraft,
                           flashcardError,
                           submitFlashcardForm,
                           modalNote,
                           noteViewDraft,
                           setNoteViewDraft,
                           noteViewError,
                           noteViewIsDirty,
                           noteViewSaving,
                           submitNoteEdit,
                           deletingNoteId,
                           openDeleteNoteConfirm,
                           aiFlashcardState,
                           handleGenerateAiFlashcardsFromNote,
                           handlePdfSelected,
                           noteUploadingPdf,
                           noteSummaryState,
                           handleSummarizeNote,
                           modalNoteHasContent,
                           quizQuestionCount,
                           onSelectQuizQuestionCount,
                           quizState,
                           onStartQuizFromNote,
                           onSubmitQuizAnswer,
                           onNextQuizQuestion,
                           onFinishQuiz,
                           onRestartQuiz,
                           onUpdateQuizAnswer,
                           onToggleQuizMode,
                           canUseAiFlashcards,
                           modalFlashcard,
                           flashcardViewEditing,
                           flashcardEditDraft,
                           setFlashcardEditDraft,
                           flashcardEditError,
                           flashcardEditSaving,
                           submitFlashcardEdit,
                           cancelEditingFlashcard,
                           startEditingFlashcard,
                           handleDeleteFlashcard,
                           deletingFlashcardId,
                       }: ModalsProps) {
    const pdfFileInputRef = useRef<HTMLInputElement | null>(null);

    if (!modal) {
        return null;
    }

    const optionLetters = ['A', 'B', 'C', 'D', 'E', 'F'];

    const modalNoteId = modal?.type === 'view-note' ? modal.noteId : null;
    const isCurrentNoteSummary =
        modalNoteId !== null && noteSummaryState.noteId === modalNoteId;
    const modalHeaderActions =
        modal.type === 'view-note'
            ? (
                <>
                    <button
                        type='submit'
                        form='note-view-form'
                        className={`modal-button note-save-button ${
                            noteViewIsDirty ? 'note-save-button--dirty' : 'note-save-button--saved'
                        }`}
                        disabled={noteViewSaving}>
                        {noteViewSaving ? (
                            'Saving…'
                        ) : (
                            <>
                                <img
                                    src={noteViewIsDirty ? saveIcon : checkCircleIcon}
                                    alt=''
                                    aria-hidden='true'
                                    className='button-icon'
                                />
                                {noteViewIsDirty ? 'Save changes' : 'Saved'}
                            </>
                        )}
                    </button>
                    <button
                        type='button'
                        className='modal-button modal-button--danger modal-button--icon-only note-delete-button'
                        onClick={() => modalNoteId && openDeleteNoteConfirm(modalNoteId)}
                        disabled={!modalNoteId || deletingNoteId === modalNoteId}
                        aria-label='Delete note'
                        title='Delete note'>
                        {modalNoteId && deletingNoteId === modalNoteId ? (
                            'Deleting…'
                        ) : (
                            <>
                                <img src={trashIcon} alt='' aria-hidden='true' className='button-icon' />
                                <span className='sr-only'>Delete note</span>
                            </>
                        )}
                    </button>
                </>
            )
            : undefined;

    const isCurrentNoteQuiz =
        modal.type === 'view-note' &&
        modalNote &&
        quizState.noteId === modalNote.id;

    const currentQuizQuestion =
        isCurrentNoteQuiz && quizState.questions.length > 0
            ? quizState.questions[quizState.currentIndex]
            : null;

    const currentQuizSelection =
        isCurrentNoteQuiz && typeof quizState.userAnswers[quizState.currentIndex] === 'number'
            ? quizState.userAnswers[quizState.currentIndex]
            : null;

    const currentAnswerResult =
        isCurrentNoteQuiz &&
        quizState.lastAnswerResult &&
        quizState.lastAnswerResult.questionIndex === quizState.currentIndex
            ? quizState.lastAnswerResult
            : null;

    const currentCorrectOptionText =
        currentAnswerResult &&
        typeof currentAnswerResult.correctOptionIndex === 'number' &&
        currentQuizQuestion &&
        Array.isArray(currentQuizQuestion.options)
            ? currentQuizQuestion.options[currentAnswerResult.correctOptionIndex] ?? null
            : null;

    const currentCorrectOptionLabel =
        currentAnswerResult && typeof currentAnswerResult.correctOptionIndex === 'number'
            ? optionLetters[currentAnswerResult.correctOptionIndex] ?? null
            : null;

    const quizBusy =
        isCurrentNoteQuiz &&
        (quizState.phase === 'generating' || quizState.phase === 'finishing');

    const quizHasMoreQuestions =
        isCurrentNoteQuiz &&
        quizState.questions.length > 0 &&
        quizState.currentIndex < quizState.questions.length - 1;

    const quizCountOptions = [5, 10, 20];

    const handleSelectQuizOption = (event: MouseEvent<HTMLButtonElement>, optionIndex: number) => {
        event.preventDefault();
        if (quizBusy) {
            return;
        }
        onUpdateQuizAnswer(optionIndex);
        if (quizState.mode === 'instant') {
            onSubmitQuizAnswer(optionIndex);
        }
    };

    return (
        <Modal
            title={
                modal.type === 'create-folder'
                    ? currentFolder
                        ? `New folder in “${currentFolder.name}”`
                        : 'New folder'
                    : modal.type === 'create-note'
                        ? 'New note'
                        : modal.type === 'create-flashcard'
                            ? 'New flashcard'
                            : modal.type === 'view-note'
                                ? (modalNote?.title ?? noteViewDraft.title) || 'Note'
                                : modalFlashcard?.question ?? 'Flashcard'
            }
            headerActions={modalHeaderActions}
            onClose={() => setModal(null)}>
            {modal.type === 'create-folder' ? (
                <form className='modal-form' onSubmit={submitFolderForm}>
                    <label htmlFor='folder-name'>Folder name</label>
                    <input
                        id='folder-name'
                        type='text'
                        value={folderDraftName}
                        onChange={(event) => setFolderDraftName(event.target.value)}
                        placeholder='e.g. Semester 1'
                        autoFocus
                    />
                    {folderError ? <p className='modal-error'>{folderError}</p> : null}
                    <div className='modal-actions'>
                        <button
                            type='button'
                            className='modal-button modal-button--ghost'
                            onClick={() => setModal(null)}>
                            Cancel
                        </button>
                        <button
                            type='submit'
                            className='modal-button'
                            disabled={modalSubmitting}>
                            {modalSubmitting ? 'Creating…' : 'Create folder'}
                        </button>
                    </div>
                </form>
            ) : null}

            {modal.type === "create-note" ? (
                <form className="modal-form" onSubmit={submitNoteForm}>
                    <label htmlFor="note-title">Note title</label>
                    <input
                        id="note-title"
                        type="text"
                        value={noteDraft.title}
                        onChange={(event) =>
                            setNoteDraft((draft) => ({ ...draft, title: event.target.value }))
                        }
                        placeholder="Derivatives 101"
                        autoFocus
                    />

                    <label htmlFor="note-content">Content</label>

                    {/* PDF upload controls */}
                    <div className="modal-inline-actions">
                        <button
                            type="button"
                            className="modal-button modal-button--secondary"
                            onClick={() => pdfFileInputRef.current?.click()}
                            disabled={noteUploadingPdf || modalSubmitting}
                        >
                            {noteUploadingPdf ? "Uploading PDF…" : "Upload PDF"}
                        </button>
                        <input
                            ref={pdfFileInputRef}
                            type="file"
                            accept="application/pdf"
                            className="sr-only"
                            onChange={handlePdfSelected}
                        />
                    </div>

                    <textarea
                        id="note-content"
                        rows={6}
                        value={noteDraft.content}
                        onChange={(event) =>
                            setNoteDraft((draft) => ({
                                ...draft,
                                content: event.target.value
                            }))
                        }
                        placeholder="Start writing your note here…"
                    />

                    {noteError ? <p className="modal-error">{noteError}</p> : null}

                    <div className="modal-actions">
                        <button
                            type="button"
                            className="modal-button modal-button--ghost"
                            onClick={() => setModal(null)}
                            disabled={noteUploadingPdf || modalSubmitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="modal-button"
                            disabled={modalSubmitting || noteUploadingPdf}
                        >
                            {modalSubmitting ? "Saving…" : "Create note"}
                        </button>
                    </div>
                </form>
            ) : null}

            {modal.type === 'create-flashcard' ? (
                <form className='modal-form' onSubmit={submitFlashcardForm}>
                    <label htmlFor='flashcard-question'>Question</label>
                    <textarea
                        id='flashcard-question'
                        rows={3}
                        value={flashcardDraft.question}
                        onChange={(event) =>
                            setFlashcardDraft((draft) => ({
                                ...draft,
                                question: event.target.value,
                            }))
                        }
                        placeholder='What is the derivative of sin(x)?'
                        autoFocus
                    />
                    <label htmlFor='flashcard-answer'>Answer</label>
                    <textarea
                        id='flashcard-answer'
                        rows={3}
                        value={flashcardDraft.answer}
                        onChange={(event) =>
                            setFlashcardDraft((draft) => ({
                                ...draft,
                                answer: event.target.value,
                            }))
                        }
                        placeholder='cos(x)'
                    />
                    {flashcardError ? (
                        <p className='modal-error'>{flashcardError}</p>
                    ) : null}
                    <div className='modal-actions'>
                        <button
                            type='button'
                            className='modal-button modal-button--ghost'
                            onClick={() => setModal(null)}>
                            Cancel
                        </button>
                        <button
                            type='submit'
                            className='modal-button'
                            disabled={modalSubmitting}>
                            {modalSubmitting ? 'Saving…' : 'Create flashcard'}
                        </button>
                    </div>
                </form>
            ) : null}

            {modal.type === 'view-note' ? (
                <div className='modal-body modal-body--scrollable'>
                    {modalNote ? (
                        <p className='modal-meta'>
                            Updated {formatTimestamp(modalNote.updatedAt)}
                            {modalNote.folderName ? ` · ${modalNote.folderName}` : ''}
                        </p>
                    ) : null}
                    <form
                        id='note-view-form'
                        className='modal-form modal-form--inline'
                        onSubmit={submitNoteEdit}>
                        <label htmlFor='note-view-title'>Title</label>
                        <input
                            id='note-view-title'
                            type='text'
                            value={noteViewDraft.title}
                            onChange={(event) =>
                                setNoteViewDraft((draft) => ({
                                    ...draft,
                                    title: event.target.value,
                                }))
                            }
                            autoFocus
                        />
                        <label htmlFor='note-view-content'>Content</label>
                        <textarea
                            id='note-view-content'
                            rows={10}
                            value={noteViewDraft.content}
                            onChange={(event) =>
                                setNoteViewDraft((draft) => ({
                                    ...draft,
                                    content: event.target.value,
                                }))
                            }
                        />
                        {noteViewError ? (
                            <p className='modal-error'>{noteViewError}</p>
                        ) : null}
                        {modalNoteId === aiFlashcardState.noteId &&
                        aiFlashcardState.error ? (
                            <p className='modal-error'>{aiFlashcardState.error}</p>
                        ) : null}
                        {isCurrentNoteSummary && noteSummaryState.error ? (
                            <p className='modal-error'>{noteSummaryState.error}</p>
                        ) : null}
                        {quizState.error && isCurrentNoteQuiz ? (
                            <p className='modal-error'>{quizState.error}</p>
                        ) : null}
                        {modalNoteId === aiFlashcardState.noteId &&
                        aiFlashcardState.phase !== 'idle' ? (
                            <div
                                className={`ai-flashcard-status ai-flashcard-status--${aiFlashcardState.phase}`}
                                aria-live='polite'>
                                <span className='ai-flashcard-status__spinner' aria-hidden='true' />
                                <div>
                                    <strong>
                                        {aiFlashcardState.phase === 'request'
                                            ? 'Waiting for the AI…'
                                            : 'Saving flashcards…'}
                                    </strong>
                                    <p>
                                        {aiFlashcardState.phase === 'request'
                                            ? 'Hang tight while we apply AI Magic.'
                                            : 'Almost done—adding the generated cards to your workspace.'}
                                    </p>
                                </div>
                            </div>
                        ) : null}
                        <div className='modal-actions modal-actions--wrap note-modal-actions'>
                            {canUseAiFlashcards ? (
                                <button
                                    type='button'
                                    className='modal-button note-ai-button'
                                    onClick={() =>
                                        modalNote && handleGenerateAiFlashcardsFromNote(modalNote)
                                    }
                                    disabled={
                                        !modalNote ||
                                        aiFlashcardState.phase !== 'idle' ||
                                        !modalNoteHasContent
                                    }>
                                    {modalNoteId === aiFlashcardState.noteId &&
                                    aiFlashcardState.phase !== 'idle' ? (
                                        <span className='note-ai-button__status'>
                                            <span className='note-ai-button__spinner' aria-hidden='true' />
                                            {aiFlashcardState.phase === 'request'
                                                ? 'Asking the AI…'
                                                : 'Creating flashcards…'}
                                        </span>
                                    ) : (
                                        <>
                                            <span className='note-ai-button__glow' aria-hidden='true' />
                                            <img
                                                src={magicWandIcon}
                                                alt=''
                                                aria-hidden='true'
                                                className='note-ai-button__icon'
                                            />
                                            <span>Generate AI flashcards</span>
                                        </>
                                    )}
                                </button>
                            ) : null}
                            <button
                                type='button'
                                className='modal-button note-ai-button note-summary-button'
                                onClick={() => modalNote && handleSummarizeNote(modalNote)}
                                disabled={
                                    !modalNote ||
                                    !modalNoteHasContent ||
                                    (isCurrentNoteSummary && noteSummaryState.phase === 'request')
                                }>
                                {isCurrentNoteSummary && noteSummaryState.phase === 'request' ? (
                                    <span className='note-ai-button__status'>
                                        <span className='note-ai-button__spinner' aria-hidden='true' />
                                        Summarizing…
                                    </span>
                                ) : (
                                    <>
                                        <span className='note-ai-button__glow' aria-hidden='true' />
                                        <img
                                            src={magicWandIcon}
                                            alt=''
                                            aria-hidden='true'
                                            className='note-ai-button__icon'
                                        />
                                        <span>Summarize note</span>
                                    </>
                                )}
                            </button>
                        </div>
                        {isCurrentNoteSummary && noteSummaryState.phase === 'request' ? (
                            <div className='note-summary note-summary--status' aria-live='polite'>
                                <span className='note-summary__spinner' aria-hidden='true' />
                                <div>
                                    <strong>Summarizing your note…</strong>
                                    <p>We&apos;re distilling the main ideas. This only takes a moment.</p>
                                </div>
                            </div>
                        ) : null}
                        {isCurrentNoteSummary &&
                        noteSummaryState.phase === 'ready' &&
                        noteSummaryState.summary ? (
                            <div className='note-summary' aria-live='polite'>
                                <p className='note-summary__label'>AI summary</p>
                                <p className='note-summary__text'>{noteSummaryState.summary}</p>
                                {noteSummaryState.keyPoints.length > 0 ? (
                                    <div className='note-summary__points'>
                                        <p>Key takeaways</p>
                                        <ul>
                                            {noteSummaryState.keyPoints.map((point) => (
                                                <li key={point}>{point}</li>
                                            ))}
                                        </ul>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}
                    </form>

                    {modalNote && (
                        <section className='note-quiz'>
                            <header className='note-quiz__header'>
                                <div>
                                    <h3 className='note-quiz__title'>Quiz from this note</h3>
                                    <p className='note-quiz__subtitle'>
                                        Turn this note into quick practice questions.
                                    </p>
                                </div>
                                {isCurrentNoteQuiz && quizState.questions.length > 0 ? (
                                    <span className='note-quiz__badge'>
                                            {quizState.questions.length} question
                                        {quizState.questions.length === 1 ? '' : 's'}
                                        </span>
                                ) : null}
                            </header>

                            {!isCurrentNoteQuiz || (!quizState.quizId && quizState.phase === 'idle') ? (
                                <div className='note-quiz__card note-quiz__card--start'>
                                    <div className='note-quiz__start-text'>
                                        <p className='note-quiz__start-heading'>Ready to test yourself?</p>
                                        <p className='note-quiz__start-copy'>
                                            We’ll generate a short quiz tailored to this note so you can
                                            quickly check your understanding.
                                        </p>
                                    </div>
                                    <div className='note-quiz__count-selector'>
                                        <p className='note-quiz__count-label'>Number of questions</p>
                                        <div className='note-quiz__count-buttons'>
                                            {quizCountOptions.map((count) => {
                                                const active = quizQuestionCount === count;
                                                return (
                                                    <button
                                                        key={`quiz-count-${count}`}
                                                        type='button'
                                                        className={`note-quiz__count-button${
                                                            active ? ' note-quiz__count-button--active' : ''
                                                        }`}
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            onSelectQuizQuestionCount(count);
                                                        }}
                                                        disabled={quizBusy}>
                                                        {count}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <button
                                        type='button'
                                        className='modal-button note-quiz__primary-button'
                                        onClick={() => onStartQuizFromNote(modalNote)}
                                        disabled={quizBusy || !modalNoteHasContent}>
                                        {quizBusy ? 'Preparing quiz…' : 'Create quiz'}
                                    </button>
                                </div>
                            ) : null}

                            {isCurrentNoteQuiz && quizState.phase === 'generating' ? (
                                <div className='note-quiz__card note-quiz__card--status'>
                                    <div className='note-quiz__spinner' aria-hidden='true' />
                                    <div>
                                        <p className='note-quiz__status-title'>Preparing your quiz…</p>
                                        <p className='note-quiz__status-text'>
                                            Analysing your note and writing questions. This should only take a
                                            moment.
                                        </p>
                                    </div>
                                </div>
                            ) : null}

                            {isCurrentNoteQuiz && currentQuizQuestion && quizState.phase !== 'finished' ? (
                                    <div className='note-quiz__card'>
                                        <div className='note-quiz__progress-row'>
                                            <p className='note-quiz__progress'>
                                                Question {quizState.currentIndex + 1} of {quizState.questions.length}
                                            </p>
                                            <div className='note-quiz__mode'>
                                                <button className='note-quiz__mode-tag'
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            onToggleQuizMode();
                                                        }}
                                                        disabled={!!quizBusy}>
                                                    {quizState.mode === 'instant'
                                                        ? 'Instant feedback'
                                                        : 'Check on button'}
                                                </button>
                                            </div>
                                        </div>
                                        <div className='note-quiz__progress-bar-wrapper' aria-hidden='true'>
                                            <div className='note-quiz__progress-bar'>
                                                <div
                                                    className='note-quiz__progress-bar-fill'
                                                    style={{
                                                        width: `${
                                                            ((quizState.currentIndex + 1) /
                                                                quizState.questions.length) *
                                                            100
                                                        }%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                        <div className='note-quiz__question'>
                                            <h4 className='note-quiz__question-label'>Question</h4>
                                            <p className='note-quiz__question-text'>
                                                {currentQuizQuestion.question}
                                            </p>
                                        </div>
                                        <p className='note-quiz__answer-label'>Choose an answer</p>
                                        <div className='note-quiz__options'>
                                            {currentQuizQuestion?.options?.map((option, index) => {
                                                const optionLabel = optionLetters[index] ?? `${index + 1}`;
                                                const isSelected =
                                                    typeof currentQuizSelection === 'number' &&
                                                    currentQuizSelection === index;
                                                const isCorrect =
                                                    !!currentAnswerResult &&
                                                    typeof currentAnswerResult.correctOptionIndex === 'number' &&
                                                    currentAnswerResult.correctOptionIndex === index;
                                                const isIncorrectSelection =
                                                    !!currentAnswerResult &&
                                                    !currentAnswerResult.correct &&
                                                    isSelected;

                                                let optionClass = 'note-quiz__option-button';
                                                if (isCorrect) {
                                                    optionClass += ' note-quiz__option-button--correct';
                                                } else if (isIncorrectSelection) {
                                                    optionClass += ' note-quiz__option-button--incorrect';
                                                } else if (isSelected) {
                                                    optionClass += ' note-quiz__option-button--selected';
                                                }

                                                return (
                                                    <button
                                                        key={`${index}-${option}`}
                                                        type='button'
                                                        className={optionClass}
                                                        onClick={(event) => handleSelectQuizOption(event, index)}
                                                        disabled={quizBusy}>
                                                        <span className='note-quiz__option-label'>
                                                            {optionLabel}
                                                        </span>
                                                        <span className='note-quiz__option-text'>{option}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {currentAnswerResult ? (
                                            <div
                                                className={`note-quiz__feedback note-quiz__feedback--${
                                                    currentAnswerResult.correct ? 'correct' : 'incorrect'
                                                }`}>
                                                <strong className='note-quiz__feedback-title'>
                                                    {currentAnswerResult.correct ? 'Nice work!' : 'Not quite there.'}
                                                </strong>
                                                {currentCorrectOptionText ? (
                                                    <p className='note-quiz__feedback-text'>
                                                        Correct answer:{' '}
                                                        <span className='note-quiz__feedback-answer'>
                                                                {currentCorrectOptionLabel
                                                                    ? `${currentCorrectOptionLabel}. `
                                                                    : ''}
                                                            {currentCorrectOptionText}
                                                            </span>
                                                    </p>
                                                ) : null}
                                            </div>
                                        ) : null}
                                        <div className='note-quiz__actions'>
                                            <button
                                                type='button'
                                                className='modal-button note-quiz__primary-button'
                                                onClick={(event) => {
                                                    event.preventDefault();
                                                    onSubmitQuizAnswer(currentQuizSelection);
                                                }}
                                                disabled={
                                                    quizBusy ||
                                                    typeof currentQuizSelection !== 'number'
                                                }>
                                                Check answer
                                            </button>
                                            {quizHasMoreQuestions ? (
                                                <button
                                                    type='button'
                                                    className='modal-button modal-button--ghost note-quiz__secondary-button'
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        onNextQuizQuestion();
                                                    }}
                                                    disabled={!!quizBusy}>
                                                    Next question
                                                </button>
                                            ) : (
                                                <button
                                                    type='button'
                                                    className='modal-button modal-button--ghost note-quiz__secondary-button'
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        onFinishQuiz();
                                                    }}
                                                    disabled={!!quizBusy}>
                                                    Finish quiz
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ) : null}

                            {isCurrentNoteQuiz && quizState.phase === 'finished' && quizState.result ? (
                                <div className='note-quiz__card note-quiz__card--summary'>
                                    <p className='note-quiz__summary-label'>Quiz summary</p>
                                    <p className='note-quiz__summary-main'>
                                        {quizState.result.score} / {quizState.result.total}{' '}
                                        correct
                                    </p>
                                    <p className='note-quiz__summary-percentage'>
                                        {quizState.result.percentage.toFixed(1)}%
                                    </p>
                                    <p className='note-quiz__summary-text'>
                                        {quizState.result.percentage >= 80
                                            ? 'Great job—keep reinforcing what you know.'
                                            : quizState.result.percentage >= 50
                                                ? 'Nice effort. A quick review of the trickier parts will help.'
                                                : 'Good start. Try revisiting the note and retake the quiz.'}
                                    </p>
                                    <div className='note-quiz__actions'>
                                        <button
                                            type='button'
                                            className='modal-button note-quiz__primary-button'
                                            onClick={(event) => {
                                                event.preventDefault();
                                                onRestartQuiz();
                                            }}>
                                            Retake quiz
                                        </button>
                                    </div>
                                </div>
                            ) : null}
                        </section>)}

                </div>
            ):null}
            {modal.type === 'view-flashcard' && modalFlashcard ? (
                <div className='modal-body modal-body--scrollable'>
                    <p className='modal-meta'>
                        Updated {formatTimestamp(modalFlashcard.updatedAt)}
                        {modalFlashcard.deckTitle
                            ? ` · Deck: ${modalFlashcard.deckTitle}`
                            : ''}
                    </p>
                    {flashcardViewEditing ? (
                        <form className='modal-form' onSubmit={submitFlashcardEdit}>
                            <label htmlFor='flashcard-edit-question'>Question</label>
                            <textarea
                                id='flashcard-edit-question'
                                rows={4}
                                value={flashcardEditDraft.question}
                                onChange={(event) =>
                                    setFlashcardEditDraft((draft) => ({
                                        ...draft,
                                        question: event.target.value,
                                    }))
                                }
                                autoFocus
                            />
                            <label htmlFor='flashcard-edit-answer'>Answer</label>
                            <textarea
                                id='flashcard-edit-answer'
                                rows={4}
                                value={flashcardEditDraft.answer}
                                onChange={(event) =>
                                    setFlashcardEditDraft((draft) => ({
                                        ...draft,
                                        answer: event.target.value,
                                    }))
                                }
                            />
                            {flashcardEditError ? (
                                <p className='modal-error'>{flashcardEditError}</p>
                            ) : null}
                            <div className='modal-actions'>
                                <button
                                    type='button'
                                    className='modal-button modal-button--ghost'
                                    onClick={cancelEditingFlashcard}>
                                    Cancel
                                </button>
                                <button
                                    type='submit'
                                    className='modal-button'
                                    disabled={flashcardEditSaving}>
                                    {flashcardEditSaving ? 'Saving…' : 'Save changes'}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <>
                            <div className='flashcard-detail'>
                                <h4>Question</h4>
                                <p>{modalFlashcard.question}</p>
                                <h4>Answer</h4>
                                <p>{modalFlashcard.answer}</p>
                            </div>
                            <div className='modal-actions modal-actions--wrap'>
                                <button
                                    type='button'
                                    className='modal-button'
                                    onClick={startEditingFlashcard}>
                                    Edit flashcard
                                </button>
                                <button
                                    type='button'
                                    className='modal-button modal-button--danger modal-button--icon-only'
                                    onClick={() => handleDeleteFlashcard(modalFlashcard.id)}
                                    disabled={deletingFlashcardId === modalFlashcard.id}>
                                    {deletingFlashcardId === modalFlashcard.id ? (
                                        'Deleting…'
                                    ) : (
                                        <>
                                            <img
                                                src={trashIcon}
                                                alt=''
                                                aria-hidden='true'
                                                className='button-icon'
                                            />
                                            <span className='sr-only'>Delete flashcard</span>
                                        </>
                                    )}
                                </button>
                                <button
                                    type='button'
                                    className='modal-button modal-button--ghost'
                                    onClick={() => setModal(null)}>
                                    Close
                                </button>
                            </div>
                        </>
                    )}
                </div>
            ) : null}
        </Modal>
    );
}
