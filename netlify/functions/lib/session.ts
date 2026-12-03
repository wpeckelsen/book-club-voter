import { createHmac, timingSafeEqual } from "node:crypto";
import type { Profile, Role, SessionInfo } from "../../../src/shared/types";
import { HttpError } from "./errors";

const COOKIE_NAME = "book_club_session";
const THIRTY_DAYS = 30 * 24 * 60 * 60;

export interface SessionPayload {
  role: Role;
  profile: Profile | null;
  expiresAt: number;
}

export interface Actor {
  role: Role;
  profile: Profile;
}

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("SESSION_SECRET must be configured with at least 32 characters.");
  }
  return value;
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function makeSession(role: Role, profile: Profile | null): SessionPayload {
  return { role, profile, expiresAt: Date.now() + THIRTY_DAYS * 1000 };
}

export function encodeSession(session: SessionPayload): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readSession(request: Request): SessionPayload | null {
  const cookies = request.headers.get("cookie") ?? "";
  const token = cookies.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!token) return null;
  const [payload, suppliedSignature, ...rest] = token.split(".");
  if (!payload || !suppliedSignature || rest.length > 0) return null;
  const expected = Buffer.from(signature(payload));
  const supplied = Buffer.from(suppliedSignature);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionPayload;
    if (session.expiresAt <= Date.now() || !["user", "admin"].includes(session.role)) return null;
    return session;
  } catch {
    return null;
  }
}

export function requireSession(request: Request, complete = true): SessionPayload {
  const session = readSession(request);
  if (!session) throw new HttpError(401, "Please sign in again.");
  if (complete && !session.profile) throw new HttpError(403, "Choose your name first.");
  return session;
}

export function requireActor(request: Request): Actor {
  const session = requireSession(request);
  if (!session.profile) throw new HttpError(403, "Choose your name first.");
  return { role: session.role, profile: session.profile };
}

export function requireAdmin(request: Request): Actor {
  const actor = requireActor(request);
  if (actor.role !== "admin") throw new HttpError(403, "Only Admin can do that.");
  return actor;
}

export function sessionCookie(request: Request, session: SessionPayload): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE_NAME}=${encodeSession(session)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${THIRTY_DAYS}${secure}`;
}

export function clearSessionCookie(request: Request): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function publicSession(session: SessionPayload): SessionInfo {
  return {
    role: session.role,
    profile: session.profile,
    needsProfile: session.role === "user" && !session.profile,
  };
}
