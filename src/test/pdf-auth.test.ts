// @vitest-environment node
import type { Context } from "@netlify/functions";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../netlify/functions/lib/blob-repository", () => ({
  repository: { listBooks: vi.fn() },
}));
import pdfHandler from "../../netlify/functions/reading-list-pdf";
import { makeProfile } from "../shared/book-rules";
import { encodeSession, makeSession } from "../../netlify/functions/lib/session";

describe("PDF authorization", () => {
  it("rejects anonymous and regular-user requests", async () => {
    process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough";
    const context = { params: {} } as Context;
    expect((await pdfHandler(new Request("https://club.example/api/reading-list.pdf"), context)).status).toBe(401);
    const token = encodeSession(makeSession("user", makeProfile("Alex", "user-a")));
    const request = new Request("https://club.example/api/reading-list.pdf", { headers: { cookie: `book_club_session=${token}` } });
    expect((await pdfHandler(request, context)).status).toBe(403);
  });
});
