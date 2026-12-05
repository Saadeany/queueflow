"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { BranchDTO, SessionUser } from "@/lib/types";
import { useBranches, useOnline } from "@/lib/queries";

const SessionCtx = createContext<SessionUser | null>(null);
export function SessionProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  return <SessionCtx.Provider value={user}>{children}</SessionCtx.Provider>;
}
export function useSession() {
  const u = useContext(SessionCtx);
  if (!u) throw new Error("useSession must be used inside SessionProvider");
  return u;
}

type Selected = number | "all";
interface BranchCtxValue {
  branches: BranchDTO[];
  selected: Selected;
  setSelected: (s: Selected) => void;
  current: BranchDTO | null;
  allowAll: boolean;
  loading: boolean;
  error: boolean;
  refetch: () => void;
  connection: "live" | "reconnecting" | "offline";
}
const BranchCtx = createContext<BranchCtxValue | null>(null);

export function BranchProvider({ allowAll, storageKey, children }: { allowAll: boolean; storageKey: string; children: ReactNode }) {
  const q = useBranches();
  const online = useOnline();
  const [stored, setStored] = useState<Selected | null>(null);
  useEffect(() => {
    const raw = localStorage.getItem(storageKey);
    if (raw) setStored(raw === "all" ? "all" : Number(raw));
  }, [storageKey]);

  const value = useMemo<BranchCtxValue>(() => {
    const branches = q.data?.branches ?? [];
    const valid = stored !== null && (stored === "all" ? allowAll : branches.some((b) => b.id === stored));
    const selected: Selected = valid ? stored! : allowAll ? "all" : (branches.find((b) => b.status === "active") ?? branches[0])?.id ?? "all";
    return {
      branches,
      selected,
      setSelected: (s) => {
        setStored(s);
        localStorage.setItem(storageKey, String(s));
      },
      current: selected === "all" ? null : (branches.find((b) => b.id === selected) ?? null),
      allowAll,
      loading: q.isLoading,
      error: q.isError && !q.data,
      refetch: () => void q.refetch(),
      connection: !online ? "offline" : q.isError ? "reconnecting" : "live",
    };
  }, [q, stored, allowAll, storageKey, online]);

  return <BranchCtx.Provider value={value}>{children}</BranchCtx.Provider>;
}
export function useBranch() {
  const v = useContext(BranchCtx);
  if (!v) throw new Error("useBranch must be used inside BranchProvider");
  return v;
}
