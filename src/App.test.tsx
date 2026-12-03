import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { api } from "./lib/api";
import { makeProfile } from "./shared/book-rules";
import type { Book, SessionInfo } from "./shared/types";

vi.mock("./lib/api", () => ({ api: {
  session: vi.fn(), books: vi.fn(), downloadPdf: vi.fn(), restore: vi.fn(), logout: vi.fn(),
  profiles: vi.fn(), selectProfile: vi.fn(), createProfile: vi.fn(),
} }));

function book(index: number, overrides: Partial<Book> = {}): Book {
  return {
    id: String(index).padStart(32, "a"), title: `Book ${index}`, authors: ["Author"],
    addedByProfileId: "owner", addedByName: "Alex", createdAt: `2026-01-0${index + 1}T00:00:00Z`,
    status: "active", ...overrides,
  };
}
const adminSession: SessionInfo = { role: "admin", profile: makeProfile("Admin", "admin"), needsProfile: false };
const userSession: SessionInfo = { role: "user", profile: makeProfile("Alex", "owner"), needsProfile: false };
const mockedApi = vi.mocked(api);

beforeEach(() => {
  vi.clearAllMocks();
  mockedApi.downloadPdf.mockResolvedValue();
  mockedApi.books.mockResolvedValue([book(0)]);
});

describe("App", () => {
  it("shows Admin list views, restoration, and PDF export", async () => {
    mockedApi.session.mockResolvedValue(adminSession);
    mockedApi.books.mockResolvedValue([
      book(0, { title: "Active title" }),
      book(1, { title: "Set aside title", status: "blacklisted", blacklist: {
        reason: "already_read", blacklistedByProfileId: "owner", blacklistedByName: "Alex",
        blacklistedAt: "2026-02-01T00:00:00Z",
      } }),
    ]);
    render(<App />);
    expect(await screen.findByText("Active title")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Download as PDF" }));
    expect(mockedApi.downloadPdf).toHaveBeenCalledOnce();
    expect(screen.queryByText("Set aside title")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Blacklist 1/ }));
    expect(screen.getByText("Set aside title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });

  it("counts blacklisted titles toward the user limit and hides Admin controls", async () => {
    mockedApi.session.mockResolvedValue(userSession);
    mockedApi.books.mockResolvedValue(Array.from({ length: 5 }, (_, index) =>
      book(index, index === 4 ? { status: "blacklisted" } : {})));
    render(<App />);
    expect(await screen.findByText("5/5 nomination slots used")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add title" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Download as PDF" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch user" })).toBeInTheDocument();
  });
});
