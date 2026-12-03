import type { Config } from "@netlify/functions";
import { makeProfile } from "../../src/shared/book-rules";
import type { Profile } from "../../src/shared/types";
import { repository } from "./lib/blob-repository";
import { HttpError } from "./lib/errors";
import { assertSameOrigin, bodyJson, handle, json } from "./lib/http";
import { configuredPasswordHashes, verifyPassword } from "./lib/password";
import {
  clearSessionCookie,
  makeSession,
  publicSession,
  readSession,
  sessionCookie,
} from "./lib/session";

async function adminProfile(): Promise<Profile> {
  const existing = await repository.getProfileByName("admin");
  if (existing) return existing;
  const profile = makeProfile("Admin", "admin");
  if (await repository.createProfile(profile)) return profile;
  const concurrent = await repository.getProfileByName("admin");
  if (!concurrent) throw new Error("Could not create the Admin profile.");
  return concurrent;
}

export default handle(async (request) => {
  if (request.method === "GET") {
    const session = readSession(request);
    return json({ session: session ? publicSession(session) : null });
  }
  if (request.method === "DELETE") {
    assertSameOrigin(request);
    return json({ session: null }, 200, { "Set-Cookie": clearSessionCookie(request) });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  assertSameOrigin(request);
  const body = await bodyJson(request);
  const password = typeof body.password === "string" ? body.password : "";
  if (!password || password.length > 256) throw new HttpError(401, "That password is not correct.");
  const hashes = configuredPasswordHashes();
  const [isAdmin, isUser] = await Promise.all([
    verifyPassword(password, hashes.admin),
    verifyPassword(password, hashes.user),
  ]);
  let session;
  if (isAdmin) {
    session = makeSession("admin", await adminProfile());
  } else if (isUser) {
    session = makeSession("user", null);
  } else {
    throw new HttpError(401, "That password is not correct.");
  }
  return json({ session: publicSession(session) }, 200, {
    "Set-Cookie": sessionCookie(request, session),
  });
});

export const config: Config = {
  path: "/api/session",
  method: ["GET", "POST", "DELETE"],
  rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ["ip", "domain"] },
};
