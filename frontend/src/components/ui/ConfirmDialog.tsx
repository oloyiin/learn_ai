type ConfirmDialogProps = {
  title: string;
  description: string;
  details?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  busy?: boolean;
};

export function ConfirmDialog({
  title,
  description,
  details,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  busy = false
}: ConfirmDialogProps) {
  return (
    <div className="confirm-dialog-overlay" role="dialog" aria-modal="true">
      <div className="confirm-dialog">
        <div className="confirm-dialog__body">
          <h4>{title}</h4>
          <p>{description}</p>
          {details ? <p className="confirm-dialog__details">{details}</p> : null}
        </div>
        <div className="confirm-dialog__actions">
          <button
            type="button"
            className="modal-button modal-button--ghost"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="modal-button modal-button--danger"
            onClick={() => {
              void onConfirm();
            }}
            disabled={busy}
          >
            {busy ? "Deleting…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
