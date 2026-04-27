import { AuthForm } from "../components/AuthForm";

export function LoginPage() {
  return (
    <div className="login-page">
      <div className="login-columns">
        <div className="login-column">
          <div className="login-box login-info-card app-card">
            <header className="login-card__intro">
              <h1>StudyFlow</h1>
              <p className="login-tagline">An AI-assisted workspace for organised revision.</p>
            </header>
            <p className="login-description">
              Collect notes, sort them into folders, and let your AI assistant turn anything you write into
              targeted flashcards for faster study sessions.
            </p>
            <ul className="login-highlights">
              <li>Keep folders, notes, and flashcards synced across devices.</li>
              <li>Generate decks from any note with one tap.</li>
              <li>Stay motivated with streaks, reminders, and shared folders.</li>
            </ul>
          </div>
        </div>
        <div className="login-column">
          <div className="login-box login-form-card app-card">
            <AuthForm />
          </div>
        </div>
      </div>
    </div>
  );
}
