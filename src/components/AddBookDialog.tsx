import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { cleanIsbn, MAX_USER_NOMINATIONS } from "../shared/book-rules";
import type { BookDraft, Role, SearchMode, SearchResult } from "../shared/types";
import { BookCover } from "./BookCover";
import { Modal } from "./Modal";

interface Props {
  role: Role;
  ownedCount: number;
  onClose: () => void;
  onDone: (title: string) => void;
}

export function AddBookDialog({ role, ownedCount, onClose, onDone }: Props) {
  const [tab, setTab] = useState<"search" | "manual">("search");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<SearchMode>("q");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [authors, setAuthors] = useState("");
  const [isbn, setIsbn] = useState("");
  const [year, setYear] = useState("");

  async function search(event: FormEvent) {
    event.preventDefault();
    setSearching(true); setError(""); setSearched(false);
    try {
      const response = await api.search(query, mode);
      setResults(response.results); setSearched(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Search failed."); setResults([]);
    } finally { setSearching(false); }
  }

  async function add(draft: BookDraft) {
    setAdding(true); setError("");
    try {
      await api.addBook(draft); onDone(draft.title);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add this title."); setAdding(false);
    }
  }

  function submitManual(event: FormEvent) {
    event.preventDefault();
    const compactIsbn = cleanIsbn(isbn);
    if (compactIsbn && compactIsbn.length !== 10 && compactIsbn.length !== 13) {
      setError("ISBN must contain 10 or 13 characters."); return;
    }
    void add({
      title,
      authors: authors.split(",").map((author) => author.trim()).filter(Boolean),
      isbn10: compactIsbn?.length === 10 ? compactIsbn : undefined,
      isbn13: compactIsbn?.length === 13 ? compactIsbn : undefined,
      publicationYear: year ? Number(year) : undefined,
    });
  }

  return (
    <Modal title="Add a title" onClose={onClose} busy={adding}>
      <p className="modal-intro">{role === "admin" ? "Admin can add unlimited titles." :
        `${ownedCount} of ${MAX_USER_NOMINATIONS} slots in use. Blacklisted titles still count.`}</p>
      <div className="tab-list" role="tablist" aria-label="Add title method">
        <button role="tab" aria-selected={tab === "search"} onClick={() => { setTab("search"); setError(""); }}>Search books</button>
        <button role="tab" aria-selected={tab === "manual"} onClick={() => { setTab("manual"); setError(""); }}>Enter manually</button>
      </div>
      {tab === "search" ? <>
        <form className="search-form" onSubmit={search}>
          <label className="sr-only" htmlFor="book-query">Search for a book</label>
          <input id="book-query" value={query} minLength={2} maxLength={120} required autoFocus
            placeholder="Title, author, or ISBN" onChange={(event) => setQuery(event.target.value)} />
          <label className="sr-only" htmlFor="search-mode">Search field</label>
          <select id="search-mode" value={mode} onChange={(event) => setMode(event.target.value as SearchMode)}>
            <option value="q">All fields</option><option value="title">Title</option><option value="author">Author</option>
          </select>
          <button className="button primary" disabled={searching || adding || query.trim().length < 2}>
            {searching ? "Searching…" : "Search"}</button>
        </form>
        <div className="search-results" aria-live="polite">
          {searched && !results.length && <div className="empty-search"><p>No matching books found.</p><p className="muted">Try fewer words or enter the title manually.</p></div>}
          {results.map((result) => <div className="search-result" key={result.resultId}>
            <BookCover title={result.title} url={result.coverUrl} small />
            <div><h3>{result.title}</h3><p>{result.authors.join(", ") || "Author unknown"}</p>
              {result.publicationYear && <span>{result.publicationYear}</span>}</div>
            <button className="button small secondary" disabled={adding || searching} onClick={() => void add(result)}>
              {adding ? "Adding…" : "Add"}</button>
          </div>)}
        </div>
      </> : <form onSubmit={submitManual} className="stacked-form manual-form">
        <label htmlFor="manual-title">Title</label>
        <input id="manual-title" value={title} required maxLength={300} autoFocus onChange={(e) => setTitle(e.target.value)} />
        <label htmlFor="manual-authors">Authors <span className="optional">Optional, comma separated</span></label>
        <input id="manual-authors" value={authors} onChange={(e) => setAuthors(e.target.value)} />
        <div className="form-grid">
          <div><label htmlFor="manual-isbn">ISBN <span className="optional">Optional</span></label>
            <input id="manual-isbn" value={isbn} placeholder="978…" onChange={(e) => setIsbn(e.target.value)} /></div>
          <div><label htmlFor="manual-year">Publication year</label>
            <input id="manual-year" type="number" min="1" max={new Date().getFullYear() + 1} value={year} onChange={(e) => setYear(e.target.value)} /></div>
        </div>
        <button className="button primary full-width" disabled={adding || !title.trim()}>{adding ? "Adding…" : "Add to reading list"}</button>
      </form>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
