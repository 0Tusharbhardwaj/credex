import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
        404 · Not found
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#19251C]">
        We couldn&apos;t find that report
      </h1>
      <p className="mt-2 text-sm text-[#4F6155]">
        The shareable link may be mistyped or unavailable if the database is not yet connected.
      </p>
      <Link
        href="/optimize"
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#19251C] px-5 py-2.5 text-sm font-semibold text-[#C9F875] hover:bg-[#27382B]"
      >
        Start a new audit
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
