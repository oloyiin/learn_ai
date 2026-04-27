import type { Note } from "../../hooks/useNotes";
import type { Folder } from "../../hooks/useFolders";
import { createSnippet, formatTimestamp } from "../../lib/utils";

type NotesGridProps = {
  notes: Note[];
  notesError: string | null;
  folderOptions: Folder[];
  movingNoteId: string | null;
  canAdd: boolean;
  canMove: boolean;
  readOnly?: boolean;
  onAddNote: () => void;
  onOpenNote: (noteId: string) => void;
  onMoveNote: (noteId: string, folderId: string) => void;
};

export function NotesGrid({
  notes,
  notesError,
  folderOptions,
  movingNoteId,
  canAdd,
  canMove,
  readOnly = false,
  onAddNote,
  onOpenNote,
  onMoveNote
}: NotesGridProps) {
  return (
    <section className="dashboard-section">
      <header className="dashboard-section__header">
        <div>
          <h3>Notes</h3>
          <span className="dashboard-section__count">
            {notes.length} item{notes.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="section-actions">
          <button type="button" className="notes-button" onClick={onAddNote} disabled={!canAdd}>
            Add note
          </button>
        </div>
      </header>
      {notesError ? (
        <div className="notes-state notes-state--error">
          <strong>We were unable to load notes.</strong>
          <span>{notesError}</span>
        </div>
      ) : notes.length === 0 ? (
        <div className="notes-state notes-state--subtle">
          <strong>No notes in this folder yet.</strong>
          <span>Use the “Add note” button in this section to start writing.</span>
        </div>
      ) : (
        <ul className="notes-grid">
          {notes.map((note) => (
            <li key={note.id}>
              <article
                className="note-card"
                tabIndex={0}
                role="button"
                onClick={() => !readOnly && onOpenNote(note.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (!readOnly) {
                      onOpenNote(note.id);
                    }
                  }
                }}
              >
                <div className="note-card__top">
                  <span className="note-card__icon" aria-hidden="true">
                    📝
                  </span>
                  <div className="note-card__heading">
                    <h3>{note.title}</h3>
                    <div className="note-card__meta">
                      <time dateTime={note.updatedAt}>
                        Updated {formatTimestamp(note.updatedAt)}
                      </time>
                      {note.folderName ? <span>{note.folderName}</span> : null}
                    </div>
                  </div>
                </div>
                <p className="note-card__snippet">{createSnippet(note.content)}</p>
                <div
                  className="entity-move"
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  <span className="entity-move__label">Move</span>
                  <div className="entity-select-wrapper">
                    <select
                      id={`note-${note.id}-move`}
                      className="entity-select"
                      value={note.folderId ?? ""}
                      onChange={(event) => {
                        const target = event.target.value;
                        if (!target || target === note.folderId) {
                          return;
                        }
                        void onMoveNote(note.id, target);
                      }}
                      disabled={movingNoteId === note.id || !canMove}
                    >
                      {folderOptions.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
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
