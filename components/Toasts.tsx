"use client";

import { EXPLORER } from "@/lib/config";

export interface Toast {
  id: number;
  kind: "ok" | "err";
  text: string;
  hash?: string;
}

export default function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span>{t.text}</span>
          {t.hash && (
            <a href={`${EXPLORER}/tx/${t.hash}`} target="_blank" rel="noreferrer">
              View tx ↗
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
