import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useFriends } from "../hooks/useFriends";
import type { FriendProfile } from "../hooks/useFriends";
import { formatTimestamp } from "../lib/utils";

type FindFriendsPageProps = {
  session: Session;
};

export function FindFriendsPage({ session }: FindFriendsPageProps) {
  const userId = session.user.id;
  const {
    friends,
    incomingRequests,
    outgoingRequests,
    isLoading,
    error,
    sendRequest,
    searchProfiles
  } = useFriends(userId);

  const [term, setTerm] = useState("");
  const [results, setResults] = useState<FriendProfile[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setSearching(true);
    searchProfiles("")
      .then((data) => {
        setResults(data);
        if (data.length === 0) {
          setFeedback("No other users found yet.");
        } else {
          setFeedback("Showing everyone. Use search to filter.");
        }
      })
      .catch((caught) => {
        const msg = caught instanceof Error ? caught.message : "Could not load users.";
        setFeedback(msg);
        setResults([]);
      })
      .finally(() => setSearching(false));
  }, [searchProfiles]);

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearching(true);
    setFeedback(null);
    const data = await searchProfiles(term);
    setResults(data);
    if (data.length === 0) {
      setFeedback("No users matched that search.");
    }
    setSearching(false);
  }

  const excludedIds = new Set<string>([
    userId,
    ...friends.map((f) => f.friendId),
    ...incomingRequests.map((r) => r.otherUserId),
    ...outgoingRequests.map((r) => r.otherUserId)
  ]);

  return (
    <div className="notes-dashboard notes-dashboard--layout friends-page">
      <header className="notes-hero">
        <div className="notes-hero__text">
          <p className="notes-hero__eyebrow">Find friends</p>
          <h2>Discover classmates</h2>
          <p>Browse everyone on the app and send them a friend request.</p>
        </div>
      </header>

      {error ? (
        <section className="notes-state notes-state--error">
          <strong>We couldn&rsquo;t load users.</strong>
          <span>{error}</span>
        </section>
      ) : null}

      <section className="dashboard-section">
        <header className="dashboard-section__header">
          <div>
            <h3>All users</h3>
            <p className="dashboard-section__hint">Search by username.</p>
          </div>
        </header>
        <form className="friend-search" onSubmit={handleSearch}>
          <input
            type="text"
            placeholder="Search username"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
          <button type="submit" className="notes-button" disabled={searching}>
            {searching ? "Searching…" : "Search"}
          </button>
        </form>
        {feedback ? <p className="friends-feedback">{feedback}</p> : null}
        {isLoading ? (
          <p className="friends-subtle">Loading users…</p>
        ) : results.length === 0 ? (
          <p className="friends-subtle">No users to show.</p>
        ) : (
          <ul className="friends-list friends-list--minimal">
            {results
              .filter((profile) => !excludedIds.has(profile.id))
              .map((profile) => (
                <li key={profile.id} className="friend-list__item">
                  <div>
                    <strong>{profile.username ?? "Unknown"}</strong>
                    <p className="friend-meta">
                      Joined {formatTimestamp(profile.createdAt)} • Streak {profile.streakCount}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="notes-button notes-button--secondary"
                    onClick={() => sendRequest(profile.id)}
                    disabled={searching}
                  >
                    Add
                  </button>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
