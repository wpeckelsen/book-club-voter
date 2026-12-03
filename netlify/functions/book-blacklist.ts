import type { Config } from "@netlify/functions";
import { repository } from "./lib/blob-repository";
import { blacklistNomination } from "./lib/book-service";
import { assertSameOrigin, bodyJson, bookId, handle, json } from "./lib/http";
import { requireActor } from "./lib/session";

export default handle(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  assertSameOrigin(request);
  const actor = requireActor(request);
  const body = await bodyJson(request);
  const book = await blacklistNomination(
    repository,
    actor,
    bookId(request),
    body.reason,
    body.note,
  );
  return json({ book });
});

export const config: Config = { path: "/api/books/:id/blacklist", method: "POST" };
