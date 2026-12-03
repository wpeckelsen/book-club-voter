import { useState } from "react";

export function BookCover({ title, url, small = false }: { title: string; url?: string; small?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`book-cover${small ? " small" : ""}`} aria-hidden="true">
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <svg viewBox="0 0 24 24"><path d="M5 3.5h11.5A2.5 2.5 0 0 1 19 6v14.5H7a2 2 0 0 1-2-2v-15Z" /><path d="M5 17.5h14M8 7h7M8 10h6" /></svg>
      )}
      <span className="sr-only">Cover of {title}</span>
    </div>
  );
}
