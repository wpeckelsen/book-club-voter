import { beforeEach, describe, expect, it } from "vitest";
import { makeProfile } from "../shared/book-rules";
import { encodeSession, makeSession, publicSession, readSession } from "../../netlify/functions/lib/session";
import { hashPassword, verifyPassword } from "../../netlify/functions/lib/password";

beforeEach(() => { process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough"; });

describe("signed sessions", () => {
  it("round-trips a session and rejects tampering", () => {
    const session = makeSession("user", makeProfile("Alex", "user-a"));
    const token = encodeSession(session);
    const request = new Request("https://club.example/api/books", { headers: { cookie: `book_club_session=${token}` } });
    expect(readSession(request)?.profile?.name).toBe("Alex");
    const tampered = `${token.slice(0, -1)}x`;
    expect(readSession(new Request("https://club.example", { headers: { cookie: `book_club_session=${tampered}` } }))).toBeNull();
  });

  it("expires sessions and reports when a profile is required", () => {
    const session = makeSession("user", null);
    expect(publicSession(session).needsProfile).toBe(true);
    session.expiresAt = Date.now() - 1;
    expect(readSession(new Request("https://club.example", { headers: { cookie: `book_club_session=${encodeSession(session)}` } }))).toBeNull();
  });
});

describe("password hashing", () => {
  it("verifies the correct password only", async () => {
    const encoded = await hashPassword("correct horse", "0123456789abcdef");
    expect(await verifyPassword("correct horse", encoded)).toBe(true);
    expect(await verifyPassword("wrong", encoded)).toBe(false);
  });
});
