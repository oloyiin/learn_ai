import type { Folder } from "../../hooks/useFolders";

type FolderBreadcrumbsProps = {
  breadcrumbs: Folder[];
  currentFolderId: string | null;
  onNavigate: (folderId: string | null) => void;
};

export function FolderBreadcrumbs({
  breadcrumbs,
  currentFolderId,
  onNavigate
}: FolderBreadcrumbsProps) {
  return (
    <nav className="folder-breadcrumbs">
      <button
        type="button"
        className="folder-breadcrumbs__crumb"
        onClick={() => onNavigate(null)}
        disabled={currentFolderId === null}
      >
        All folders
      </button>
      {breadcrumbs.map((folder) => (
        <span key={folder.id} className="folder-breadcrumbs__item">
          <span aria-hidden="true" className="folder-breadcrumbs__separator">
            /
          </span>
          <button
            type="button"
            className="folder-breadcrumbs__crumb"
            onClick={() => onNavigate(folder.id)}
            disabled={currentFolderId === folder.id}
          >
            {folder.name}
          </button>
        </span>
      ))}
    </nav>
  );
}
