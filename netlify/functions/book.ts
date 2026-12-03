import type { Config } from "@netlify/functions";
import { repository } from "./lib/blob-repository";
import { withdrawNomination } from "./lib/book-service";
import { assertSameOrigin, bookId, handle, json } from "./lib/http";
import { requireActor } from "./lib/session";

export default handle(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  assertSameOrigin(request);
  const actor = requireActor(request);
  await withdrawNomination(repository, actor, bookId(request));
  return new Response(null, { status: 204 });
});

export const config: Config = { path: "/api/books/:id/withdraw", method: "POST" };
