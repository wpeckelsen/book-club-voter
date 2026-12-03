import type { Config } from "@netlify/functions";
import { sortBooks } from "../../src/shared/book-rules";
import type { BookDraft } from "../../src/shared/types";
import { repository } from "./lib/blob-repository";
import { addNomination } from "./lib/book-service";
import { assertSameOrigin, bodyJson, handle, json } from "./lib/http";
import { requireActor } from "./lib/session";

export default handle(async (request) => {
  const actor = requireActor(request);
  if (request.method === "GET") {
    return json({ books: sortBooks(await repository.listBooks()) });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  assertSameOrigin(request);
  const body = await bodyJson(request);
  const book = await addNomination(repository, actor, body as Partial<BookDraft>);
  return json({ book }, 201);
});

export const config: Config = { path: "/api/books", method: ["GET", "POST"] };
