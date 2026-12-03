import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeProfile } from "../shared/book-rules";
import { addNomination, blacklistNomination, restoreNomination, withdrawNomination } from "../../netlify/functions/lib/book-service";
import type { Actor } from "../../netlify/functions/lib/session";
import { MemoryRepository } from "./memory-repository";

const user: Actor = { role: "user", profile: makeProfile("Alex", "user-a") };
const other: Actor = { role: "user", profile: makeProfile("Sam", "user-b") };
const admin: Actor = { role: "admin", profile: makeProfile("Admin", "admin") };
let repository: MemoryRepository;
beforeEach(() => { repository = new MemoryRepository(); });

async function addFive(actor = user) {
  for (let index = 0; index < 5; index++) {
    await addNomination(repository, actor, { title: `Book ${index}`, authors: ["Author"] });
  }
}

describe("nomination rules", () => {
  it("counts blacklisted books toward five and frees a slot on withdrawal", async () => {
    await addFive();
    const books = await repository.listBooks();
    const blacklisted = await blacklistNomination(repository, other, books[0].id, "personal_veto", "");
    expect(blacklisted.addedByProfileId).toBe(user.profile.id);
    await expect(addNomination(repository, user, { title: "Book 6", authors: [] })).rejects.toMatchObject({ status: 409 });
    await withdrawNomination(repository, user, blacklisted.id);
    expect((await repository.listBooks()).filter((book) => book.addedByProfileId === user.profile.id)).toHaveLength(4);
    await expect(addNomination(repository, user, { title: "Book 6", authors: [] })).resolves.toMatchObject({ status: "active" });
  });

  it("rejects active and blacklisted duplicates without consuming a slot", async () => {
    const original = await addNomination(repository, user, { title: "Dune", authors: ["Frank Herbert"] });
    await expect(addNomination(repository, other, { title: " dune ", authors: ["frank herbert"] })).rejects.toMatchObject({ status: 409 });
    await blacklistNomination(repository, other, original.id, "already_read", "Read in 2020");
    await expect(addNomination(repository, other, { title: "Dune", authors: ["Frank Herbert"] })).rejects.toThrow("blacklist");
    expect(await repository.listBooks()).toHaveLength(1);
  });

  it("gives Admin unlimited additions", async () => {
    await addFive(admin);
    await expect(addNomination(repository, admin, { title: "Admin's sixth", authors: [] })).resolves.toMatchObject({ title: "Admin's sixth" });
    expect(await repository.listBooks()).toHaveLength(6);
  });
});

describe("blacklist, restore, and withdrawal", () => {
  it("preserves ownership through cycles and restricts restoration to Admin", async () => {
    const book = await addNomination(repository, user, { title: "Piranesi", authors: ["Susanna Clarke"] });
    await blacklistNomination(repository, other, book.id, "personal_veto", "Not now");
    await expect(restoreNomination(repository, user, book.id)).rejects.toMatchObject({ status: 403 });
    const restored = await restoreNomination(repository, admin, book.id);
    expect(restored.status).toBe("active");
    expect(restored.blacklist).toBeUndefined();
    expect(restored.addedByProfileId).toBe(user.profile.id);
    const again = await blacklistNomination(repository, other, book.id, "unavailable_library", "No copies");
    expect(again.blacklist?.reason).toBe("unavailable_library");
  });

  it("lets an owner permanently withdraw a blacklisted book", async () => {
    const book = await addNomination(repository, user, { title: "A Book", authors: [] });
    await blacklistNomination(repository, other, book.id, "personal_veto", "");
    await expect(withdrawNomination(repository, other, book.id)).rejects.toMatchObject({ status: 403 });
    await withdrawNomination(repository, user, book.id);
    expect(await repository.getBook(book.id)).toBeNull();
  });

  it("validates reasons and notes and reports conflicting updates", async () => {
    const book = await addNomination(repository, user, { title: "A Book", authors: [] });
    await expect(blacklistNomination(repository, user, book.id, "bad_reason", "")).rejects.toMatchObject({ status: 400 });
    await expect(blacklistNomination(repository, user, book.id, "personal_veto", "x".repeat(501))).rejects.toMatchObject({ status: 400 });
    vi.spyOn(repository, "updateBook").mockResolvedValue(false);
    await expect(blacklistNomination(repository, user, book.id, "personal_veto", "")).rejects.toMatchObject({ status: 409 });
  });
});
