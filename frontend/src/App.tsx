import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabaseClient";
import { LoginPage } from "./pages/LoginPage";
import { NotesDashboard } from "./pages/NotesDashboard";
import { FriendsPage } from "./pages/FriendsPage";
import { FindFriendsPage } from "./pages/FindFriendsPage";
import { MessagesPage } from "./pages/MessagesPage";
import logOutIcon from "./assets/log-out-icon.svg";
import { CalendarView } from "./pages/CalendarView";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activePage, setActivePage] = useState<"workspace" | "friends" | "find" | "messages" | "calendar">(
    "workspace"
  );

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session ?? null);
      })
      .catch((error) => {
        console.error("Error loading session", error);
      })
      .finally(() => setIsLoading(false));

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  if (isLoading) {
    return <div className="app-loading">Loading StudyFlow…</div>;
  }

  if (!session) {
    return <LoginPage />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-branding">
          <h1>StudyFlow</h1>
          {session.user.email ? <span className="app-user-email">{session.user.email}</span> : null}
        </div>
        <nav className="app-nav" aria-label="Main">
          <button
            type="button"
            className={`app-nav__link ${activePage === "workspace" ? "is-active" : ""}`}
            onClick={() => setActivePage("workspace")}
          >
            Workspace
          </button>
          <button
            type="button"
            className={`app-nav__link ${activePage === "friends" ? "is-active" : ""}`}
            onClick={() => setActivePage("friends")}
          >
            Friends
          </button>
          <button
            type="button"
            className={`app-nav__link ${activePage === "find" ? "is-active" : ""}`}
            onClick={() => setActivePage("find")}
          >
            Find friends
          </button>
          <button
            type="button"
            className={`app-nav__link ${activePage === "messages" ? "is-active" : ""}`}
            onClick={() => setActivePage("messages")}
          >
            Messages
          </button>
          <button
            type="button"
            className={`app-nav__link ${activePage === "calendar" ? "is-active" : ""}`}
            onClick={() => setActivePage("calendar")}
          >
          Calendar
        </button>
        </nav>
        <button
          type="button"
          className="app-signout"
          aria-label="Sign out"
          onClick={() => {
            supabase.auth.signOut().catch((error) => console.error("Sign out failed", error));
          }}
        >
          <img src={logOutIcon} alt="" aria-hidden="true" />
        </button>
      </header>
      <main className="app-content">
        {activePage === "workspace" ? (
          <NotesDashboard session={session} />
        ) : activePage === "friends" ? (
          <FriendsPage session={session} />
        ) : activePage === "find" ? (
          <FindFriendsPage session={session} />
        ) : activePage == "messages" ? (
          <MessagesPage session={session} />
        ) : (
          <CalendarView />
        )}
      </main>
    </div>
  );
}
