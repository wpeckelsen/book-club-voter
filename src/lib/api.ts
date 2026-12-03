import type {
  BlacklistReason,
  Book,
  BookDraft,
  BookListResponse,
  ProfilesResponse,
  SearchMode,
  SearchResponse,
  SessionInfo,
} from "../shared/types";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new ApiError(payload.error ?? "Something went wrong. Please try again.", response.status);
  return payload as T;
}

export const api = {
  async session(): Promise<SessionInfo | null> {
    return (await request<{ session: SessionInfo | null }>("/api/session")).session;
  },
  async login(password: string): Promise<SessionInfo> {
    return (await request<{ session: SessionInfo }>("/api/session", {
      method: "POST", body: JSON.stringify({ password }),
    })).session;
  },
  async logout(): Promise<void> {
    await request("/api/session", { method: "DELETE" });
  },
  async profiles(): Promise<ProfilesResponse> {
    return request("/api/profiles");
  },
  async selectProfile(profileId: string): Promise<SessionInfo> {
    return (await request<{ session: SessionInfo }>("/api/profiles", {
      method: "POST", body: JSON.stringify({ action: "select", profileId }),
    })).session;
  },
  async createProfile(name: string): Promise<SessionInfo> {
    return (await request<{ session: SessionInfo }>("/api/profiles", {
      method: "POST", body: JSON.stringify({ action: "create", name }),
    })).session;
  },
  async books(): Promise<Book[]> {
    return (await request<BookListResponse>("/api/books")).books;
  },
  async addBook(draft: BookDraft): Promise<Book> {
    return (await request<{ book: Book }>("/api/books", {
      method: "POST", body: JSON.stringify(draft),
    })).book;
  },
  async search(query: string, mode: SearchMode): Promise<SearchResponse> {
    return request(`/api/book-search?q=${encodeURIComponent(query)}&mode=${mode}`);
  },
  async withdraw(bookId: string): Promise<void> {
    await request(`/api/books/${bookId}/withdraw`, { method: "POST", body: "{}" });
  },
  async blacklist(bookId: string, reason: BlacklistReason, note: string): Promise<Book> {
    return (await request<{ book: Book }>(`/api/books/${bookId}/blacklist`, {
      method: "POST", body: JSON.stringify({ reason, note }),
    })).book;
  },
  async restore(bookId: string): Promise<Book> {
    return (await request<{ book: Book }>(`/api/books/${bookId}/restore`, {
      method: "POST", body: "{}",
    })).book;
  },
  async downloadPdf(): Promise<void> {
    const response = await fetch("/api/reading-list.pdf");
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      throw new ApiError(payload.error ?? "Could not create the PDF.", response.status);
    }
    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") ?? "";
    const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? "book-club-reading-list.pdf";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
