import { createHash, randomUUID } from "node:crypto";
import {
  BLACKLIST_REASONS,
  type BlacklistReason,
  type Book,
  type BookDraft,
} from "../../../src/shared/types";
import {
  canWithdraw,
  cleanDraft,
  draftError,
  findDuplicate,
  MAX_USER_NOMINATIONS,
  nominationCount,
  titleAuthorKey,
} from "../../../src/shared/book-rules";
import { HttpError } from "./errors";
import type { Repository } from "./repository";
import type { Actor } from "./session";

function bookId(draft: BookDraft): string {
  const identity = draft.openLibraryWorkId
    ? `work:${draft.openLibraryWorkId}`
    : `title-author:${titleAuthorKey(draft)}`;
  return createHash("sha256").update(identity).digest("hex").slice(0, 32);
}

export async function addNomination(
  repository: Repository,
  actor: Actor,
  input: Partial<BookDraft>,
): Promise<Book> {
  const validationError = draftError(input);
  if (validationError) throw new HttpError(400, validationError);
  const draft = cleanDraft(input);
  const books = await repository.listBooks();
  const duplicate = findDuplicate(books, draft);
  if (duplicate) {
    const location = duplicate.status === "blacklisted" ? "blacklist" : "reading list";
    throw new HttpError(409, `“${duplicate.title}” is already on the ${location}.`);
  }
  if (actor.role !== "admin" &&
      nominationCount(books, actor.profile.id) >= MAX_USER_NOMINATIONS) {
    throw new HttpError(409, `You already have ${MAX_USER_NOMINATIONS} nominations. Withdraw one to free a slot.`);
  }
  const book: Book = {
    ...draft,
    id: bookId(draft),
    addedByProfileId: actor.profile.id,
    addedByName: actor.profile.name,
    createdAt: new Date().toISOString(),
    status: "active",
  };
  if (!await repository.createBook(book)) {
    throw new HttpError(409, "This title was just added by someone else. Refresh the list and try again.");
  }
  return book;
}

export async function blacklistNomination(
  repository: Repository,
  actor: Actor,
  id: string,
  reasonInput: unknown,
  noteInput: unknown,
): Promise<Book> {
  if (typeof reasonInput !== "string" ||
      !Object.prototype.hasOwnProperty.call(BLACKLIST_REASONS, reasonInput)) {
    throw new HttpError(400, "Choose a blacklist reason.");
  }
  if (noteInput !== undefined && typeof noteInput !== "string") {
    throw new HttpError(400, "The explanation must be text.");
  }
  const note = typeof noteInput === "string" ? noteInput.trim() : "";
  if (note.length > 500) throw new HttpError(400, "Explanations must be 500 characters or fewer.");
  const record = await repository.getBook(id);
  if (!record) throw new HttpError(404, "This title no longer exists. Refresh the list.");
  if (record.data.status !== "active") {
    throw new HttpError(409, "This title is already on the blacklist. Refresh the list.");
  }
  const book: Book = {
    ...record.data,
    status: "blacklisted",
    blacklist: {
      reason: reasonInput as BlacklistReason,
      note: note || undefined,
      blacklistedByProfileId: actor.profile.id,
      blacklistedByName: actor.profile.name,
      blacklistedAt: new Date().toISOString(),
    },
  };
  if (!await repository.updateBook(book, record.etag)) {
    throw new HttpError(409, "This title just changed. Refresh the list and try again.");
  }
  return book;
}

export async function restoreNomination(repository: Repository, actor: Actor, id: string): Promise<Book> {
  if (actor.role !== "admin") throw new HttpError(403, "Only Admin can restore blacklisted titles.");
  const record = await repository.getBook(id);
  if (!record) throw new HttpError(404, "This title no longer exists. Refresh the list.");
  if (record.data.status !== "blacklisted") {
    throw new HttpError(409, "This title is no longer blacklisted. Refresh the list.");
  }
  const { blacklist: _blacklist, ...activeBook } = record.data;
  const book: Book = { ...activeBook, status: "active" };
  if (!await repository.updateBook(book, record.etag)) {
    throw new HttpError(409, "This title just changed. Refresh the list and try again.");
  }
  return book;
}

export async function withdrawNomination(repository: Repository, actor: Actor, id: string): Promise<void> {
  const record = await repository.getBook(id);
  if (!record) return;
  if (!canWithdraw(record.data, actor.role, actor.profile.id)) {
    throw new HttpError(403, "You can withdraw only your own nominations.");
  }
  await repository.deleteBook(id);
}

export function newProfileId(): string {
  return randomUUID();
}
