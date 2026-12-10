import { create } from "zustand";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import type { BriefAuditResult } from "@/lib/schema";
import type { PrivacyMode } from "@/lib/privacy";

interface S {
  mode: PrivacyMode; source: string; result: BriefAuditResult | null; selectedId: string | null; error: string | null;
  setMode: (m: PrivacyMode) => void; setSource: (s: string) => void; setResult: (r: BriefAuditResult | null) => void;
  select: (id: string | null) => void; setError: (e: string | null) => void; setBrief: (md: string) => void;
  saveDraft: () => Promise<void>; loadDraft: () => Promise<void>; endSession: () => Promise<void>;
}
export const useBrief = create<S>((set, get) => ({
  mode: "offline", source: "", result: null, selectedId: null, error: null,
  setMode: (mode) => set({ mode }), setSource: (source) => set({ source }), setResult: (result) => set({ result }),
  select: (selectedId) => set({ selectedId }), setError: (error) => set({ error }),
  setBrief: (md) => set((s) => (s.result ? { result: { ...s.result, editableBriefMarkdown: md } } : s)),
  // Offline mode never persists anything.
  saveDraft: async () => { const { mode, source, result } = get(); if (mode === "hosted") await idbSet("briefready:draft", { source, result }); },
  loadDraft: async () => { if (get().mode !== "hosted") return; const d = await idbGet("briefready:draft"); if (d) set({ source: d.source, result: d.result }); },
  endSession: async () => { await idbDel("briefready:draft"); set({ source: "", result: null, selectedId: null, error: null }); },
}));
