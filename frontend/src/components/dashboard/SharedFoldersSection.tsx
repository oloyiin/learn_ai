import type { SharedFolder } from "../../hooks/useSharedFolders";
import type { Note } from "../../hooks/useNotes";
import type { Flashcard } from "../../hooks/useFlashcards";
import { createSnippet, formatTimestamp } from "../../lib/utils";

type SharedFoldersSectionProps = {
  sharedFolders: SharedFolder[];
  isLoading: boolean;
  error: string | null;
  selectedFolderId: string | null;
  onSelect: (folderId: string | null) => void;
  content: {
    notes: Note[];
    flashcards: Flashcard[];
    isLoading: boolean;
    error: string | null;
  };
};

export function SharedFoldersSection({
  sharedFolders,
  isLoading,
  error,
  selectedFolderId,
  onSelect,
  content
}: SharedFoldersSectionProps) {
  return (
    <section className="dashboard-section shared-section">
      <header className="dashboard-section__header">
        <div>
          <h3>Shared with you</h3>
          <p className="dashboard-section__hint">
            Folders that friends have shared. You can browse their notes and flashcards here.
          </p>
        </div>
        <span className="badge">{sharedFolders.length}</span>
      </header>

      {error ? (
        <div className="notes-state notes-state--error">
          <strong>We couldn&rsquo;t load shared folders.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {isLoading ? (
        <div className="notes-state">Loading shared folders…</div>
      ) : sharedFolders.length === 0 ? (
        <div className="notes-state notes-state--subtle">
          <strong>No shared folders yet.</strong>
          <span>When a friend shares a folder with you, it will appear here.</span>
        </div>
      ) : (
        <div className="shared-layout">
          <ul className="shared-list">
            {sharedFolders.map((shared) => (
              <li key={shared.shareId}>
                <button
                  type="button"
                  className={`shared-card ${selectedFolderId === shared.folderId ? "is-active" : ""}`}
                  onClick={() => onSelect(shared.folderId)}
                >
                  <div className="shared-card__header">
                    <span className="shared-card__title">{shared.name}</span>
                    <span className="badge badge--neutral">{shared.role}</span>
                  </div>
                  <p className="shared-card__meta">
                    Shared by {shared.owner?.username ?? "Unknown"} · Updated{" "}
                    {formatTimestamp(shared.updatedAt)}
                  </p>
                  {shared.description ? (
                    <p className="shared-card__description">{shared.description}</p>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>

          <div className="shared-details">
            {!selectedFolderId ? (
              <div className="notes-state notes-state--subtle">
                <strong>Select a shared folder to browse its content.</strong>
              </div>
            ) : content.isLoading ? (
              <div className="notes-state">Loading folder content…</div>
            ) : content.error ? (
              <div className="notes-state notes-state--error">
                <strong>Unable to load shared folder.</strong>
                <span>{content.error}</span>
              </div>
            ) : (
              <div className="shared-content">
                <div className="shared-content__column">
                  <h4>Notes</h4>
                  {content.notes.length === 0 ? (
                    <p className="friends-subtle">No notes in this folder.</p>
                  ) : (
                    <ul className="shared-items">
                      {content.notes.map((note) => (
                        <li key={note.id} className="shared-item">
                          <div>
                            <strong>{note.title}</strong>
                            {note.content ? (
                              <p className="shared-item__snippet">{createSnippet(note.content)}</p>
                            ) : null}
                          </div>
                          <span className="shared-item__meta">
                            Updated {formatTimestamp(note.updatedAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="shared-content__column">
                  <h4>Flashcards</h4>
                  {content.flashcards.length === 0 ? (
                    <p className="friends-subtle">No flashcards in this folder.</p>
                  ) : (
                    <ul className="shared-items">
                      {content.flashcards.map((card) => (
                        <li key={card.id} className="shared-item">
                          <div>
                            <strong>{card.question}</strong>
                            <p className="shared-item__snippet">Answer: {card.answer}</p>
                          </div>
                          <span className="shared-item__meta">
                            Updated {formatTimestamp(card.updatedAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
