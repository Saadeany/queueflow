"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/data";

function playTone(context: AudioContext, frequency: number, startAt: number, duration: number) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.025);
  gain.gain.setValueAtTime(0.18, startAt + duration - 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration);
}

/** Repeating in-page alarm. Audio is started only after an explicit customer gesture. */
export function ReadyAlarm({ isReady }: { isReady: boolean }) {
  const audio = useRef<AudioContext | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [audioError, setAudioError] = useState("");

  useEffect(() => {
    if (!isReady || !soundEnabled || acknowledged || !audio.current) return;

    const ring = () => {
      // Browsers may suspend page audio while hidden; the push notification is the fallback.
      if (document.visibilityState !== "visible" || audio.current?.state !== "running") return;
      const context = audio.current;
      const now = context.currentTime + 0.03;
      playTone(context, 880, now, 0.22);
      playTone(context, 660, now + 0.28, 0.22);
      playTone(context, 880, now + 0.56, 0.22);
    };

    ring();
    const interval = window.setInterval(ring, 1800);
    return () => window.clearInterval(interval);
  }, [isReady, soundEnabled, acknowledged]);

  useEffect(() => () => {
    if (audio.current) void audio.current.close();
  }, []);

  const enableSound = async () => {
    setAudioError("");
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      await context.resume();
      if (context.state !== "running") throw new Error("Audio is not available. Check your device's sound settings.");
      setSoundEnabled(true);
      setAcknowledged(false);
    } catch (error) {
      setAudioError(error instanceof Error ? error.message : "Couldn't enable sound on this device.");
    }
  };

  if (isReady && soundEnabled && !acknowledged) {
    return (
      <Card className="border-ready/40 bg-ready-soft p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-ready text-white">
            <BellRing className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-ready-fg">Your order is ready — sound alert is ringing</h2>
            <p className="mt-1 text-sm text-fg">The alert repeats while this page is open. Tap below when you&apos;ve heard it.</p>
            <Button variant="primary" size="lg" className="mt-3 w-full" onClick={() => setAcknowledged(true)} icon={<VolumeX className="size-5" />}>
              Stop ringing
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text">
          <Volume2 className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-fg">
            {isReady ? "Hear your ready alert" : "Turn on sound alerts"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {isReady
              ? "Your order is ready. Enable sound to hear a repeating alert on this page."
              : "Keep this page open and we’ll play a repeating sound when your order is ready. Background notifications remain available too."}
          </p>
          {audioError && <p role="alert" className="mt-2 text-sm text-error-fg">{audioError}</p>}
          <Button variant="primary" size="lg" className="mt-3 w-full" onClick={enableSound} icon={<Volume2 className="size-5" />}>
            Enable sound alerts
          </Button>
          <p className="mt-2 text-xs text-muted">Sound starts only after you tap this button. If you leave the page or lock your phone, your push notification is the fallback.</p>
        </div>
      </div>
    </Card>
  );
}
