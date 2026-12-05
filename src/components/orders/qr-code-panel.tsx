"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

/** Renders a scannable QR code for an absolute URL. Surfaces generation failures with a retry. */
export function QRCodePanel({ value, label, className, onError }: { value: string; label: string; className?: string; onError?: () => void }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setSvg(null);
    setFailed(false);
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b1a17", light: "#ffffff" } })
      .then((s) => !cancelled && setSvg(s.replace("<svg ", '<svg style="width:100%;height:auto;display:block" ')))
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          onError?.();
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, attempt]);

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
