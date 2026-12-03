import type { Config } from "@netlify/functions";
import {
  cleanProfileName,
  makeProfile,
  normalizeText,
  profileNameError,
} from "../../src/shared/book-rules";
import type { Profile } from "../../src/shared/types";
import { repository } from "./lib/blob-repository";
import { HttpError } from "./lib/errors";
import { assertSameOrigin, bodyJson, handle, json } from "./lib/http";
import {
  makeSession,
  publicSession,
  requireSession,
  sessionCookie,
} from "./lib/session";
import { randomUUID } from "node:crypto";

async function visibleProfiles(): Promise<Profile[]> {
  const profiles = await repository.listProfiles();
  return profiles.filter((profile) => profile.id !== "admin")
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

export default handle(async (request) => {
  const login = requireSession(request, false);
  if (request.method === "GET") return json({ profiles: await visibleProfiles() });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  assertSameOrigin(request);
  if (login.role !== "user") throw new HttpError(403, "Admin cannot switch to a regular profile.");
  const body = await bodyJson(request);
  let profile: Profile | undefined;

  if (body.action === "create") {
    const validationError = profileNameError(body.name);
    if (validationError) throw new HttpError(400, validationError);
    const name = cleanProfileName(body.name);
    profile = makeProfile(name, randomUUID());
    if (!await repository.createProfile(profile)) {
      throw new HttpError(409, "That name is already in the list. Select it instead.");
    }
  } else if (body.action === "select") {
    const profiles = await visibleProfiles();
    profile = profiles.find((candidate) => candidate.id === body.profileId);
    if (!profile) throw new HttpError(404, "Choose a name from the list.");
  } else {
    throw new HttpError(400, "Choose or create a profile.");
  }

  if (normalizeText(profile.name) === "admin") throw new HttpError(403, "The name Admin is reserved.");
  const session = makeSession("user", profile);
  return json({ session: publicSession(session) }, 200, {
    "Set-Cookie": sessionCookie(request, session),
  });
});

export const config: Config = { path: "/api/profiles", method: ["GET", "POST"] };
