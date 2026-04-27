import type { Flashcard } from "../../hooks/useFlashcards";
import type { Folder } from "../../hooks/useFolders";
import { formatTimestamp } from "../../lib/utils";
import { Play } from "lucide-react";

type FlashcardsGridProps = {
  flashcards: Flashcard[];
  flashcardsError: string | null;
  flippedCards: Record<string, boolean>;
  folderOptions: Folder[];
  movingFlashcardId: string | null;
  currentFolderId: string | null;
  canAdd: boolean;
  canMove: boolean;
  readOnly?: boolean;
  onAddFlashcard: () => void;
  onToggleFlashcard: (cardId: string) => void;
  onOpenFlashcard: (cardId: string) => void;
  onMoveFlashcard: (cardId: string, folderId: string) => void;
  onStudy?: () => void;
};

export function FlashcardsGrid({
  flashcards,
  flashcardsError,
  flippedCards,
  folderOptions,
  movingFlashcardId,
  currentFolderId,
  canAdd,
  canMove,
  readOnly = false,
  onAddFlashcard,
  onToggleFlashcard,
  onOpenFlashcard,
  onMoveFlashcard,
  onStudy,
}: FlashcardsGridProps) {
  return (
    <section className="dashboard-section">
      <header className="dashboard-section__header">
        <div>
          <h3>Flashcards</h3>
          <span className="dashboard-section__count">
            {flashcards.length} item{flashcards.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="section-actions">
          {onStudy && (
            <button
              type="button"
              className="notes-button notes-button--secondary flex items-center gap-2"
              onClick={onStudy}
              disabled={flashcards.length === 0}>
              <Play size={16} />
              Study Deck
            </button>
          )}
          <button
            type="button"
            className="notes-button notes-button--ghost"
            onClick={onAddFlashcard}
            disabled={!canAdd}>
            Add flashcard
          </button>
        </div>
      </header>
      {flashcardsError ? (
        <div className="notes-state notes-state--error">
          <strong>We were unable to load flashcards.</strong>
          <span>{flashcardsError}</span>
        </div>
      ) : flashcards.length === 0 ? (
        <div className="notes-state notes-state--subtle">
          <strong>No flashcards in this folder yet.</strong>
          <span>Create one to generate AI-powered study drills later.</span>
        </div>
      ) : (
        <ul className="flashcards-grid">
          {flashcards.map((card) => (
            <li key={card.id}>
              <article
                className={`flashcard-card ${
                  flippedCards[card.id] ? "flashcard-card--flipped" : ""
                }`}>
                <div
                  className="flashcard-card__body"
                  role="button"
                  tabIndex={0}
                  aria-pressed={flippedCards[card.id] ? "true" : "false"}
                  onClick={() => onToggleFlashcard(card.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onToggleFlashcard(card.id);
                    }
                  }}>
                  <div className="flashcard-card__face flashcard-card__face--front">
                    <p className="flashcard-face__prompt">Question</p>
                    <p className="flashcard-face__text">{card.question}</p>
                    <p className="flashcard-face__hint">
                      Click to reveal answer
                    </p>
                  </div>
                  <div className="flashcard-card__face flashcard-card__face--back">
                    <p className="flashcard-face__prompt">Answer</p>
                    <p className="flashcard-face__text">{card.answer}</p>
                    <p className="flashcard-face__hint">Click to flip back</p>
                  </div>
                </div>
                <div className="flashcard-card__meta">
                  <time dateTime={card.updatedAt}>
                    Updated {formatTimestamp(card.updatedAt)}
                  </time>
                  {card.deckTitle ? <span>Deck: {card.deckTitle}</span> : null}
                </div>
                <div className="flashcard-card__actions">
                  <button
                    type="button"
                    className="flashcard-detail-button"
                    onClick={() =>
                      !readOnly ? onOpenFlashcard(card.id) : undefined
                    }
                    disabled={readOnly}>
                    Details
                  </button>
                  <div className="entity-move">
                    <span className="entity-move__label">Move</span>
                    <div className="entity-select-wrapper">
                      <select
                        id={`flashcard-${card.id}-move`}
                        className="entity-select"
                        value={card.folderId ?? currentFolderId ?? ""}
                        onChange={(event) => {
                          const target = event.target.value;
                          if (!target || target === card.folderId) {
                            return;
                          }
                          void onMoveFlashcard(card.id, target);
                        }}
                        disabled={movingFlashcardId === card.id || !canMove}>
                        {folderOptions.map((folder) => (
                          <option key={folder.id} value={folder.id}>
                            {folder.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
