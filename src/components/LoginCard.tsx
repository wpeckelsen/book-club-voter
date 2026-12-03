import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import type { SessionInfo } from "../shared/types";

export function LoginCard({ onLogin }: { onLogin: (session: SessionInfo) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onLogin(await api.login(password));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="centered-page">
      <section className="welcome-card">
        <div className="success-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M8 12.5 10.5 15 16 9.5" /></svg>
        </div>
        <p className="eyebrow">English Book Club</p>
        <h1>Welcome, readers</h1>
        <p className="welcome-copy">Enter the password shared in our group to add titles and shape our reading list.</p>
        <form onSubmit={submit} className="stacked-form">
          <label htmlFor="password">Club password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button primary full-width" disabled={busy || !password}>
            {busy ? "Opening the library…" : "Continue"}
          </button>
        </form>
        <p className="fine-print">Admin uses the separate admin password.</p>
      </section>
    </main>
  );
}
