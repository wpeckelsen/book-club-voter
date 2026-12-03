import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);

export async function hashPassword(password: string, salt = randomBytes(16).toString("hex")): Promise<string> {
  const derived = await scrypt(password, salt, 64) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, salt, expectedHex, ...rest] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHex || rest.length > 0) {
    throw new Error("Password hashes must use the scrypt$salt$hash format.");
  }
  const expected = Buffer.from(expectedHex, "hex");
  const actual = await scrypt(password, salt, expected.length) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function configuredPasswordHashes(): { user: string; admin: string } {
  const user = process.env.USER_PASSWORD_HASH;
  const admin = process.env.ADMIN_PASSWORD_HASH;
  if (!user || !admin) {
    throw new Error("USER_PASSWORD_HASH and ADMIN_PASSWORD_HASH must be configured.");
  }
  return { user, admin };
}
