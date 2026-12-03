import type { Config } from "@netlify/functions";
import { cleanDraft, cleanIsbn, isValidIsbn } from "../../src/shared/book-rules";
import type { SearchMode, SearchResult } from "../../src/shared/types";
import { HttpError } from "./lib/errors";
import { handle, json } from "./lib/http";
import { requireActor } from "./lib/session";

interface OpenLibraryDocument {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  isbn?: string[];
  first_publish_year?: number;
}

function identifiers(values: string[] | undefined): { isbn10?: string; isbn13?: string } {
  const valid = (values ?? []).map(cleanIsbn).filter((value): value is string =>
    Boolean(value && isValidIsbn(value)));
  return {
    isbn13: valid.find((value) => value.length === 13),
    isbn10: valid.find((value) => value.length === 10),
  };
}

export default handle(async (request) => {
  requireActor(request);
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ");
  const requestedMode = url.searchParams.get("mode") ?? "q";
  const mode: SearchMode = ["q", "title", "author"].includes(requestedMode)
    ? requestedMode as SearchMode : "q";
  if (query.length < 2 || query.length > 120) {
    throw new HttpError(400, "Enter between 2 and 120 search characters.");
  }
  const searchUrl = new URL("https://openlibrary.org/search.json");
  searchUrl.searchParams.set(mode, query);
  searchUrl.searchParams.set("fields", "key,title,author_name,cover_i,isbn,first_publish_year");
  searchUrl.searchParams.set("limit", "12");

  const contact = process.env.OPEN_LIBRARY_CONTACT?.trim().replace(/[\r\n]/g, "");
  const userAgent = contact
    ? `book-club-voter/1.0 (${contact})`
    : "book-club-voter/1.0";

  let response: globalThis.Response;
  try {
    response = await fetch(searchUrl, {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new HttpError(502, "Book search is unavailable. You can still add the title manually.");
  }
  if (!response.ok) {
    throw new HttpError(502, "Book search is unavailable. You can still add the title manually.");
  }
  const payload = await response.json() as { docs?: OpenLibraryDocument[] };
  const results: SearchResult[] = (payload.docs ?? []).filter((doc) => doc.title).map((doc, index) => {
    const workId = doc.key?.replace(/^\/works\//, "");
    return {
      resultId: workId ?? `${index}-${doc.title}`,
      ...cleanDraft({
        title: doc.title,
        authors: doc.author_name ?? [],
        openLibraryWorkId: workId,
        coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : undefined,
        publicationYear: doc.first_publish_year,
        ...identifiers(doc.isbn),
      }),
    };
  });
  return json({ results });
});

export const config: Config = {
  path: "/api/book-search",
  method: "GET",
  rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ["ip", "domain"] },
};
