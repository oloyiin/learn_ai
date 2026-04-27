import type { Session } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { useFriends } from "../hooks/useFriends";
import { FriendsPanel } from "../components/dashboard/FriendsPanel";

type FriendsPageProps = {
  session: Session;
};

export function FriendsPage({ session }: FriendsPageProps) {
  const userId = session.user.id;

  const {
    friends,
    incomingRequests,
    outgoingRequests,
    isLoading: friendsLoading,
    error: friendsError,
    refresh: refreshFriends,
    sendRequest: sendFriendRequest,
    acceptRequest,
    cancelRequest,
    declineRequest,
    searchProfiles
  } = useFriends(userId);

  async function handleRefreshAll() {
    await refreshFriends();
  }

  return (
    <div className="notes-dashboard notes-dashboard--layout friends-page">
      <header className="notes-hero">
        <div className="notes-hero__text">
          <p className="notes-hero__eyebrow">Connections</p>
          <h2>Your friends</h2>
          <p>See incoming/sent requests in one place.</p>
        </div>
        <div className="notes-hero__actions">
          <button
            type="button"
            className="notes-hero-card notes-hero-card--ghost"
            onClick={handleRefreshAll}
            disabled={friendsLoading}
          >
            <span className="notes-hero-card__label">
              {friendsLoading ? "Refreshing…" : "Refresh"}
            </span>
            <span className="notes-hero-card__hint">Pull the latest friends and requests.</span>
          </button>
        </div>
      </header>

      <FriendsPanel
        friends={friends}
        incomingRequests={incomingRequests}
        outgoingRequests={outgoingRequests}
        isLoading={friendsLoading}
        error={friendsError}
        onSendRequest={sendFriendRequest}
        onAcceptRequest={(id) => acceptRequest(id)}
        onDeclineRequest={(id) => declineRequest(id)}
        onCancelRequest={(id) => cancelRequest(id)}
        searchProfiles={searchProfiles}
        showMessages={false}
        showSearch={false}
      />
    </div>
  );
}
