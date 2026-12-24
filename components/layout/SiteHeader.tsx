import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#DCE2D5] bg-[#F7F8F3]/92 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#19251C] transition-opacity hover:opacity-80"
          aria-label="TokenTrim home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#19251C] text-[#C9F875]">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 7h16M7 12h10M10 17h4"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-tight">TokenTrim</span>
            <span className="hidden text-[11px] font-medium text-[#547663] sm:block">
              Less spend. Same ambition.
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-5" aria-label="Primary">
          <Link
            href="/methodology"
            className="hidden rounded-md px-2 py-1.5 text-sm font-medium text-[#3D5245] transition-colors hover:text-[#19251C] sm:inline-block"
          >
            Methodology
          </Link>
          <Link
            href="/privacy"
            className="hidden rounded-md px-2 py-1.5 text-sm font-medium text-[#3D5245] transition-colors hover:text-[#19251C] sm:inline-block"
          >
            Privacy
          </Link>
          <Link
            href="/optimize"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#19251C] px-3.5 py-2 text-sm font-semibold text-[#C9F875] transition-colors hover:bg-[#27382B]"
          >
            <span>Audit my AI spend</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
