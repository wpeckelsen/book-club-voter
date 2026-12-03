import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { preferredIdentifier, sortBooks } from "../../../src/shared/book-rules";
import type { Book } from "../../../src/shared/types";
import { dejaVuSansBase64 } from "./dejavu-sans";

function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(candidate, size) > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function entryText(book: Book): string {
  const authors = book.authors.length ? book.authors.join(", ") : "Author unknown";
  return [book.title, authors, preferredIdentifier(book)].filter(Boolean).join(" — ");
}

export async function createReadingListPdf(books: Book[], now = new Date()): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(Buffer.from(dejaVuSansBase64, "base64"), { subset: true });
  const bold = regular;
  pdf.setTitle("Book Club Reading List");
  pdf.setCreator("English Book Club");
  pdf.setCreationDate(now);

  const pageSize: [number, number] = [595.28, 841.89];
  const margin = 52;
  const textSize = 11;
  const lineHeight = 17;
  let page!: PDFPage;
  let y = 0;
  const activeBooks = sortBooks(books).filter((book) => book.status === "active");

  const addPage = (continued: boolean) => {
    page = pdf.addPage(pageSize);
    y = page.getHeight() - margin;
    page.drawText(`Book Club Reading List${continued ? " (continued)" : ""}`, {
      x: margin, y, size: continued ? 15 : 22, font: bold, color: rgb(0.12, 0.14, 0.13),
    });
    y -= continued ? 30 : 34;
    if (!continued) {
      page.drawText(`${activeBooks.length} ${activeBooks.length === 1 ? "title" : "titles"} · Exported ${now.toISOString().slice(0, 10)}`, {
        x: margin, y, size: 10, font: regular, color: rgb(0.38, 0.41, 0.39),
      });
      y -= 32;
    }
  };

  addPage(false);
  if (!activeBooks.length) {
    page.drawText("The reading list is currently empty.", { x: margin, y, size: textSize, font: regular });
  }

  for (const book of activeBooks) {
    const lines = wrapText(entryText(book), regular, textSize, page.getWidth() - margin * 2 - 18);
    const requiredHeight = lines.length * lineHeight + 9;
    if (y - requiredHeight < margin) addPage(true);
    page.drawText("•", { x: margin, y, size: textSize, font: regular });
    for (const line of lines) {
      page.drawText(line, { x: margin + 18, y, size: textSize, font: regular, color: rgb(0.15, 0.16, 0.15) });
      y -= lineHeight;
    }
    y -= 9;
  }
  return pdf.save();
}
