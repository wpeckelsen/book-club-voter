import type { Book, Profile } from "../shared/types";
import type { BookRecord, Repository } from "../../netlify/functions/lib/repository";

export class MemoryRepository implements Repository {
  books = new Map<string, Book>();
  profiles = new Map<string, Profile>();
  versions = new Map<string, number>();

  async listBooks(): Promise<Book[]> { return [...this.books.values()].map((book) => structuredClone(book)); }
  async getBook(id: string): Promise<BookRecord | null> {
    const book = this.books.get(id);
    return book ? { data: structuredClone(book), etag: String(this.versions.get(id) ?? 1) } : null;
  }
  async createBook(book: Book): Promise<boolean> {
    if (this.books.has(book.id)) return false;
    this.books.set(book.id, structuredClone(book)); this.versions.set(book.id, 1); return true;
  }
  async updateBook(book: Book, etag?: string): Promise<boolean> {
    if (!this.books.has(book.id) || etag !== String(this.versions.get(book.id) ?? 1)) return false;
    this.versions.set(book.id, (this.versions.get(book.id) ?? 1) + 1);
    this.books.set(book.id, structuredClone(book)); return true;
  }
  async deleteBook(id: string): Promise<void> { this.books.delete(id); this.versions.delete(id); }
  async listProfiles(): Promise<Profile[]> { return [...this.profiles.values()]; }
  async getProfileByName(normalizedName: string): Promise<Profile | null> { return this.profiles.get(normalizedName) ?? null; }
  async createProfile(profile: Profile): Promise<boolean> {
    if (this.profiles.has(profile.normalizedName)) return false;
    this.profiles.set(profile.normalizedName, profile); return true;
  }
}
