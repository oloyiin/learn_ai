import { FormEvent, useState } from "react";
import type { Profile } from "../../hooks/useProfile";

type ProfileSettingsProps = {
  profile: Profile | null;
  onUpdateUsername: (username: string) => Promise<void>;
};

export function ProfileSettings({ profile, onUpdateUsername }: ProfileSettingsProps) {
  const [usernameDraft, setUsernameDraft] = useState(profile?.username ?? "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (!usernameDraft.trim()) {
      setFeedback("Username cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      await onUpdateUsername(usernameDraft);
      setFeedback("Username updated");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Update failed. Try again.";
      setFeedback(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="dashboard-section">
      <header className="dashboard-section__header">
        <div>
          <h3>Profile & search</h3>
          <p className="dashboard-section__hint">
            Your username is what friends search for. You can change it anytime.
          </p>
        </div>
      </header>
      <form className="profile-settings" onSubmit={handleSubmit}>
        <label htmlFor="username">Username</label>
        <div className="profile-settings__row">
          <input
            id="username"
            type="text"
            value={usernameDraft}
            onChange={(event) => setUsernameDraft(event.target.value)}
            placeholder="your-name"
          />
          <button type="submit" className="notes-button" disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
        {feedback ? <p className="profile-settings__feedback">{feedback}</p> : null}
      </form>
      <p className="dashboard-section__hint">
        To appear in the friends list, just be signed in—everyone is visible by default.
      </p>
    </section>
  );
}
