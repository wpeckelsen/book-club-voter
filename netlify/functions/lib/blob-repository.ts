import { getStore, type Store } from "@netlify/blobs";
import type { Book, Profile } from "../../../src/shared/types";
import type { BookRecord, Repository } from "./repository";

const BOOK_PREFIX = "books/";
const PROFILE_PREFIX = "profiles/by-name/";
const context = (process.env.CONTEXT ?? "dev").replace(/[^a-z0-9-]/gi, "-");
const storeName = process.env.BLOB_STORE_NAME ??
  (context === "production" ? "book-club-v1" : `book-club-v1-${context}`);

export class BlobRepository implements Repository {
  private readonly store: Store;

  constructor(store?: Store) {
    this.store = store ?? getStore({ name: storeName, consistency: "strong" });
  }

  async listBooks(): Promise<Book[]> {
    const keys: string[] = [];
    for await (const page of this.store.list({ prefix: BOOK_PREFIX, paginate: true })) {
      keys.push(...page.blobs.map((blob) => blob.key));
    }
    const books = await Promise.all(keys.map(async (key) => {
      return await this.store.get(key, { type: "json", consistency: "strong" }) as Book | null;
    }));
    return books.filter((book): book is Book => Boolean(book));
  }

  async getBook(id: string): Promise<BookRecord | null> {
    const result = await this.store.getWithMetadata(`${BOOK_PREFIX}${id}`, {
      type: "json",
      consistency: "strong",
    });
    return result ? { data: result.data as Book, etag: result.etag } : null;
  }

  async createBook(book: Book): Promise<boolean> {
    const result = await this.store.setJSON(`${BOOK_PREFIX}${book.id}`, book, { onlyIfNew: true });
    return result.modified;
  }

  async updateBook(book: Book, etag?: string): Promise<boolean> {
    if (!etag) return false;
    const result = await this.store.setJSON(`${BOOK_PREFIX}${book.id}`, book, {
      onlyIfMatch: etag,
    });
    return result.modified;
  }

  async deleteBook(id: string): Promise<void> {
    await this.store.delete(`${BOOK_PREFIX}${id}`);
  }

  async listProfiles(): Promise<Profile[]> {
    const keys: string[] = [];
    for await (const page of this.store.list({ prefix: PROFILE_PREFIX, paginate: true })) {
      keys.push(...page.blobs.map((blob) => blob.key));
    }
    const profiles = await Promise.all(keys.map(async (key) => {
      return await this.store.get(key, { type: "json", consistency: "strong" }) as Profile | null;
    }));
    return profiles.filter((profile): profile is Profile => Boolean(profile));
  }

  async getProfileByName(normalizedName: string): Promise<Profile | null> {
    const key = `${PROFILE_PREFIX}${encodeURIComponent(normalizedName)}`;
    return await this.store.get(key, { type: "json", consistency: "strong" }) as Profile | null;
  }

  async createProfile(profile: Profile): Promise<boolean> {
    const key = `${PROFILE_PREFIX}${encodeURIComponent(profile.normalizedName)}`;
    const result = await this.store.setJSON(key, profile, { onlyIfNew: true });
    return result.modified;
  }
}

export const repository = new BlobRepository();
