import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Book } from "../shared/types";
import { BookRow } from "./BookRow";

const activeBook: Book = {
  id: "a".repeat(32), title: "Piranesi", authors: ["Susanna Clarke"], addedByProfileId: "owner",
  addedByName: "Alex", createdAt: "2026-01-01T00:00:00Z", status: "active",
};
const callbacks = () => ({ onBlacklist: vi.fn(), onWithdraw: vi.fn(), onRestore: vi.fn() });

describe("BookRow", () => {
  it("lets anyone blacklist but only the owner withdraw", async () => {
    const props = callbacks();
    render(<BookRow book={activeBook} role="user" profileId="other" busy={false} {...props} />);
    expect(screen.queryByRole("button", { name: "Withdraw" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Blacklist" }));
    expect(props.onBlacklist).toHaveBeenCalledWith(activeBook);
  });

  it("shows current blacklist attribution and Admin-only restoration", () => {
    const book: Book = { ...activeBook, status: "blacklisted", blacklist: {
      reason: "personal_veto", note: "Not this year", blacklistedByProfileId: "other",
      blacklistedByName: "Sam", blacklistedAt: "2026-02-01T00:00:00Z",
    } };
    const { rerender } = render(<BookRow book={book} role="user" profileId="owner" busy={false} {...callbacks()} />);
    expect(screen.getByText("Personal Veto")).toBeInTheDocument();
    expect(screen.getByText("Not this year")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Withdraw" })).toBeInTheDocument();
    rerender(<BookRow book={book} role="admin" profileId="admin" busy={false} {...callbacks()} />);
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });
});
