import { FormEvent, useMemo, useState, useEffect } from "react";
import type { Friendship, FriendRequest, FriendProfile } from "../../hooks/useFriends";
import type { FriendMessage } from "../../hooks/useFriendMessages";
import { formatTimestamp } from "../../lib/utils";

type FriendsPanelProps = {
  friends: Friendship[];
  incomingRequests: FriendRequest[];
  outgoingRequests: FriendRequest[];
  isLoading: boolean;
  error: string | null;
  onSendRequest: (userId: string) => Promise<void>;
  onAcceptRequest: (requestId: string) => Promise<void>;
  onDeclineRequest: (requestId: string) => Promise<void>;
  onCancelRequest: (requestId: string) => Promise<void>;
  searchProfiles: (term: string) => Promise<FriendProfile[]>;
  activeFriendId?: string | null;
  onSelectFriend?: (friendId: string) => void;
  messages?: FriendMessage[];
  onSendMessage?: (content: string) => Promise<void>;
  messagesLoading?: boolean;
  showMessages?: boolean;
  showSearch?: boolean;
};

export function FriendsPanel({
  friends,
  incomingRequests,
  outgoingRequests,
  isLoading,
  error,
  onSendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  searchProfiles,
  activeFriendId,
  onSelectFriend,
  messages,
  onSendMessage,
  messagesLoading,
  showMessages = true,
  showSearch = true
}: FriendsPanelProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<FriendProfile[]>([]);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [messageBusy, setMessageBusy] = useState(false);

  const selectedFriendProfile = useMemo(
    () => friends.find((friend) => friend.friendId === activeFriendId)?.profile ?? null,
    [activeFriendId, friends]
  );

  useEffect(() => {
    if (!showSearch) {
      return;
    }
    if (!showSearch) {
      return;
    }
    setSearchBusy(true);
    searchProfiles("")
      .then((results) => {
        setSearchResults(results);
        if (results.length === 0) {
          setSearchFeedback("No other users found yet.");
        } else {
          setSearchFeedback("Showing all users. Use search to filter.");
        }
      })
      .catch((error) => {
        const message =
          error instanceof Error
            ? error.message
            : "We could not load available users right now.";
        setSearchFeedback(message);
      })
      .finally(() => setSearchBusy(false));
  }, [friends, incomingRequests.length, outgoingRequests.length, searchProfiles, showSearch]);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchFeedback(null);
    setSearchBusy(true);
    try {
      const results = await searchProfiles(searchTerm);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchFeedback("No users matched that search.");
      }
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : "We could not complete your search right now.";
      setSearchFeedback(message);
      setSearchResults([]);
    } finally {
      setSearchBusy(false);
    }
  }

  async function handleSendRequest(userId: string) {
    try {
      await onSendRequest(userId);
      setSearchFeedback("Request sent.");
    } catch (caughtError) {
      const message =
        caughtError instanceof Error ? caughtError.message : "We could not send that request.";
      setSearchFeedback(message);
    }
  }

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeFriendId) {
      setSearchFeedback("Choose a friend to start messaging.");
      return;
    }
    const cleaned = messageDraft.trim();
    if (!cleaned) {
      return;
    }
    setMessageBusy(true);
    try {
      await onSendMessage(cleaned);
      setMessageDraft("");
    } catch (caughtError) {
      window.alert(
        caughtError instanceof Error ? caughtError.message : "We could not send your message."
      );
    } finally {
      setMessageBusy(false);
    }
  }

  return (
    <section className="dashboard-section friends-section">
      <header className="dashboard-section__header friends-section__header">
        <div>
          <h3>Friends</h3>
          <p className="dashboard-section__hint">
            Add friends, respond to requests, and see streaks.
          </p>
        </div>
        {isLoading ? <span className="badge">Loading…</span> : null}
      </header>

      {error ? (
        <div className="notes-state notes-state--error">
          <strong>We couldn&rsquo;t load friends.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="friends-grid">
        <div className="friends-column">
        <div className="friends-card">
          <header className="friends-card__header">
            <h4>Requests</h4>
              <div className="friends-badges">
                <span className="badge badge--neutral">
                  Incoming {incomingRequests.length}
                </span>
                <span className="badge badge--neutral">
                  Sent {outgoingRequests.length}
                </span>
              </div>
            </header>
            {incomingRequests.length === 0 && outgoingRequests.length === 0 ? (
              <p className="friends-subtle">No pending requests.</p>
            ) : null}
            {incomingRequests.length > 0 ? (
              <div className="friends-requests">
                <p className="friends-label">Incoming</p>
                <ul className="friends-list">
                  {incomingRequests.map((request) => (
                    <li key={request.id} className="friend-list__item">
                      <div>
                        <strong>{request.otherProfile?.username ?? "Unknown user"}</strong>
                        <p className="friend-meta">
                          Sent {formatTimestamp(request.createdAt)} • Status: {request.status}
                        </p>
                      </div>
                      <div className="friend-actions">
                        <button
                          type="button"
                          className="notes-button notes-button--secondary"
                          onClick={() => onAcceptRequest(request.id)}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="notes-button notes-button--ghost"
                          onClick={() => onDeclineRequest(request.id)}
                        >
                          Decline
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {outgoingRequests.length > 0 ? (
              <div className="friends-requests">
                <p className="friends-label">Sent</p>
                <ul className="friends-list">
                  {outgoingRequests.map((request) => (
                    <li key={request.id} className="friend-list__item">
                      <div>
                        <strong>{request.otherProfile?.username ?? "Unknown user"}</strong>
                        <p className="friend-meta">
                          Sent {formatTimestamp(request.createdAt)} • Status: {request.status}
                        </p>
                      </div>
                      <div className="friend-actions">
                        <button
                          type="button"
                          className="notes-button notes-button--ghost"
                          onClick={() => onCancelRequest(request.id)}
                          disabled={request.status !== "pending"}
                        >
                          Cancel
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <div className="friends-column">
          <div className="friends-card">
            <header className="friends-card__header">
              <h4>All friends</h4>
              <span className="badge">{friends.length}</span>
            </header>
            {friends.length === 0 ? (
              <p className="friends-subtle">No friends yet. Send a request to get started.</p>
            ) : (
              <ul className="friends-list friends-list--selectable">
                {friends.map((friend) => (
                  <li
                    key={friend.friendId}
                    className={`friend-list__item friend-list__item--selectable ${
                      activeFriendId === friend.friendId ? "is-active" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectFriend(friend.friendId)}
                      className="friend-select"
                    >
                      <div>
                        <strong>{friend.profile?.username ?? "Unknown user"}</strong>
                        <p className="friend-meta">
                          Streak: {friend.profile?.streakCount ?? 0} • Joined{" "}
                          {friend.profile?.createdAt ? formatTimestamp(friend.profile.createdAt) : "—"}
                        </p>
                      </div>
                      <span className="friend-meta">Added {formatTimestamp(friend.acceptedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="friends-card">
            <header className="friends-card__header">
              <h4>Profile {showMessages ? "& messages" : ""}</h4>
              {selectedFriendProfile ? (
                <span className="badge">
                  Streak: {selectedFriendProfile.streakCount}
                </span>
              ) : null}
            </header>
            {!activeFriendId ? (
              <p className="friends-subtle">Select a friend to view their profile.</p>
            ) : (
              <>
                {selectedFriendProfile ? (
                  <div className="friend-profile">
                    <p>
                      <strong>{selectedFriendProfile.username}</strong>
                    </p>
                    <p className="friend-meta">
                      Joined {formatTimestamp(selectedFriendProfile.createdAt)} • Streak{" "}
                      {selectedFriendProfile.streakCount}
                    </p>
                  </div>
                ) : null}

                {showMessages && onSendMessage && messages ? (
                  <div className="friend-messages">
                    {messagesLoading ? (
                      <p className="friends-subtle">Loading conversation…</p>
                    ) : messages.length === 0 ? (
                      <p className="friends-subtle">No messages yet. Start the conversation.</p>
                    ) : (
                      <ul className="message-list">
                        {messages.map((message) => (
                          <li
                            key={message.id}
                            className={`message-list__item ${
                              message.senderId === activeFriendId ? "from-them" : "from-me"
                            }`}
                          >
                            <div className="message-bubble">
                              <p>{message.content}</p>
                              <span className="message-meta">{formatTimestamp(message.createdAt)}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form className="message-form" onSubmit={handleSendMessage}>
                      <input
                        type="text"
                        placeholder="Write a message"
                        value={messageDraft}
                        onChange={(event) => setMessageDraft(event.target.value)}
                        disabled={!activeFriendId}
                      />
                      <button type="submit" className="notes-button" disabled={messageBusy || !activeFriendId}>
                        {messageBusy ? "Sending…" : "Send"}
                      </button>
                    </form>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
