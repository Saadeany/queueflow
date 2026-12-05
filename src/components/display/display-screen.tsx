"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Hourglass, Maximize2, ScanLine, SearchX, WifiOff } from "lucide-react";
import type { DisplayStateDTO } from "@/lib/types";
import { BrandMonogram } from "@/components/brand/logo";
import { QRCodePanel } from "@/components/orders/qr-code-panel";

type Conn = "loading" | "ok" | "reconnecting" | "lost" | "revoked" | "invalid";

export function DisplayScreen({ token }: { token: string }) {
  const [state, setState] = useState<DisplayStateDTO | null>(null);
  const [conn, setConn] = useState<Conn>("loading");
  const failSince = useRef<number | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      let next = 1500;
      try {
        const res = await fetch("/api/display/state", { headers: { "x-device-token": token }, cache: "no-store" });
        if (res.ok) {
          failSince.current = null;
          setState((await res.json()) as DisplayStateDTO);
          setConn("ok");
        } else if (res.status === 403) {
          setConn("revoked");
          stop = true;
        } else if (res.status === 404) {
          setConn("invalid");
          stop = true;
        } else throw new Error("server");
      } catch {
        failSince.current ??= Date.now();
        setConn(Date.now() - failSince.current > 15_000 ? "lost" : "reconnecting");
        next = 3000;
      }
      if (!stop) timer = setTimeout(tick, next);
    };
    void tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [token]);

  // Keep the screen awake where supported.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => {});
    return () => void lock?.release().catch(() => {});
  }, []);

  const fullscreen = () => void document.documentElement.requestFullscreen?.().catch(() => {});

  return (
    <div data-theme="display" className="group relative flex min-h-dvh flex-col overflow-hidden bg-bg text-fg">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 size-[34rem] rounded-full bg-primary/10 blur-3xl" />
      <button type="button" onClick={fullscreen} aria-label="Enter full screen" className="absolute right-4 top-4 z-20 inline-flex size-11 items-center justify-center rounded-lg border border-line text-muted opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100">
        <Maximize2 className="size-5" />
      </button>

      {conn === "revoked" && <Notice icon={Ban} title="This display was removed" body="The shop owner revoked this device. Ask them to register it again in QueueFlow." />}
      {conn === "invalid" && <Notice icon={SearchX} title="Invalid display link" body="This setup link isn't recognised. Register the device from the owner portal to get a new link." />}
      {conn === "lost" && !state && <Notice icon={WifiOff} title="Connection lost" body="We can't reach QueueFlow. This screen will recover automatically when the network is back." />}
      {conn === "loading" && <Notice icon={Hourglass} title="Starting display…" body="Connecting to QueueFlow." pulse />}

      {state && conn !== "revoked" && conn !== "invalid" && (
        <>
          <header className="relative z-10 flex items-center gap-4 px-[4vw] pt-[3vh]">
            <BrandMonogram name={state.businessName} color={state.brandColor} className="size-[clamp(2.75rem,6vh,4.5rem)] text-[clamp(1rem,2.4vh,1.6rem)]" />
            <div className="leading-tight">
              <p className="text-[clamp(1.1rem,3vh,2rem)] font-semibold">{state.businessName}</p>
              <p className="text-[clamp(0.9rem,2.2vh,1.4rem)] text-muted">{state.branchName}</p>
            </div>
            {(conn === "reconnecting" || conn === "lost") && (
              <span role="status" className="ml-auto mr-14 inline-flex items-center gap-2 rounded-full bg-preparing-soft px-4 py-2 text-[clamp(0.8rem,2vh,1.2rem)] font-semibold text-preparing">
                <WifiOff className="size-5" /> {conn === "lost" ? "Connection lost — showing last order" : "Reconnecting…"}
              </span>
            )}
          </header>

          <main id="main" className="relative z-10 flex flex-1 items-center justify-center px-[4vw] py-[2vh]">
            {state.mode === "order" && state.current ? (
              <div key={state.current.trackToken} className="qf-pop flex w-full flex-col items-center justify-center gap-[5vh] lg:flex-row lg:gap-[8vw]">
                <div className="text-center lg:text-left">
                  <p className="text-[clamp(1.1rem,3vh,2rem)] font-medium uppercase tracking-[0.2em] text-muted">Order number</p>
                  <p className="mt-[1vh] text-[clamp(4rem,17vh,12rem)] font-bold leading-none tracking-tight tabular-nums" aria-live="polite">{state.current.posNumber}</p>
                  <p className="mt-[3vh] flex items-center justify-center gap-3 text-[clamp(1.4rem,4.2vh,3rem)] font-semibold text-primary lg:justify-start">
                    <ScanLine className="size-[1.2em]" aria-hidden="true" /> Scan to follow your order.
                  </p>
                  <p className="mt-[1vh] text-[clamp(1rem,2.4vh,1.6rem)] text-muted">Open your phone camera and point it at the code.</p>
                </div>
                <div style={{ width: "min(58vh, 80vw, 44vw)", minWidth: "14rem" }} className="shrink-0 rounded-[2rem] bg-white p-[1.2vh] shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
                  <QRCodePanel value={`${window.location.origin}/track/${state.current.trackToken}`} label={`QR code to track order ${state.current.posNumber}`} className="shadow-none" />
                </div>
              </div>
            ) : (
              <div className="qf-fade text-center">
                <span className="mx-auto mb-[3vh] inline-flex size-[clamp(4rem,12vh,8rem)] items-center justify-center rounded-full bg-primary-soft text-primary">
                  {state.mode === "welcome" ? <ScanLine className="size-1/2" /> : <Hourglass className="qf-pulse size-1/2" />}
                </span>
                <h1 className="text-[clamp(2.2rem,8vh,5.5rem)] font-bold leading-tight tracking-tight">
                  {state.mode === "welcome" ? `Welcome to ${state.businessName}` : "Waiting for the next order"}
                </h1>
                <p className="mx-auto mt-[2vh] max-w-3xl text-[clamp(1.1rem,3vh,2rem)] text-muted">
                  {state.mode === "welcome" ? "Place your order at the counter. Your QR code will appear here so you can follow your order from your phone." : "Your order's QR code will appear here as soon as the cashier creates it."}
                </p>
              </div>
            )}
          </main>

          <footer className="relative z-10 flex items-center justify-between px-[4vw] pb-[2.5vh] text-[clamp(0.75rem,1.8vh,1.1rem)] text-muted">
            <span>No app needed · No account needed</span>
            <span>Powered by QueueFlow</span>
          </footer>
        </>
      )}
    </div>
  );
}

function Notice({ icon: Icon, title, body, pulse }: { icon: typeof Ban; title: string; body: string; pulse?: boolean }) {
  return (
    <main id="main" className="relative z-10 flex flex-1 flex-col items-center justify-center px-8 text-center">
      <span className={`mb-8 inline-flex size-28 items-center justify-center rounded-full bg-primary-soft text-primary ${pulse ? "qf-pulse" : ""}`}><Icon className="size-14" /></span>
      <h1 className="text-5xl font-bold tracking-tight">{title}</h1>
      <p className="mt-4 max-w-2xl text-2xl text-muted">{body}</p>
    </main>
  );
}
