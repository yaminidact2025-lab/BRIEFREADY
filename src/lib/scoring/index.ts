import type { Category, ExtractedRequirement, Status } from "@/lib/schema";

export const DIMENSIONS = ["deliverables", "content_ownership", "timeline", "acceptance_criteria", "tech_stack"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export interface ScoreConfig {
  weights: Record<Dimension, number>;
  statusPoints: Record<Status, number>;
  blocking: Dimension[];
  missingCap: number;
  unclearCap: number;
}
export const DEFAULT_CONFIG: ScoreConfig = {
  weights: { deliverables: 30, content_ownership: 15, timeline: 20, acceptance_criteria: 20, tech_stack: 15 },
  statusPoints: { CONFIRMED: 100, UNCLEAR: 40, MISSING: 0 },
  blocking: ["deliverables", "acceptance_criteria"],
  missingCap: 40,
  unclearCap: 70,
};

export interface Readiness {
  score: number; uncapped: number; capped: boolean;
  dimensions: Record<Dimension, number>;
  counts: Record<Status, number>;
  blockingIssues: { dimension: Dimension; status: Status }[];
}

export function computeReadiness(reqs: ExtractedRequirement[], cfg: ScoreConfig = DEFAULT_CONFIG): Readiness {
  const dimensions = {} as Record<Dimension, number>;
  const worst: Partial<Record<Dimension, Status>> = {};
  const rank: Record<Status, number> = { CONFIRMED: 0, UNCLEAR: 1, MISSING: 2 };
  for (const d of DIMENSIONS) {
    const rs = reqs.filter((r) => r.category === (d as Category));
    dimensions[d] = rs.length ? Math.round(rs.reduce((s, r) => s + cfg.statusPoints[r.status], 0) / rs.length) : 0;
    worst[d] = rs.length ? rs.map((r) => r.status).sort((a, b) => rank[b] - rank[a])[0] : "MISSING";
  }
  const total = DIMENSIONS.reduce((s, d) => s + cfg.weights[d], 0) || 1;
  const uncapped = Math.round(DIMENSIONS.reduce((s, d) => s + dimensions[d] * cfg.weights[d], 0) / total);
  const blockingIssues = cfg.blocking.filter((d) => worst[d] !== "CONFIRMED").map((d) => ({ dimension: d, status: worst[d]! }));
  let cap = 100;
  for (const b of blockingIssues) cap = Math.min(cap, b.status === "MISSING" ? cfg.missingCap : cfg.unclearCap);
  const score = Math.min(uncapped, cap);
  const counts = { CONFIRMED: 0, UNCLEAR: 0, MISSING: 0 } as Record<Status, number>;
  reqs.forEach((r) => counts[r.status]++);
  return { score, uncapped, capped: score < uncapped, dimensions, counts, blockingIssues };
}
