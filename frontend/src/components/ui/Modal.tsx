import type { ReactNode } from "react";
import closeIcon from "../../assets/x-icon.svg";

type ModalProps = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  headerActions?: ReactNode;
};

export function Modal({ title, children, onClose, headerActions }: ModalProps) {
  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        onClose();
      }}
    >
      <div
        className="modal"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <header className="modal-header">
          <h3>{title}</h3>
          <div className="modal-header__actions">
            {headerActions}
            <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
              <img src={closeIcon} alt="" aria-hidden="true" className="button-icon" />
              <span className="sr-only">Close modal</span>
            </button>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
