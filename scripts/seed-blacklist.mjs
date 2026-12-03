import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { getStore } from "@netlify/blobs";

if (existsSync(".env")) process.loadEnvFile(".env");
const file = process.argv[2];
if (!file) throw new Error("Usage: npm run seed:blacklist -- /path/to/blacklist.json");
const { NETLIFY_SITE_ID: siteID, NETLIFY_AUTH_TOKEN: token } = process.env;
if (!siteID || !token) throw new Error("Set NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN.");
const storeName = process.env.BLOB_STORE_NAME ?? "book-club-v1";
const store = getStore({ name: storeName, siteID, token, consistency: "strong" });
const entries = JSON.parse(await readFile(file, "utf8"));
if (!Array.isArray(entries)) throw new Error("The seed file must contain a JSON array.");

const normalize = (value) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const identity = (book) => `${normalize(book.title)}|${book.authors.map(normalize).sort().join(",")}`;
const reasons = new Set(["already_read", "personal_veto", "unavailable_library"]);
const now = new Date().toISOString();
const admin = { id: "admin", name: "Admin", normalizedName: "admin", createdAt: now };
await store.setJSON("profiles/by-name/admin", admin, { onlyIfNew: true });

const existing = [];
for await (const page of store.list({ prefix: "books/", paginate: true })) {
  for (const { key } of page.blobs) {
    const book = await store.get(key, { type: "json", consistency: "strong" });
    if (book) existing.push(book);
  }
}
let added = 0;
let skipped = 0;
for (const [index, entry] of entries.entries()) {
  const title = typeof entry.title === "string" ? entry.title.trim().replace(/\s+/g, " ") : "";
  if (!title) throw new Error(`Entry ${index + 1} has no title.`);
  const authors = Array.isArray(entry.authors) ? entry.authors.filter((value) => typeof value === "string")
    : typeof entry.author === "string" ? [entry.author] : [];
  const cleanAuthors = authors.map((name) => name.trim()).filter(Boolean);
  const workId = typeof entry.openLibraryWorkId === "string"
    ? entry.openLibraryWorkId.replace(/^\/works\//, "") : undefined;
  const reason = entry.reason ?? "already_read";
  if (!reasons.has(reason)) throw new Error(`Entry ${index + 1} has an invalid reason: ${reason}`);
  const draft = { title, authors: cleanAuthors };
  if (existing.some((book) => (workId && book.openLibraryWorkId === workId) || identity(book) === identity(draft))) {
    console.log(`Skipping duplicate: ${title}`); skipped++; continue;
  }
  const hash = createHash("sha256").update(workId ? `work:${workId}` : `title-author:${identity(draft)}`)
    .digest("hex").slice(0, 32);
  const isbn10 = entry.isbn10?.replace(/[\s-]/g, "").toUpperCase();
  const isbn13 = entry.isbn13?.replace(/[\s-]/g, "").toUpperCase();
  const book = {
    id: hash, title, authors: cleanAuthors, isbn10, isbn13, openLibraryWorkId: workId,
    coverUrl: entry.coverUrl, publicationYear: entry.publicationYear,
    addedByProfileId: "admin", addedByName: "Admin", createdAt: now, status: "blacklisted",
    blacklist: {
      reason, note: typeof entry.note === "string" ? entry.note.trim() || undefined : undefined,
      blacklistedByProfileId: "admin", blacklistedByName: "Admin", blacklistedAt: now,
    },
  };
  const result = await store.setJSON(`books/${hash}`, book, { onlyIfNew: true });
  if (result.modified) { existing.push(book); added++; console.log(`Added: ${title}`); }
  else { skipped++; console.log(`Skipping existing record: ${title}`); }
}
console.log(`Done. ${added} added, ${skipped} skipped in ${storeName}.`);
