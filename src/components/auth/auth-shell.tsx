import type { ReactNode } from "react";
import Link from "next/link";
import { Bell, QrCode, ScanLine } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export function AuthShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" aria-label="QueueFlow home" className="w-fit">
          <Logo />
        </Link>
        <main id="main" className="flex flex-1 items-center justify-center py-10">
          <div className={wide ? "w-full max-w-2xl" : "w-full max-w-md"}>{children}</div>
        </main>
        <p className="text-xs text-muted">© 2026 QueueFlow · Works alongside your existing POS. No integration required.</p>
      </div>
      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-primary-soft lg:flex lg:items-center lg:justify-center">
        <div className="max-w-sm space-y-6 p-10">
          <div className="rounded-2xl border border-line bg-surface p-6 shadow-pop">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">The Daily Grind · Downtown</p>
            <p className="mt-1 text-4xl font-bold tracking-tight text-fg">A-1048</p>
            <div className="mt-4 flex items-center gap-4">
              <span className="inline-flex size-24 items-center justify-center rounded-xl bg-white text-[#0b1a17]">
                <QrCode className="size-20" strokeWidth={1.4} />
              </span>
              <p className="text-sm text-muted">Scan to follow your order.</p>
            </div>
          </div>
          <ul className="space-y-4 text-sm text-fg">
            {[
              [ScanLine, "One QR per order", "No app, no account. Customers scan and follow along."],
              [Bell, "Ready alerts", "Browser push where the device allows it."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Bell;
              return (
                <li key={t as string} className="flex gap-3">
                  <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-primary-text shadow-card">
                    <I className="size-4" />
                  </span>
                  <span>
                    <span className="block font-semibold">{t as string}</span>
                    <span className="text-muted">{d as string}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </div>
  );
}

export function AuthHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
      {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
    </div>
  );
}
