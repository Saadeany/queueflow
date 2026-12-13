import Link from "next/link";
import { Bell, ClipboardList, MonitorSmartphone, QrCode, ShieldCheck, Smartphone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { getEnv } from "@/lib/server/env";

export const dynamic = "force-dynamic";

const STEPS = [
  { icon: ClipboardList, title: "Enter the POS number", body: "Your cashier types the order number from the POS they already use. No integration." },
  { icon: MonitorSmartphone, title: "QR appears on the display", body: "A customer-facing screen shows a unique QR code for that order." },
  { icon: Smartphone, title: "Customer scans & follows", body: "No app or account. A friendly page tracks progress in real time." },
  { icon: Bell, title: "Mark ready, they're notified", body: "One tap updates the page and sends a push notification where supported." },
];

export default function Home() {
  const demo = getEnv().ENABLE_DEMO;
  const roles: [string, string, string | null][] = [
    ["Employees", "One fast dashboard to create orders and mark them ready.", "/login"],
    ["Shop owners", "Branches, team, displays, orders and analytics.", "/login"],
    ["Customers", demo ? "A simple mobile tracking page. Try order A-1046." : "A simple mobile tracking page. No app, no account.", demo ? "/api/demo/track?order=A-1046" : null],
    ["QR displays", "A full-screen branded display for the counter.", demo ? "/api/demo/display?branch=downtown" : null],
  ];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-2">
          <a href="#how" className="hidden min-h-11 items-center px-3 text-sm font-medium text-muted hover:text-fg sm:inline-flex">How it works</a>
          <Link href="/login" className={buttonClass({ variant: "primary" })}>Sign in</Link>
        </nav>
      </header>
      <main id="main">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 lg:grid-cols-2 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-text"><ShieldCheck className="size-3.5" /> Works alongside your existing POS</p>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-fg sm:text-5xl">Let customers follow their order. Skip the shouting.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">QueueFlow gives every order its own QR code and tracking page, then notifies the customer the moment it&apos;s ready. Built for cafés, restaurants and fast-food counters.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/login" className={buttonClass({ variant: "primary", size: "lg" })}>Sign in to QueueFlow</Link>
              {demo && <Link href="/login#demo-h" className={buttonClass({ variant: "secondary", size: "lg" })}>Explore the demo</Link>}
            </div>
            <p className="mt-4 text-sm text-muted">Shop registration is invitation-only. Ask your QueueFlow contact for an invite.</p>
          </div>
          <div aria-hidden="true" className="relative mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-pop">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">The Daily Grind · Downtown</p>
              <div className="mt-3 flex items-center justify-between gap-4">
                <div><p className="text-xs text-muted">Order</p><p className="text-5xl font-bold tracking-tight text-fg">A-1048</p><p className="mt-2 text-sm font-medium text-primary-text">Scan to follow your order.</p></div>
                <span className="inline-flex size-28 items-center justify-center rounded-2xl bg-white text-[#0b1a17] shadow-card"><QrCode className="size-24" strokeWidth={1.3} /></span>
              </div>
            </div>
            <div className="-mt-6 ml-10 rounded-2xl border border-ready/40 bg-surface p-4 shadow-pop">
              <p className="text-sm font-semibold text-ready-fg">Your order is ready!</p>
              <p className="text-sm text-muted">Please collect your order from the pickup counter.</p>
            </div>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="border-y border-line bg-surface py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2 id="how-h" className="text-2xl font-semibold tracking-tight text-fg">How it works</h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-line bg-bg p-5">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-text"><s.icon className="size-5" /></span>
                  <p className="mt-4 text-xs font-semibold text-muted">Step {i + 1}</p>
                  <h3 className="mt-1 text-base font-semibold text-fg">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="roles-h" className="mx-auto max-w-6xl px-5 py-16">
          <h2 id="roles-h" className="text-2xl font-semibold tracking-tight text-fg">One product, four experiences</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {roles.map(([t, d, href]) =>
              href ? (
                <Link key={t} href={href} className="group rounded-2xl border border-line bg-surface p-5 shadow-card transition-colors hover:border-primary">
                  <h3 className="text-base font-semibold text-fg">{t}</h3>
                  <p className="mt-1.5 text-sm text-muted">{d}</p>
                  <span className="mt-4 inline-block text-sm font-medium text-primary-text group-hover:underline">{href === "/login" ? "Sign in →" : "Open demo →"}</span>
                </Link>
              ) : (
                <div key={t} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
                  <h3 className="text-base font-semibold text-fg">{t}</h3>
                  <p className="mt-1.5 text-sm text-muted">{d}</p>
                </div>
              ),
            )}
          </div>
        </section>
      </main>
      <footer className="border-t border-line py-8 text-center text-sm text-muted">© 2026 QueueFlow. Customers never need an account.</footer>
    </div>
  );
}
