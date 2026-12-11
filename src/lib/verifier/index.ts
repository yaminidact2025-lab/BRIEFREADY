import type { ExtractedRequirement } from "@/lib/schema";

export interface VerificationIssue { id: string; reason: string }

/** Anti-hallucination layer. Proves only that a quote exists at the claimed offsets — NOT that it supports the status. Human review still required. */
export function verifyRequirements(source: string, reqs: ExtractedRequirement[]) {
  const issues: VerificationIssue[] = [];
  const requirements = reqs.map((r) => {
    if (r.status === "MISSING") return r;
    let reason = "";
    if (!r.verbatimQuote) reason = "No verbatim quote supplied.";
    else if (r.startIndex >= r.endIndex || r.endIndex > source.length) reason = "Offsets out of range.";
    else if (source.slice(r.startIndex, r.endIndex) !== r.verbatimQuote) reason = source.includes(r.verbatimQuote) ? "Offsets do not match quote location." : "Quote not found in source.";
    if (!reason) return r;
    issues.push({ id: r.id, reason });
    return { ...r, status: "MISSING" as const, needsReview: true, ambiguityReason: `Verification failed: ${reason} (was ${r.status}).` };
  });
  return { requirements, issues };
}
