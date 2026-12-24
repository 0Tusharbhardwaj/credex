import Link from "next/link";
import { PRICING_VERSION } from "@/lib/models/registry";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#DCE2D5] bg-[#FFFFFF]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
          <div className="max-w-md space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-[#19251C]">
                TokenTrim
              </span>
              <span className="rounded border border-[#DCE2D5] bg-[#F7F8F3] px-1.5 py-0.5 text-[11px] font-medium text-[#547663]">
                Pricing verified {PRICING_VERSION}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#4F6155]">
              Independent deterministic LLM cost auditing built for developers, founders, and engineering leads.
              Meterline is a fictional company created for the Web Development Intern Assignment; committed-capacity discounts are illustrative assumptions.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[#3D5245]">
            <Link href="/optimize" className="hover:text-[#19251C]">
              Workload Audit
            </Link>
            <Link href="/methodology" className="hover:text-[#19251C]">
              Methodology &amp; Pricing
            </Link>
            <Link href="/privacy" className="hover:text-[#19251C]">
              Privacy &amp; Public Links
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
