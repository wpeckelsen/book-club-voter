import { describe, expect, it } from "vitest";
import {
  canWithdraw,
  cleanDraft,
  findDuplicate,
  isValidIsbn,
  nominationCount,
  preferredIdentifier,
  profileNameError,
  sortBooks,
} from "../shared/book-rules";
import type { Book } from "../shared/types";

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: "a".repeat(32), title: "The Left Hand of Darkness", authors: ["Ursula K. Le Guin"],
    addedByProfileId: "user-a", addedByName: "Alex", createdAt: "2026-01-01T00:00:00Z",
    status: "active", ...overrides,
  };
}

describe("book rules", () => {
  it("deduplicates by work ID, normalized title and author, or ISBN", () => {
    const existing = book({ openLibraryWorkId: "OL123W", isbn13: "9780306406157" });
    expect(findDuplicate([existing], { title: "Other edition", authors: [], openLibraryWorkId: "/works/OL123W" })?.id).toBe(existing.id);
    expect(findDuplicate([existing], { title: "  the left-hand of darkness ", authors: ["ursula k. le guin"] })?.id).toBe(existing.id);
    expect(findDuplicate([existing], { title: "Other edition", authors: [], isbn13: "978-0-306-40615-7" })?.id).toBe(existing.id);
    expect(findDuplicate([existing], { title: "A different book", authors: [] })).toBeUndefined();
  });

  it("counts both active and blacklisted nominations", () => {
    const books = [book(), book({ id: "b".repeat(32), status: "blacklisted" }), book({ id: "c".repeat(32), addedByProfileId: "user-b" })];
    expect(nominationCount(books, "user-a")).toBe(2);
  });

  it("allows owners and Admin to withdraw, but not other users", () => {
    const existing = book();
    expect(canWithdraw(existing, "user", "user-a")).toBe(true);
    expect(canWithdraw(existing, "user", "user-b")).toBe(false);
    expect(canWithdraw(existing, "admin", "admin")).toBe(true);
  });

  it("validates ISBN check digits", () => {
    expect(isValidIsbn("9780306406157")).toBe(true);
    expect(isValidIsbn("0306406152")).toBe(true);
    expect(isValidIsbn("9780306406158")).toBe(false);
    expect(isValidIsbn("123")).toBe(false);
  });

  it("trims drafts and reserves the Admin profile name", () => {
    expect(cleanDraft({ title: "  A   Book ", authors: ["  Author  "] })).toMatchObject({ title: "A Book", authors: ["Author"] });
    expect(profileNameError(" admin ")).toMatch("reserved");
    expect(profileNameError("  ")).toBeTruthy();
    expect(profileNameError("Wessel")).toBeNull();
  });

  it("sorts alphabetically and selects external identifier fallbacks", () => {
    expect(sortBooks([book({ title: "Zebra" }), book({ title: "apple" })]).map((item) => item.title)).toEqual(["apple", "Zebra"]);
    expect(preferredIdentifier(book({ isbn13: "9780306406157", openLibraryWorkId: "OL1W" }))).toBe("ISBN-13: 9780306406157");
    expect(preferredIdentifier(book({ openLibraryWorkId: "OL1W" }))).toBe("Open Library: OL1W");
    expect(preferredIdentifier(book())).toBeNull();
  });
});
