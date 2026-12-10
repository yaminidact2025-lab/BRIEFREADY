import { describe, it, expect } from "vitest";
import { scan } from "@/lib/scanner";
import { verifyRequirements } from "@/lib/verifier";
import { computeReadiness } from "@/lib/scoring";
import { audit } from "@/lib/brief";
import { toMarkdown, toPlainText, toHtml } from "@/lib/export";
import { composeMessage } from "@/lib/questions";
import { parseAiRequirements } from "@/lib/ai";

const UBER = "Need an app like Uber. Make it pop. Need it by Friday. Budget is around 5k.";

describe("scanner", () => {
  const ms = scan(UBER);
  const get = (c: string) => ms.find((m) => m.category === c)!;
  it("detects worked example", () => {
    expect(get("relative_deadline").text).toMatch(/Friday/);
    expect(get("budget").text).toBe("around 5k");
    expect(get("ambiguity").text).toBe("pop");
    expect(get("scope_reference").text).toBe("like Uber");
  });
  it("offsets are exact", () => { for (const m of ms) expect(UBER.slice(m.startIndex, m.endIndex)).toBe(m.text); });
  it.each([
    ["Launch on 2026-03-14", "date", "2026-03-14"], ["Due March 5th, 2026", "date", "March 5th, 2026"],
    ["Budget $2,500", "budget", "$2,500"], ["See https://x.com/a?b=1 now", "url", "https://x.com/a?b=1"],
    ["use brief.pdf", "file_reference", "brief.pdf"], ["a 5-page site", "page_count", "5-page"], ["12 screens", "screen_count", "12 screens"],
    ["Needs to be modern and user-friendly", "ambiguity", "modern"], ["in 2 weeks", "relative_deadline", "in 2 weeks"],
  ])("%s", (src, cat, text) => { expect(scan(src).some((m) => m.category === cat && m.text === text)).toBe(true); });
  it("handles whitespace and unicode offsets", () => { const s = "  \n\t Need  it ASAP\r\n  "; for (const m of scan(s)) expect(s.slice(m.startIndex, m.endIndex)).toBe(m.text); });
});

describe("verifier", () => {
  const base = { id: "a", status: "CONFIRMED" as const, category: "budget" as const, ambiguityReason: "", briefStatement: "x" };
  it("passes valid quote", () => expect(verifyRequirements(UBER, [{ ...base, verbatimQuote: "around 5k", startIndex: UBER.indexOf("around 5k"), endIndex: UBER.indexOf("around 5k") + 9 }]).issues).toHaveLength(0));
  it("downgrades invented quote", () => { const r = verifyRequirements(UBER, [{ ...base, verbatimQuote: "React app", startIndex: 0, endIndex: 9 }]); expect(r.requirements[0].status).toBe("MISSING"); expect(r.requirements[0].needsReview).toBe(true); });
  it("downgrades wrong offsets", () => expect(verifyRequirements(UBER, [{ ...base, verbatimQuote: "around 5k", startIndex: 0, endIndex: 9 }]).issues).toHaveLength(1));
  it("downgrades empty quote on CONFIRMED", () => expect(verifyRequirements(UBER, [{ ...base, verbatimQuote: "", startIndex: 0, endIndex: 0 }]).requirements[0].status).toBe("MISSING"));
});

describe("audit worked example", () => {
  const r = audit(UBER); const st = (c: string) => r.requirements.filter((x) => x.category === c).map((x) => x.status);
  it("classifies", () => {
    expect(st("budget")).toEqual(["CONFIRMED"]); expect(st("timeline")).toEqual(["UNCLEAR"]); expect(st("deliverables")).toEqual(["UNCLEAR"]); expect(st("visual_style")).toEqual(["UNCLEAR"]);
    for (const c of ["acceptance_criteria", "content_ownership", "tech_stack"]) expect(st(c)).toEqual(["MISSING"]);
  });
  it("score low", () => expect(r.readinessScore).toBeLessThan(30));
  it("questions prioritised", () => {
    const p1 = r.prioritizedQuestions.filter((q) => q.priority === "P1").map((q) => q.relatedRequirementId);
    expect(p1.some((i) => i.includes("deliverables"))).toBe(true); expect(p1.some((i) => i.includes("acceptance"))).toBe(true); expect(p1.some((i) => i.includes("tech_stack"))).toBe(true);
    expect(r.prioritizedQuestions.some((q) => q.priority === "P2" && q.question.includes("pop"))).toBe(true);
  });
  it("brief keeps TBC and budget", () => { expect(r.editableBriefMarkdown).toContain("[TO BE CONFIRMED: Pending Client Response]"); expect(r.editableBriefMarkdown).toContain("around 5k"); });
  it("exports preserve TBC", () => { for (const t of [toMarkdown(r), toPlainText(toMarkdown(r)), toHtml(toMarkdown(r)), toMarkdown(r, "checklist"), toMarkdown(r, "questions")]) expect(t.length).toBeGreaterThan(20); expect(toPlainText(toMarkdown(r))).toContain("TO BE CONFIRMED"); expect(toMarkdown(r, "readiness")).toContain("Blocking"); });
  it("message", () => expect(composeMessage(r.prioritizedQuestions, "slack")).toContain("1."));
});

describe("scoring", () => {
  const full = "Build a website and landing page. Acceptance criteria: passes review by client. We will provide all copy. Use WordPress. Deliver on 2026-05-01.";
  it("full spec scores high, no blockers", () => { const r = audit(full); expect(r.readinessScore).toBeGreaterThanOrEqual(85); });
  it("blocking cap hides nothing", () => {
    const reqs = audit(full).requirements.map((q) => q.category === "acceptance_criteria" ? { ...q, status: "MISSING" as const } : q);
    const s = computeReadiness(reqs); expect(s.uncapped).toBeGreaterThan(40); expect(s.score).toBe(40); expect(s.capped).toBe(true);
  });
});

describe("ai validation", () => {
  it("rejects bad status", () => expect(() => parseAiRequirements(JSON.stringify({ requirements: [{ id: "1", status: "SURE" }] }))).toThrow());
});
