"use client";

import { useState } from "react";

export default function CopyPrompt({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-muted">
      <pre className="whitespace-pre-wrap break-words px-4 py-4 sm:px-5 text-sm sm:text-base leading-relaxed text-text font-mono">
        {text}
      </pre>
      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
        <p className="text-xs sm:text-sm text-text-secondary" aria-live="polite">
          {copied ? "Copied. Paste it into Claude Code." : "Copy this exactly as it is."}
        </p>
        <button
          onClick={copy}
          className="shrink-0 bg-primary hover:bg-primary/80 border border-border rounded-xl px-5 py-2 font-bold text-text transition-all"
        >
          {copied ? "Copied" : "Copy the prompt"}
        </button>
      </div>
    </div>
  );
}
