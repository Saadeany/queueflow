"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ActivityDTO, AnalyticsDTO, BranchDTO, DisplayDTO, OrderDTO, TeamMemberDTO, TenantDTO } from "@/lib/types";

export const useBranches = () => useQuery({ queryKey: ["branches"], queryFn: () => api<{ branches: BranchDTO[] }>("/api/branches"), refetchInterval: 10_000 });
export const useTeam = () => useQuery({ queryKey: ["team"], queryFn: () => api<{ team: TeamMemberDTO[] }>("/api/team") });
export const useDisplays = () => useQuery({ queryKey: ["displays"], queryFn: () => api<{ displays: DisplayDTO[] }>("/api/displays"), refetchInterval: 10_000 });
export const useTenant = () => useQuery({ queryKey: ["tenant"], queryFn: () => api<TenantDTO>("/api/tenant") });

export function useAnalytics(branchId: number | "all", days: number) {
  return useQuery({
    queryKey: ["analytics", branchId, days],
    queryFn: () => api<AnalyticsDTO>(`/api/analytics?branchId=${branchId}&days=${days}`),
    refetchInterval: 15_000,
  });
}

export function useActivity(branchId: number | "all", limit = 10) {
  return useQuery({
    queryKey: ["activity", branchId, limit],
    queryFn: () => api<{ activity: ActivityDTO[] }>(`/api/activity?branchId=${branchId}&limit=${limit}`),
    refetchInterval: 4_000,
  });
}

export function useOrdersQuery(params: Record<string, string | undefined>, refetchInterval: number | false = false) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "") as [string, string][]).toString();
  return useQuery({
    queryKey: ["orders", qs],
    queryFn: () => api<{ orders: OrderDTO[] }>(`/api/orders?${qs}`),
    refetchInterval,
  });
}

/** Ticking clock for elapsed-time displays. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Browser connectivity (navigator.onLine), assumed online during server render. */
export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}
