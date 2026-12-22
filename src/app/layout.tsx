import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getBuildInfo } from "@/lib/build-info";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "dan-land",
  description: "Homelab hub",
};

export const viewport: Viewport = {
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { version, commit } = getBuildInfo();
  const buildLabel = commit ? `${version} (${commit})` : version;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-zinc-950 font-sans text-zinc-100">
        <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-baseline gap-3">
              <Link href="/" className="text-lg font-bold tracking-tight">
                dan<span className="text-amber-500">-</span>land
              </Link>
              <span className="text-xs text-zinc-500">homelab hub</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                online
              </span>
              <span
                className="hidden font-mono text-[11px] text-zinc-500 sm:inline"
                title="Running image build"
              >
                {buildLabel}
              </span>
              <Link
                href="/settings"
                className="rounded-md px-2 py-1 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
              >
                Settings
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
          {children}
        </main>
        <footer className="border-t border-zinc-900">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-xs text-zinc-600">
            <span>Read-only LAN / Tailscale hub</span>
            <span className="font-mono">{buildLabel}</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
