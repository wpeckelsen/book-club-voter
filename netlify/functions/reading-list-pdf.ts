import type { Config } from "@netlify/functions";
import { repository } from "./lib/blob-repository";
import { handle, json } from "./lib/http";
import { createReadingListPdf } from "./lib/pdf";
import { requireAdmin } from "./lib/session";

export default handle(async (request) => {
  requireAdmin(request);
  if (request.method !== "GET") return json({ error: "Method not allowed." }, 405);
  const bytes = await createReadingListPdf(await repository.listBooks());
  const date = new Date().toISOString().slice(0, 10);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="book-club-reading-list-${date}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});

export const config: Config = { path: "/api/reading-list.pdf", method: "GET" };
