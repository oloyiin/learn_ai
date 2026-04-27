import type { Folder } from "../../hooks/useFolders";
import { formatTimestamp } from "../../lib/utils";

type FolderGridProps = {
  folders: Folder[];
  currentFolder: Folder | null;
  onFolderClick: (folderId: string) => void;
  onAddFolder: () => void;
  canAddFolder: boolean;
};

export function FolderGrid({
  folders,
  currentFolder,
  onFolderClick,
  onAddFolder,
  canAddFolder
}: FolderGridProps) {
  return (
    <section className="dashboard-section">
      <header className="dashboard-section__header">
        <div>
          <h3>Folders</h3>
          <span className="dashboard-section__count">
            {folders.length} item{folders.length === 1 ? "" : "s"}
          </span>
        </div>
        {canAddFolder ? (
          <div className="section-actions">
            <button
              type="button"
              className="notes-button notes-button--secondary"
              onClick={onAddFolder}
            >
              Add folder
            </button>
          </div>
        ) : null}
      </header>
      {folders.length === 0 ? (
        <div className="notes-state notes-state--subtle">
          <strong>{currentFolder ? "No subfolders yet." : "No folders yet."}</strong>
          <span>
            {currentFolder
              ? canAddFolder
                ? "Use the “Add folder” button to create nested folders inside this location."
                : "This folder has no subfolders."
              : "Create a folder to start organising your notes and flashcards."}
          </span>
        </div>
      ) : (
        <ul className="folder-grid">
          {folders.map((folder) => (
            <li key={folder.id}>
              <button
                type="button"
                className="folder-card"
                onClick={() => onFolderClick(folder.id)}
              >
                {folder.isShared ? (
                  <span className="folder-card__badge">Shared</span>
                ) : null}
                <span className="folder-card__icon" aria-hidden="true">
                  📁
                </span>
                <span className="folder-card__name">{folder.name}</span>
                <span className="folder-card__meta">
                  {folder.isShared && folder.ownerUsername
                    ? `From ${folder.ownerUsername} · `
                    : ""}
                  Updated {formatTimestamp(folder.updatedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
