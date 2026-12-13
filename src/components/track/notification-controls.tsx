"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff, BellRing, Info } from "lucide-react";
import { api, post } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/data";
import { NotificationBanner } from "@/components/ui/feedback";

type S = "checking" | "unsupported" | "idle" | "enabling" | "on" | "denied" | "error";

function toKey(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Browser capability never changes while the page is open, so there is nothing to subscribe to.
const noSubscribe = () => () => {};
function initialState(): S {
  const supported = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
  if (!supported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "idle";
}

export function NotificationControls({ token }: { token: string }) {
  // "checking" during server render / hydration, then the real capability state.
  const initial = useSyncExternalStore<S>(noSubscribe, initialState, () => "checking");
  const [override, setOverride] = useState<S | null>(null);
  const [message, setMessage] = useState("");
  const state = override ?? initial;

  const enable = async () => {
    setOverride("enabling");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setOverride("denied");
        void post(`/api/track/${token}/push`, { permission: "denied" }).catch(() => {});
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await api<{ publicKey: string }>("/api/push/key");
      const existing = await reg.pushManager.getSubscription();
      const sub = existing ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) }));
      await post(`/api/track/${token}/push`, { subscription: sub.toJSON() });
      setOverride("on");
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : "");
      setOverride("error");
    }
  };

  if (state === "checking") return null;

  return (
    <Card className="p-5">
      {state === "on" ? (
        <div className="flex gap-3">
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ready-soft text-ready-fg"><BellRing className="size-5" aria-hidden="true" /></span>
          <div>
            <h2 className="text-[15px] font-semibold text-fg">Notifications are on</h2>
            <p className="mt-0.5 text-sm text-muted">We&apos;ll send a notification the moment your order is ready. You can close this page.</p>
          </div>
        </div>
      ) : state === "denied" ? (
        <div className="flex gap-3">
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-soft text-muted"><BellOff className="size-5" aria-hidden="true" /></span>
          <div>
            <h2 className="text-[15px] font-semibold text-fg">Notifications are blocked</h2>
            <p className="mt-0.5 text-sm text-muted">No problem — keep this page open and it will update by itself. To get alerts, allow notifications for this site in your browser settings and reload.</p>
          </div>
        </div>
      ) : state === "unsupported" ? (
        <div className="flex gap-3">
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-soft text-muted"><Info className="size-5" aria-hidden="true" /></span>
          <div>
            <h2 className="text-[15px] font-semibold text-fg">Notifications aren&apos;t available here</h2>
            <p className="mt-0.5 text-sm text-muted">This browser can&apos;t send web notifications (on iPhone, add this page to your Home Screen first). Keep this page open and it will update automatically.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="flex gap-3">
            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text"><Bell className="size-5" aria-hidden="true" /></span>
            <div>
              <h2 className="text-[15px] font-semibold text-fg">Get notified when it&apos;s ready</h2>
              <p className="mt-0.5 text-sm text-muted">Leave your phone in your pocket. We&apos;ll send one notification when your order is ready — nothing else.</p>
            </div>
          </div>
          {state === "error" && (
            <NotificationBanner className="mt-3" tone="warning" title="Couldn't turn on notifications">
              {message || "Your browser didn't allow it."} Keep this page open and it will still update.
            </NotificationBanner>
          )}
          <Button variant="primary" size="lg" className="mt-4 w-full" loading={state === "enabling"} onClick={enable} icon={<Bell className="size-5" />}>
            {state === "enabling" ? "Waiting for permission…" : "Enable Notifications"}
          </Button>
          <p className="mt-3 text-xs text-muted">Sound and vibration depend on your browser and device settings.</p>
        </>
      )}
    </Card>
  );
}
