"use client";

import { HelpCircle } from "lucide-react";
import { useState } from "react";

export function Tooltip({ text, label }: { text: string; label?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        aria-label={label ?? text}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full text-[#547663] transition-colors hover:text-[#19251C]"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 rounded-md border border-[#19251C]/15 bg-[#19251C] px-3 py-2 text-left text-[11px] font-normal leading-relaxed text-[#F7F8F3] shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}
