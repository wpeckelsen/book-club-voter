import type { Config } from "@netlify/functions";
import { repository } from "./lib/blob-repository";
import { restoreNomination } from "./lib/book-service";
import { assertSameOrigin, bookId, handle, json } from "./lib/http";
import { requireAdmin } from "./lib/session";

export default handle(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  assertSameOrigin(request);
  const actor = requireAdmin(request);
  const book = await restoreNomination(repository, actor, bookId(request));
  return json({ book });
});

export const config: Config = { path: "/api/books/:id/restore", method: "POST" };
