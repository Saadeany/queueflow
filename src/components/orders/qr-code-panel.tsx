"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

interface Result {
  key: string;
  svg: string | null;
  failed: boolean;
}

/** Renders a scannable QR code for an absolute URL. Surfaces generation failures with a retry. */
export function QRCodePanel({ value, label, className, onError }: { value: string; label: string; className?: string; onError?: () => void }) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${attempt}|${value}`;

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b1a17", light: "#ffffff" } })
      .then((s) => !cancelled && setResult({ key, svg: s.replace("<svg ", '<svg style="width:100%;height:auto;display:block" '), failed: false }))
      .catch(() => {
        if (!cancelled) {
          setResult({ key, svg: null, failed: true });
          onError?.();
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, attempt]);

  // A result only counts if it belongs to the current value/attempt; otherwise we are still generating.
  const current = result?.key === key ? result : null;
  const svg = current?.svg ?? null;
  const failed = current?.failed ?? false;

  return (
    <div className={cn("aspect-square w-full rounded-2xl bg-white p-3 shadow-card", className)}>
      {svg ? (
        <div role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : failed ? (
        <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center text-sm text-[#17212b]">
          <p className="font-medium">We couldn&apos;t generate the QR code.</p>
          <Button size="sm" icon={<RefreshCw className="size-4" />} onClick={() => setAttempt((a) => a + 1)}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="size-full animate-pulse rounded-xl bg-[#eef0f3]" role="status" aria-label="Generating QR code" />
      )}
    </div>
  );
}
