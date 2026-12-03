import { canWithdraw } from "../shared/book-rules";
import { BLACKLIST_REASONS, type Book, type Role } from "../shared/types";
import { BookCover } from "./BookCover";

interface Props {
  book: Book;
  role: Role;
  profileId: string;
  onBlacklist: (book: Book) => void;
  onWithdraw: (book: Book) => void;
  onRestore: (book: Book) => void;
  busy: boolean;
}

function date(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

export function BookRow({ book, role, profileId, onBlacklist, onWithdraw, onRestore, busy }: Props) {
  const blacklisted = book.status === "blacklisted" && book.blacklist;
  return (
    <article className="book-row" aria-label={book.title}>
      <BookCover title={book.title} url={book.coverUrl} />
      <div className="book-content">
        <div className="book-title-line">
          <h3>{book.title}</h3>
          {book.publicationYear && <span className="year">{book.publicationYear}</span>}
        </div>
        <p className="book-author">{book.authors.length ? book.authors.join(", ") : "Author unknown"}</p>
        <p className="book-meta">Added by <strong>{book.addedByName}</strong> · {date(book.createdAt)}</p>
        {blacklisted && (
          <div className="blacklist-details">
            <span className="reason-badge">{BLACKLIST_REASONS[book.blacklist!.reason]}</span>
            {book.blacklist!.note && <p>{book.blacklist!.note}</p>}
            <p className="book-meta">By {book.blacklist!.blacklistedByName} · {date(book.blacklist!.blacklistedAt)}</p>
          </div>
        )}
      </div>
      <div className="book-actions">
        {book.status === "active" ? (
          <button className="button small secondary" onClick={() => onBlacklist(book)} disabled={busy}>Blacklist</button>
        ) : role === "admin" && (
          <button className="button small primary" onClick={() => onRestore(book)} disabled={busy}>Restore</button>
        )}
        {canWithdraw(book, role, profileId) && (
          <button className="button small ghost danger-text" onClick={() => onWithdraw(book)} disabled={busy}>Withdraw</button>
        )}
      </div>
    </article>
  );
}
