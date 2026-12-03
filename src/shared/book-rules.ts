import type { Book, BookDraft, Profile, Role } from "./types";

export const MAX_USER_NOMINATIONS = 5;
export const MAX_PROFILE_NAME_LENGTH = 40;

export function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function cleanProfileName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function profileNameError(value: unknown): string | null {
  const name = cleanProfileName(value);
  if (!name) return "Enter your name.";
  if (name.length > MAX_PROFILE_NAME_LENGTH) {
    return `Names must be ${MAX_PROFILE_NAME_LENGTH} characters or fewer.`;
  }
  if (normalizeText(name) === "admin") return "The name Admin is reserved.";
  return null;
}

export function makeProfile(name: string, id: string, now = new Date()): Profile {
  return {
    id,
    name: cleanProfileName(name),
    normalizedName: normalizeText(name),
    createdAt: now.toISOString(),
  };
}

export function cleanIsbn(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return value.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn(value: string): boolean {
  if (/^\d{9}[\dX]$/.test(value)) {
    return [...value].reduce((sum, character, index) => {
      const digit = character === "X" ? 10 : Number(character);
      return sum + digit * (10 - index);
    }, 0) % 11 === 0;
  }
  if (/^\d{13}$/.test(value)) {
    return [...value].reduce((sum, character, index) => {
      return sum + Number(character) * (index % 2 === 0 ? 1 : 3);
    }, 0) % 10 === 0;
  }
  return false;
}

export function cleanDraft(input: Partial<BookDraft>): BookDraft {
  const isbn10 = cleanIsbn(input.isbn10);
  const isbn13 = cleanIsbn(input.isbn13);
  const year = Number(input.publicationYear);
  return {
    title: typeof input.title === "string" ? input.title.trim().replace(/\s+/g, " ") : "",
    authors: Array.isArray(input.authors)
      ? input.authors.filter((author): author is string => typeof author === "string")
          .map((author) => author.trim().replace(/\s+/g, " ")).filter(Boolean).slice(0, 8)
      : [],
    isbn10,
    isbn13,
    openLibraryWorkId: typeof input.openLibraryWorkId === "string"
      ? input.openLibraryWorkId.replace(/^\/works\//, "").trim() || undefined : undefined,
    coverUrl: typeof input.coverUrl === "string" ? input.coverUrl.trim() || undefined : undefined,
    publicationYear: Number.isInteger(year) && year > 0 && year <= new Date().getFullYear() + 1
      ? year : undefined,
  };
}

export function draftError(input: Partial<BookDraft>): string | null {
  const draft = cleanDraft(input);
  if (!draft.title) return "Enter a title.";
  if (draft.title.length > 300) return "Titles must be 300 characters or fewer.";
  if (draft.authors.some((author) => author.length > 200)) return "Author names are too long.";
  if (draft.isbn10 && (!/^\d{9}[\dX]$/.test(draft.isbn10) || !isValidIsbn(draft.isbn10))) {
    return "Enter a valid ISBN-10, including its check digit.";
  }
  if (draft.isbn13 && (!/^\d{13}$/.test(draft.isbn13) || !isValidIsbn(draft.isbn13))) {
    return "Enter a valid ISBN-13, including its check digit.";
  }
  if (draft.coverUrl) {
    try {
      const url = new URL(draft.coverUrl);
      if (url.protocol !== "https:") return "Cover URLs must use HTTPS.";
    } catch {
      return "Enter a valid cover URL.";
    }
  }
  return null;
}

export function titleAuthorKey(draft: BookDraft): string {
  return `${normalizeText(draft.title)}|${draft.authors.map(normalizeText).sort().join(",")}`;
}

export function findDuplicate(books: Book[], input: BookDraft): Book | undefined {
  const draft = cleanDraft(input);
  const key = titleAuthorKey(draft);
  const isbns = new Set([draft.isbn10, draft.isbn13].filter(Boolean));
  return books.find((book) => {
    if (draft.openLibraryWorkId && book.openLibraryWorkId === draft.openLibraryWorkId) return true;
    if (titleAuthorKey(book) === key) return true;
    return [book.isbn10, book.isbn13].some((isbn) => isbn && isbns.has(isbn));
  });
}

export function sortBooks(books: Book[]): Book[] {
  return [...books].sort((a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) ||
    a.createdAt.localeCompare(b.createdAt));
}

export function nominationCount(books: Book[], profileId: string): number {
  return books.filter((book) => book.addedByProfileId === profileId).length;
}

export function canWithdraw(book: Book, role: Role, profileId: string): boolean {
  return role === "admin" || book.addedByProfileId === profileId;
}

export function preferredIdentifier(book: BookDraft): string | null {
  if (book.isbn13) return `ISBN-13: ${book.isbn13}`;
  if (book.isbn10) return `ISBN-10: ${book.isbn10}`;
  if (book.openLibraryWorkId) return `Open Library: ${book.openLibraryWorkId}`;
  return null;
}
