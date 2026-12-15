import { accuracy, type Requirement } from "../src/lib/brief/improvements";
import { audit } from "../src/lib/brief";
import raw from "./fixtures/holdout.json";
// Maps the pipeline's category names to the dimension names in labelled.json.
const CATEGORY_TO_DIMENSION: Record<string, Requirement["dimension"]> = {
  deliverables: "deliverables",
  content_ownership: "contentOwnership",
  timeline: "timeline",
  acceptance_criteria: "acceptanceCriteria",
  tech_stack: "techStack",
  budget: "budget",
};

function analyze(text: string): Requirement[] {
  const result = audit(text);
  const out: Requirement[] = [];
  for (const r of result.requirements as any[]) {
    const dimension = CATEGORY_TO_DIMENSION[r.category];
    if (!dimension) continue; // skips visual_style, which the labels don't cover
    if (out.some(o => o.dimension === dimension)) continue; // keeps the first match per dimension
    out.push({ dimension, status: r.status, quote: r.quote });
  }
  return out;
}

const cases = raw as any;
const result = accuracy(cases, analyze);
console.log(`Accuracy: ${result.correct} of ${result.total} (${result.percent}%)`);
result.failures.forEach((f: string) => console.log("  x", f));