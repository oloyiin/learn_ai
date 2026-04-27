import type { Folder } from "../../hooks/useFolders";
import { formatTimestamp } from "../../lib/utils";
import trashIcon from "../../assets/trash-icon.svg";

type FolderToolbarProps = {
  currentFolder: Folder | null;
  onDelete: () => void;
  isDeleting: boolean;
  onShare: () => void;
  isSharing: boolean;
};

export function FolderToolbar({
  currentFolder,
  onDelete,
  isDeleting,
  onShare,
  isSharing
}: FolderToolbarProps) {
  if (!currentFolder) {
    return (
      <section className="folder-toolbar folder-toolbar--empty">
        <div>
          <p className="folder-toolbar__eyebrow">No folder selected</p>
          <h3>Choose a folder to access notes and flashcards.</h3>
          <p className="folder-toolbar__description">
            Create a new folder or pick one from the grid below.
          </p>
        </div>
      </section>
    );
  }

  const sharedWithUsernames = Array.from(new Set(currentFolder.sharedWithUsernames ?? []));
  const sharedCount = sharedWithUsernames.length;
  const sharedNames = sharedWithUsernames.length > 0 ? sharedWithUsernames.join(", ") : null;

  const sharedDescription = currentFolder.isShared
    ? currentFolder.ownerUsername
      ? `Shared by ${currentFolder.ownerUsername}`
      : "Shared folder"
    : sharedCount > 0
    ? `Shared with ${sharedNames ?? `${sharedCount} friend${sharedCount === 1 ? "" : "s"}`}`
    : "Not shared yet";

  return (
    <section className="folder-toolbar">
      <div>
        <p className="folder-toolbar__eyebrow">Current folder</p>
        <h3>{currentFolder.name}</h3>
        {currentFolder.description ? (
          <p className="folder-toolbar__description">{currentFolder.description}</p>
        ) : (
          <p className="folder-toolbar__description">
            Created {formatTimestamp(currentFolder.createdAt)}
          </p>
        )}
        <p className="folder-toolbar__description">{sharedDescription}</p>
      </div>
      <div className="folder-toolbar__actions">
        <button
          type="button"
          className="notes-button"
          onClick={onShare}
          disabled={isSharing || currentFolder.isShared}
        >
          {isSharing ? "Sharing…" : currentFolder.isShared ? "Shared folder" : "Share with friend"}
        </button>
        <button
          type="button"
          className="notes-button notes-button--danger"
          onClick={onDelete}
          disabled={isDeleting}
        >
          {isDeleting ? (
            "Deleting…"
          ) : (
            <>
              <img src={trashIcon} alt="" aria-hidden="true" className="button-icon" />
              <span className="sr-only">Delete folder</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
