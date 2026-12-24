import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { getAppBaseUrl } from "@/lib/utils";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const baseUrl = getAppBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "TokenTrim — Less spend. Same ambition.",
    template: "%s · TokenTrim",
  },
  description:
    "Free LLM cost auditing and optimization calculator across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq. No login required.",
  openGraph: {
    title: "TokenTrim — Your AI bill is probably too high.",
    description:
      "Discover cheaper models, uncover hidden caching and batch savings, and optimize LLM spend without blindly sacrificing quality.",
    type: "website",
    siteName: "TokenTrim",
  },
  twitter: {
    card: "summary_large_image",
    title: "TokenTrim — Less spend. Same ambition.",
    description:
      "Free deterministic LLM cost auditing across 6 providers and 21 verified models.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen flex flex-col bg-[#F7F8F3] text-[#19251C]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#19251C] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[#C9F875]"
        >
          Skip to main content
        </a>
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
