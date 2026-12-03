// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import type { Book } from "../shared/types";
import { createReadingListPdf } from "../../netlify/functions/lib/pdf";

function pdfBook(index: number, overrides: Partial<Book> = {}): Book {
  return {
    id: String(index).padStart(32, "0"), title: `Book ${index}: An exceptionally long title with accented names — Zoë & Łukasz`,
    authors: ["René Goscinny", "Michał Żebrowski"], isbn13: "9780306406157",
    addedByProfileId: "admin", addedByName: "Admin", createdAt: "2026-01-01T00:00:00Z",
    status: "active", ...overrides,
  };
}

describe("reading list PDF", () => {
  it("creates a valid empty PDF", async () => {
    const bytes = await createReadingListPdf([], new Date("2026-12-03T12:00:00Z"));
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("Book Club Reading List");
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("%PDF");
  });

  it("embeds Unicode fonts and paginates long lists", async () => {
    const books = Array.from({ length: 60 }, (_, index) => pdfBook(index));
    books.push(pdfBook(99, { title: "Do not export", status: "blacklisted" }));
    const bytes = await createReadingListPdf(books);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(1);
    expect(pdf.getAuthor()).not.toBe("undefined");
    expect(bytes.byteLength).toBeGreaterThan(10_000);
  }, 20_000);
});
