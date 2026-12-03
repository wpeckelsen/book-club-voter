export const BLACKLIST_REASONS = {
  already_read: "We already read this title",
  personal_veto: "Personal Veto",
  unavailable_library: "Unavailable at Library",
} as const;

export type BlacklistReason = keyof typeof BLACKLIST_REASONS;
export type Role = "user" | "admin";
export type BookStatus = "active" | "blacklisted";
export type SearchMode = "q" | "title" | "author";

export interface Profile {
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
}

export interface SessionInfo {
  role: Role;
  profile: Profile | null;
  needsProfile: boolean;
}

export interface BookDraft {
  title: string;
  authors: string[];
  isbn10?: string;
  isbn13?: string;
  openLibraryWorkId?: string;
  coverUrl?: string;
  publicationYear?: number;
}

export interface BlacklistDetails {
  reason: BlacklistReason;
  note?: string;
  blacklistedByProfileId: string;
  blacklistedByName: string;
  blacklistedAt: string;
}

export interface Book extends BookDraft {
  id: string;
  addedByProfileId: string;
  addedByName: string;
  createdAt: string;
  status: BookStatus;
  blacklist?: BlacklistDetails;
}

export interface SearchResult extends BookDraft {
  resultId: string;
}

export interface BookListResponse {
  books: Book[];
}

export interface ProfilesResponse {
  profiles: Profile[];
}

export interface SearchResponse {
  results: SearchResult[];
}
