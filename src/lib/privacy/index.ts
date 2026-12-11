export type PrivacyMode = "offline" | "hosted";
export const PRIVACY_COPY: Record<PrivacyMode, { label: string; note: string }> = {
  offline: { label: "Offline · zero retention", note: "Runs entirely in your browser. Nothing is sent or stored. Recommended for NDA-covered messages." },
  hosted: { label: "Hosted AI", note: "Your source text is sent to the AI provider you choose when you click Analyze. Drafts are kept locally in IndexedDB." },
};
