import type { Book, Profile } from "../../../src/shared/types";

export interface BookRecord {
  data: Book;
  etag?: string;
}

export interface Repository {
  listBooks(): Promise<Book[]>;
  getBook(id: string): Promise<BookRecord | null>;
  createBook(book: Book): Promise<boolean>;
  updateBook(book: Book, etag?: string): Promise<boolean>;
  deleteBook(id: string): Promise<void>;
  listProfiles(): Promise<Profile[]>;
  getProfileByName(normalizedName: string): Promise<Profile | null>;
  createProfile(profile: Profile): Promise<boolean>;
}
