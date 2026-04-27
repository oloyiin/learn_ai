import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useFriends } from "../hooks/useFriends";
import { useFriendMessages } from "../hooks/useFriendMessages";
import { formatTimestamp } from "../lib/utils";

type MessagesPageProps = {
  session: Session;
};

export function MessagesPage({ session }: MessagesPageProps) {
  const userId = session.user.id;
  const [activeFriendId, setActiveFriendId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const { friends, isLoading, error } = useFriends(userId);
  const { messages, isLoading: messagesLoading, sendMessage, refresh } = useFriendMessages(
    userId,
    activeFriendId
  );

  useEffect(() => {
    if (!activeFriendId && friends.length > 0) {
      setActiveFriendId(friends[0].friendId);
    }
  }, [activeFriendId, friends]);

  async function handleSend() {
    if (!draft.trim()) return;
    await sendMessage(draft);
    setDraft("");
    await refresh();
  }

  return (
    <div className="notes-dashboard notes-dashboard--layout">
      <div className="workspace-stack">
        <header className="notes-hero">
          <div className="notes-hero__text">
            <p className="notes-hero__eyebrow">Messages</p>
            <h2>Chat with friends</h2>
            <p>Select a friend to view your conversation and send messages.</p>
          </div>
        </header>
        {error ? (
          <section className="notes-state notes-state--error">
            <strong>Could not load friends.</strong>
            <span>{error}</span>
          </section>
        ) : isLoading ? (
          <section className="notes-state">Loading friends…</section>
        ) : (
            <div className="shared-layout">
            <div className="messages-sidebar">
              {friends.length === 0 ? (
                <p className="friends-subtle">Add friends to start messaging.</p>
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
                        onClick={() => setActiveFriendId(friend.friendId)}
                        className="friend-select"
                      >
                        <div>
                          <strong>{friend.profile?.username ?? "Unknown"}</strong>
                          <p className="friend-meta">
                            Added {formatTimestamp(friend.acceptedAt)} • Streak{" "}
                            {friend.profile?.streakCount ?? 0}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="messages-thread">
              {!activeFriendId ? (
                <p className="friends-subtle">Select a friend to start messaging.</p>
              ) : messagesLoading ? (
                <p className="friends-subtle">Loading conversation…</p>
              ) : (
                <>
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
                          <span className="message-meta">
                            {formatTimestamp(message.createdAt)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <form
                    className="message-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleSend();
                    }}
                  >
                    <input
                      type="text"
                      placeholder={
                        activeFriendId ? "Write a message" : "Select a friend to start"
                      }
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      disabled={!activeFriendId}
                    />
                    <button type="submit" className="notes-button" disabled={!activeFriendId}>
                      Send
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
