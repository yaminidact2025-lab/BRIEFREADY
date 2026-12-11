import type { BriefAuditResult, PrioritizedQuestion } from "@/lib/schema";
import { computeReadiness } from "@/lib/scoring";
import { composeMessage } from "@/lib/questions";

export type Doc = "brief" | "questions" | "checklist" | "readiness";

export function toMarkdown(r: BriefAuditResult, doc: Doc = "brief", qs: PrioritizedQuestion[] = r.prioritizedQuestions): string {
  if (doc === "questions") return `# Questions for client\n\n${qs.map((q) => `- **${q.priority}** ${q.question}\n  - Why: ${q.reason}`).join("\n")}`;
  if (doc === "checklist") return `# Deliverables checklist\n\n${r.deliverablesChecklist.map((c) => `- [${c.done ? "x" : " "}] ${c.label}${c.done ? "" : " [TO BE CONFIRMED: Pending Client Response]"}`).join("\n")}`;
  if (doc === "readiness") {
    const s = computeReadiness(r.requirements);
    return `# Readiness report\n\n**Score: ${s.score}/100**${s.capped ? ` (capped from ${s.uncapped} by blocking issues)` : ""}\n\n${Object.entries(s.dimensions).map(([k, v]) => `- ${k}: ${v}`).join("\n")}\n\nConfirmed: ${s.counts.CONFIRMED} · Unclear: ${s.counts.UNCLEAR} · Missing: ${s.counts.MISSING}\n\n## Blocking issues\n${s.blockingIssues.map((b) => `- ${b.dimension}: ${b.status}`).join("\n") || "- None"}`;
  }
  return r.editableBriefMarkdown;
}

export const toPlainText = (md: string) => md.replace(/^#{1,6}\s*/gm, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/_(.+?)_/g, "$1").replace(/^> ?/gm, "  ");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function toHtml(md: string): string {
  const out: string[] = []; let inList = false;
  for (const raw of md.split("\n")) {
    const l = esc(raw).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/_(.+?)_/g, "<em>$1</em>");
    const li = /^\s*- (.*)/.exec(l);
    if (li && !inList) { out.push("<ul>"); inList = true; }
    if (!li && inList) { out.push("</ul>"); inList = false; }
    const h = /^(#{1,6}) (.*)/.exec(l);
    if (li) out.push(`<li>${li[1]}</li>`);
    else if (h) out.push(`<h${h[1].length}>${h[2]}</h${h[1].length}>`);
    else if (l.startsWith("&gt;")) out.push(`<blockquote>${l.replace(/^&gt; ?/, "")}</blockquote>`);
    else if (l.trim()) out.push(`<p>${l}</p>`);
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}

/** Browser-only. Preserves TBC labels because it renders the same text. */
export async function toPdf(md: string, filename = "brief.pdf") {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF(); const lines = pdf.splitTextToSize(toPlainText(md), 180); let y = 15;
  for (const l of lines) { if (y > 280) { pdf.addPage(); y = 15; } pdf.text(l, 15, y); y += 6; }
  pdf.save(filename);
}
export { composeMessage };
