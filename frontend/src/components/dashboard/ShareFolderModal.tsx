import { FormEvent, useEffect, useState } from "react";
import type { Friendship } from "../../hooks/useFriends";
import { Modal } from "../ui/Modal";

type ShareFolderModalProps = {
  open: boolean;
  folderName: string;
  friends: Friendship[];
  onClose: () => void;
  onShare: (friendId: string) => Promise<void>;
};

export function ShareFolderModal({ open, folderName, friends, onClose, onShare }: ShareFolderModalProps) {
  const [selectedFriendId, setSelectedFriendId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setError(null);
      setBusy(false);
      if (friends.length === 1) {
        setSelectedFriendId(friends[0].friendId);
      } else {
        setSelectedFriendId("");
      }
    }
  }, [friends, open]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!selectedFriendId) {
      setError("Choose a friend to share with.");
      return;
    }
    setBusy(true);
    try {
      await onShare(selectedFriendId);
      setSelectedFriendId("");
      onClose();
    } catch (caughtError) {
      const message =
        caughtError instanceof Error ? caughtError.message : "Unable to share this folder.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Share “${folderName}”`} onClose={onClose}>
      <form className="modal-form" onSubmit={handleSubmit}>
        <label htmlFor="share-friend">Friend</label>
        <select
          id="share-friend"
          value={selectedFriendId}
          onChange={(event) => setSelectedFriendId(event.target.value)}
        >
          <option value="">Select a friend</option>
          {friends.map((friend) => (
            <option key={friend.friendId} value={friend.friendId}>
              {friend.profile?.username ?? "Unknown user"}
            </option>
          ))}
        </select>
        <p className="modal-hint">
          Friends receive view access to this folder&rsquo;s notes and flashcards.
        </p>
        {error ? <p className="modal-error">{error}</p> : null}
        <div className="modal-actions">
          <button type="button" className="modal-button modal-button--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="modal-button" disabled={busy || friends.length === 0}>
            {busy ? "Sharing…" : "Share folder"}
          </button>
        </div>
        {friends.length === 0 ? (
          <p className="friends-subtle">You need a friend before you can share.</p>
        ) : null}
      </form>
    </Modal>
  );
}
