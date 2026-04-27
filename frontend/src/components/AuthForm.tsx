import { FormEvent, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";

type AuthMode = "sign-in" | "sign-up";

type FeedbackState =
  | {
      type: "error" | "success";
      message: string;
    }
  | null;

export function AuthForm() {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const modeCopy = useMemo(
    () =>
      mode === "sign-in"
        ? { title: "Sign in", cta: "Sign in", helper: "Create account", toggle: "Need an account?" }
        : {
            title: "Create your account",
            cta: "Sign up",
            helper: "Sign in",
            toggle: "Already registered?"
          },
    [mode]
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setLoading(true);

    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
          throw error;
        }
        setFeedback({
          type: "success",
          message:
            "Account created! Check your inbox for a confirmation email before signing in."
        });
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setFeedback({ type: "error", message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <header className="auth-header">
        <h2>{modeCopy.title}</h2>
        <p>
          Use your StudyFlow account to sync notes, flashcards, and study progress across devices.
        </p>
      </header>

      <label className="auth-label" htmlFor="email">
        Email
      </label>
      <input
        id="email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
        placeholder="you@college.ie"
        autoComplete="email"
      />

      <label className="auth-label" htmlFor="password">
        Password
      </label>
      <input
        id="password"
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        required
        minLength={6}
        placeholder="At least 6 characters"
        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
      />

      {feedback ? (
        <p className={`auth-feedback auth-feedback--${feedback.type}`}>{feedback.message}</p>
      ) : null}

      <button className="auth-submit" type="submit" disabled={loading}>
        {loading ? "Working..." : modeCopy.cta}
      </button>

      <footer className="auth-footer">
        <span>{modeCopy.toggle}</span>
        <button
          type="button"
          className="auth-toggle"
          onClick={() => {
            setFeedback(null);
            setPassword("");
            setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          }}
        >
          {modeCopy.helper}
        </button>
      </footer>
    </form>
  );
}
