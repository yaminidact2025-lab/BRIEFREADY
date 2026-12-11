import { BriefAuditResultSchema, TBC, type BriefAuditResult, type ExtractedRequirement } from "@/lib/schema";
import { runHeuristic } from "@/lib/heuristic";
import { verifyRequirements } from "@/lib/verifier";
import { computeReadiness } from "@/lib/scoring";
import { composeQuestions } from "@/lib/questions";

const SECTIONS: { title: string; cats: string[] }[] = [
  { title: "Confirmed deliverables & scope of work", cats: ["deliverables", "visual_style"] },
  { title: "Content ownership", cats: ["content_ownership"] },
  { title: "Timeline", cats: ["timeline"] },
  { title: "Acceptance criteria", cats: ["acceptance_criteria"] },
  { title: "Technology stack & hosting", cats: ["tech_stack"] },
  { title: "Budget", cats: ["budget"] },
];

const line = (r: ExtractedRequirement) => r.status === "CONFIRMED"
  ? `- ${r.briefStatement}${r.ambiguityReason ? ` _(note: ${r.ambiguityReason})_` : ""}`
  : `- ${r.briefStatement} ${TBC}`;

export function generateBrief(source: string, reqs: ExtractedRequirement[]): string {
  const md = [`# Statement of Work`, `## Project overview\n> ${source.replace(/\n/g, "\n> ")}`];
  for (const s of SECTIONS) {
    const rs = reqs.filter((r) => s.cats.includes(r.category));
    if (s.title === "Budget" && rs.every((r) => r.status === "MISSING")) continue; // "Budget, if stated"
    md.push(`## ${s.title}\n${rs.length ? rs.map(line).join("\n") : `- ${TBC}`}`);
  }
  const pending = reqs.filter((r) => r.status !== "CONFIRMED");
  md.push(`## Pending clarifications\n${pending.length ? pending.map((r) => `- [ ] ${r.briefStatement} ${TBC}`).join("\n") : "- None"}`);
  return md.join("\n\n");
}

export function audit(source: string, extra?: ExtractedRequirement[]): BriefAuditResult {
  const { requirements } = verifyRequirements(source, extra ?? runHeuristic(source));
  const r = computeReadiness(requirements);
  return BriefAuditResultSchema.parse({
    readinessScore: r.score,
    originalRequest: source,
    requirements,
    deliverablesChecklist: requirements.map((q) => ({ id: q.id, label: q.briefStatement, done: q.status === "CONFIRMED" })),
    prioritizedQuestions: composeQuestions(requirements),
    editableBriefMarkdown: generateBrief(source, requirements),
  });
}
