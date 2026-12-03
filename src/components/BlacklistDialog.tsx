import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { BLACKLIST_REASONS, type BlacklistReason, type Book } from "../shared/types";
import { Modal } from "./Modal";

interface Props {
  book: Book;
  onClose: () => void;
  onDone: (message: string) => void;
}

export function BlacklistDialog({ book, onClose, onDone }: Props) {
  const [reason, setReason] = useState<BlacklistReason | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!reason) return;
    setBusy(true);
    setError("");
    try {
      await api.blacklist(book.id, reason, note);
      onDone(`“${book.title}” moved to the blacklist.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not blacklist this title.");
      setBusy(false);
    }
  }

  return (
    <Modal title="Move to blacklist" onClose={onClose} busy={busy}>
      <p className="modal-intro">Move <strong>{book.title}</strong> off the reading list for everyone.</p>
      <form onSubmit={submit} className="stacked-form">
        <label htmlFor="blacklist-reason">Reason</label>
        <select id="blacklist-reason" value={reason} required autoFocus
          onChange={(event) => setReason(event.target.value as BlacklistReason)}>
          <option value="" disabled>Choose a reason</option>
          {Object.entries(BLACKLIST_REASONS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <label htmlFor="blacklist-note">Explanation <span className="optional">Optional</span></label>
        <textarea id="blacklist-note" rows={4} maxLength={500} value={note}
          placeholder="Add a little context for the group…"
          onChange={(event) => setNote(event.target.value)} />
        <div className="field-help">{note.length}/500 characters</div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="button primary" disabled={busy || !reason}>
            {busy ? "Moving…" : "Move to blacklist"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
