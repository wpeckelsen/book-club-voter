import { useEffect, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import type { Profile, SessionInfo } from "../shared/types";

export function ProfileGate({ onSelected }: { onSelected: (session: SessionInfo) => void }) {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.profiles().then((response) => setProfiles(response.profiles))
      .catch((error) => setError(error instanceof Error ? error.message : "Could not load names."))
      .finally(() => setLoading(false));
  }, []);

  async function choose(action: () => Promise<SessionInfo>) {
    setBusy(true);
    setError("");
    try {
      onSelected(await action());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not select that name.");
      setBusy(false);
    }
  }

  function create(event: FormEvent) {
    event.preventDefault();
    void choose(() => api.createProfile(name));
  }

  return (
    <main className="centered-page">
      <section className="welcome-card profile-card">
        <p className="eyebrow">One more thing</p>
        <h1>Who are you?</h1>
        <p className="welcome-copy">Pick your name so friends can see who added each title. No personal password needed.</p>
        {loading ? <p className="muted">Loading names…</p> : profiles.length > 0 && (
          <div className="profile-list" aria-label="Existing profiles">
            {profiles.map((profile) => (
              <button key={profile.id} className="profile-choice" disabled={busy}
                onClick={() => void choose(() => api.selectProfile(profile.id))}>
                <span className="avatar" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase()}</span>
                <span>{profile.name}</span><span aria-hidden="true">→</span>
              </button>
            ))}
          </div>
        )}
        <div className="divider"><span>or add your name</span></div>
        <form onSubmit={create} className="inline-create">
          <label className="sr-only" htmlFor="profile-name">Your name</label>
          <input id="profile-name" value={name} maxLength={40} required placeholder="Your name"
            onChange={(event) => setName(event.target.value)} />
          <button className="button secondary" disabled={busy || !name.trim()}>Join list</button>
        </form>
        {error && <p className="form-error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
