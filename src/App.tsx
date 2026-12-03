import { useCallback, useEffect, useState } from "react";
import { AddBookDialog } from "./components/AddBookDialog";
import { BlacklistDialog } from "./components/BlacklistDialog";
import { BookRow } from "./components/BookRow";
import { LoginCard } from "./components/LoginCard";
import { Modal } from "./components/Modal";
import { ProfileGate } from "./components/ProfileGate";
import { api } from "./lib/api";
import { MAX_USER_NOMINATIONS, nominationCount, sortBooks } from "./shared/book-rules";
import type { Book, SessionInfo } from "./shared/types";

export default function App() {
  const [session, setSession] = useState<SessionInfo | null | undefined>(undefined);
  const [books, setBooks] = useState<Book[]>([]);
  const [view, setView] = useState<"reading" | "blacklist">("reading");
  const [sort, setSort] = useState("alpha");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [adding, setAdding] = useState(false);
  const [blacklisting, setBlacklisting] = useState<Book | null>(null);
  const [withdrawing, setWithdrawing] = useState<Book | null>(null);
  const [busyId, setBusyId] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toast, setToast] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setLoadError("");
    try { setBooks(await api.books()); }
    catch (error) { setLoadError(error instanceof Error ? error.message : "Could not load books."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { api.session().then(setSession).catch(() => setSession(null)); }, []);
  useEffect(() => { if (session?.profile) void refresh(); }, [session?.profile?.id, refresh]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (session === undefined) return <main className="centered-page"><p className="muted">Opening our library…</p></main>;
  if (!session) return <LoginCard onLogin={setSession} />;
  if (session.needsProfile || !session.profile) return <ProfileGate onSelected={setSession} />;
  const profile = session.profile;
  const activeBooks = books.filter((book) => book.status === "active");
  const blacklistedBooks = books.filter((book) => book.status === "blacklisted");
  const ownedCount = nominationCount(books, profile.id);
  const atLimit = session.role === "user" && ownedCount >= MAX_USER_NOMINATIONS;
  const selectedBooks = view === "reading" ? activeBooks : blacklistedBooks;
  const visibleBooks = sort === "newest"
    ? [...selectedBooks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : sortBooks(selectedBooks);

  async function runAction(book: Book, action: () => Promise<unknown>, message: string) {
    setBusyId(book.id);
    try { await action(); await refresh(); setWithdrawing(null); setToast(message); }
    catch (error) { setToast(error instanceof Error ? error.message : "The action failed."); await refresh(); }
    finally { setBusyId(""); }
  }

  async function logout() { await api.logout(); setBooks([]); setSession(null); }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5v-16ZM20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5v-16Z" /></svg></span><div><strong>English Book Club</strong><span>Shared reading list</span></div></div>
        <div className="account-actions"><span className="profile-pill"><span className="avatar">{profile.name.slice(0, 1)}</span>{profile.name}{session.role === "admin" && <em>Admin</em>}</span>
          {session.role === "user" && <button className="button ghost small" onClick={() => setSession({ ...session, profile: null, needsProfile: true })}>Switch user</button>}
          <button className="button ghost small" onClick={() => void logout()}>Sign out</button></div>
      </header>
      <main className="app-main">
        <nav className="view-tabs" aria-label="Book lists">
          <button aria-current={view === "reading" ? "page" : undefined} onClick={() => setView("reading")}>Reading list <span>{activeBooks.length}</span></button>
          <button aria-current={view === "blacklist" ? "page" : undefined} onClick={() => setView("blacklist")}>Blacklist <span>{blacklistedBooks.length}</span></button>
        </nav>
        <section className="content-card">
          <div className="list-header"><div><p className="eyebrow">{view === "reading" ? "What we could read next" : "Titles set aside"}</p><h1>{view === "reading" ? "Reading list" : "Blacklist"}</h1><p>{view === "reading" ? "Add up to five titles. Anyone can move a title to the blacklist." : "Reasons are visible to everyone. Only Admin can restore a title."}</p></div>
            <div className="list-actions">
              {view === "reading" && session.role === "admin" && <button className="button secondary" disabled={pdfBusy} onClick={() => { setPdfBusy(true); api.downloadPdf().catch((e) => setToast(e.message)).finally(() => setPdfBusy(false)); }}>{pdfBusy ? "Creating PDF…" : "Download as PDF"}</button>}
              {view === "reading" && <button className="button primary" onClick={() => setAdding(true)} disabled={atLimit} title={atLimit ? "Withdraw a title to free a slot" : undefined}>+ Add title</button>}
            </div></div>
          <div className="list-toolbar"><p className="muted">{view === "reading" && session.role === "user" ? `${ownedCount}/${MAX_USER_NOMINATIONS} nomination slots used` : `${visibleBooks.length} ${visibleBooks.length === 1 ? "title" : "titles"}`}</p>
            <label>Sort <select value={sort} onChange={(e) => setSort(e.target.value)}><option value="alpha">Alphabetically</option><option value="newest">Date added</option></select></label></div>
          {loadError && <div className="error-state"><p>{loadError}</p><button className="button secondary" onClick={() => void refresh()}>Try again</button></div>}
          {loading && !books.length ? <p className="empty-list">Loading titles…</p> : !visibleBooks.length ? <div className="empty-list"><div className="success-mark" aria-hidden="true">📖</div><h2>{view === "reading" ? "A fresh page" : "Nothing set aside"}</h2><p>{view === "reading" ? "Add the first title for the group to consider." : "Books moved here will appear with their reasons."}</p></div> : <div className="book-list">{visibleBooks.map((book) => <BookRow key={book.id} book={book} role={session.role} profileId={profile.id} busy={busyId === book.id} onBlacklist={setBlacklisting} onWithdraw={setWithdrawing} onRestore={(book) => void runAction(book, () => api.restore(book.id), `“${book.title}” restored to the reading list.`)} />)}</div>}
        </section>
      </main>
      {adding && <AddBookDialog role={session.role} ownedCount={ownedCount} onClose={() => setAdding(false)} onDone={(title) => { setAdding(false); void refresh(); setToast(`“${title}” added to the reading list.`); }} />}
      {blacklisting && <BlacklistDialog book={blacklisting} onClose={() => setBlacklisting(null)} onDone={(message) => { setBlacklisting(null); void refresh(); setToast(message); }} />}
      {withdrawing && <Modal title="Withdraw this title?" onClose={() => setWithdrawing(null)} busy={busyId === withdrawing.id}><p className="modal-intro"><strong>{withdrawing.title}</strong> will be permanently removed{withdrawing.status === "blacklisted" ? " from the blacklist" : ""}. This frees a nomination slot for its owner.</p><div className="modal-actions"><button className="button ghost" onClick={() => setWithdrawing(null)}>Keep title</button><button className="button danger" disabled={busyId === withdrawing.id} onClick={() => void runAction(withdrawing, () => api.withdraw(withdrawing.id), `“${withdrawing.title}” withdrawn.`)}>Withdraw permanently</button></div></Modal>}
      {toast && <div className="toast" role="status">{toast}<button aria-label="Dismiss notification" onClick={() => setToast("")}>×</button></div>}
    </div>
  );
}
