export type Status = "CONFIRMED" | "UNCLEAR" | "MISSING";
export type Dimension =
  | "deliverables" | "contentOwnership" | "timeline"
  | "acceptanceCriteria" | "techStack" | "budget";

export interface Requirement {
  dimension: Dimension;
  status: Status;
  quote?: string;
}

export interface SourceLine { id: string; text: string; }

/* ---------- Improvement 1: accuracy check ---------- */
export function accuracy(
  cases: { message: string; expected: Partial<Record<Dimension, Status>> }[],
  analyze: (text: string) => Requirement[]
) {
  let total = 0, correct = 0;
  const failures: string[] = [];
  cases.forEach((c, i) => {
    const got = new Map(analyze(c.message).map(r => [r.dimension, r.status]));
    for (const [dim, expected] of Object.entries(c.expected)) {
      total++;
      const actual = got.get(dim as Dimension) ?? "MISSING";
      if (actual === expected) correct++;
      else failures.push(`case ${i + 1} ${dim}: expected ${expected}, got ${actual}`);
    }
  });
  return { total, correct, percent: total ? Math.round((correct / total) * 100) : 0, failures };
}

/* ---------- Improvement 2: paste a reply and re-audit ---------- */
export function reauditWithReplies(
  sources: SourceLine[],
  analyze: (text: string) => Requirement[]
): Requirement[] {
  const text = sources.map(s => s.text).join("\n");
  // A quote only counts if it appears word for word in the combined source.
  return analyze(text).map(r =>
    r.quote && !text.includes(r.quote) ? { ...r, status: "MISSING", quote: undefined } : r
  );
}

/* ---------- Improvement 3: score that explains itself ---------- */
const WEIGHTS: Record<Dimension, number> = {
  deliverables: 25, contentOwnership: 15, timeline: 20,
  acceptanceCriteria: 25, techStack: 15, budget: 0,
};
const POINTS: Record<Status, number> = { CONFIRMED: 1, UNCLEAR: 0.5, MISSING: 0 };
const QUESTIONS: Partial<Record<Dimension, string>> = {
  deliverables: "Which specific features and screens are included?",
  contentOwnership: "Who will provide the copy, images, logo and other assets?",
  timeline: "What exact calendar date must the project be delivered by?",
  acceptanceCriteria: "How will we both know the project is complete?",
  techStack: "Which platforms must it support, and do you have hosting requirements?",
};

export function scoreWithReasons(requirements: Requirement[]) {
  const byDim = new Map(requirements.map(r => [r.dimension, r]));
  let weighted = 0, total = 0, blocked: Dimension[] = [];
  const rows = (Object.keys(WEIGHTS) as Dimension[]).map(dim => {
    const r = byDim.get(dim) ?? { dimension: dim, status: "MISSING" as Status };
    const w = WEIGHTS[dim];
    weighted += POINTS[r.status] * w;
    total += w;
    if (w > 0 && r.status === "MISSING") blocked.push(dim);
    return {
      dimension: dim,
      status: r.status,
      reason:
        r.status === "CONFIRMED" ? `Client said: "${r.quote ?? ""}"`
        : r.status === "UNCLEAR" ? `Unclear: "${r.quote ?? ""}" needs detail`
        : `Missing: the message says nothing about ${dim}`,
      question: r.status === "CONFIRMED" ? "" : QUESTIONS[dim] ?? "",
    };
  });
  let score = total ? Math.round((weighted / total) * 100) : 0;
  let capNote = "";
  if (blocked.length) {
    score = Math.min(score, 60);
    capNote = `Score capped at 60 because ${blocked.join(", ")} is missing.`;
  }
  return { score, rows, capNote };
}