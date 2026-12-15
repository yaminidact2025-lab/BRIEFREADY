import type { ExtractedRequirement, Category, Status } from "@/lib/schema";
import { scan, type ScanMatch } from "@/lib/scanner";

type Hit = { quote: string; start: number; end: number };
const hit = (m: ScanMatch): Hit => ({ quote: m.text, start: m.startIndex, end: m.endIndex });
const find = (src: string, re: RegExp): Hit | null => { const m = re.exec(src); return m ? { quote: m[0], start: m.index, end: m.index + m[0].length } : null; };

let n = 0;
function make(category: Category, status: Status, h: Hit | null, reason: string, statement: string): ExtractedRequirement {
  return { id: `req-${category}-${++n}`, status, category, verbatimQuote: status === "MISSING" ? "" : h!.quote, startIndex: status === "MISSING" ? 0 : h!.start, endIndex: status === "MISSING" ? 0 : h!.end, ambiguityReason: reason, briefStatement: statement };
}

const ACCEPT = /\b(?:acceptance criteria|definition of done|done when|must pass|sign[- ]?off|approved when|success (?:means|metric)s?)\b[^.!?\n]*/i;
const CONTENT = /\b(?:(?:i|we|client|you)(?:'ll| will| can)? (?:provide|supply|send|write)|content (?:is |will be )?provided|copy (?:is |will be )?provided|you(?:'ll| will) write|copywriting|attached (?:assets|files|content))\b[^.!?\n]*/i;
const TECH = /\b(?:stripe|react|next\.?js|vue|angular|wordpress|shopify|webflow|wix|squarespace|flutter|swift|kotlin|ios|android|aws|vercel|firebase|node(?:\.js)?|django|laravel|python|typescript|postgres|mysql|hosting|hosted on)\b/i;

export function runHeuristic(source: string): ExtractedRequirement[] {
  n = 0;
  const ms = scan(source);
  const by = (c: string) => ms.filter((m) => m.category === c);
  const out: ExtractedRequirement[] = [];

  const budget = by("budget")[0];
  if (budget) out.push(make("budget", "CONFIRMED", hit(budget), /around|about|approx|roughly|~/i.test(budget.text) ? "Amount is approximate." : "", `Budget: ${budget.text.trim()}`));
  else { const w = find(source, /\bbudget\b/i); out.push(w ? make("budget", "UNCLEAR", w, "Budget is mentioned but no amount is given.", "Budget") : make("budget", "MISSING", null, "No budget stated.", "Budget")); }

  const abs = by("date")[0], rel = by("relative_deadline")[0];
  if (abs) out.push(make("timeline", "CONFIRMED", hit(abs), "", `Deadline: ${abs.text}`));
  else if (rel) out.push(make("timeline", "UNCLEAR", hit(rel), `"${rel.text}" is relative; no calendar date is given.`, `Timeline: ${rel.text}`));
  else out.push(make("timeline", "MISSING", null, "No deadline or timeline stated.", "Timeline"));

  const counts = [...by("page_count"), ...by("screen_count")], ref = by("scope_reference")[0], nouns = by("deliverable");
  const distinct = new Set(nouns.map((m) => m.text.toLowerCase()));
  if (counts.length) out.push(make("deliverables", "CONFIRMED", hit(counts[0]), "", `Deliverable: ${counts[0].text}`));
  else if (distinct.size >= 2) out.push(make("deliverables", "CONFIRMED", hit(nouns[0]), "", `Deliverables: ${[...distinct].join(", ")}`));
  else if (ref) out.push(make("deliverables", "UNCLEAR", hit(ref), `"${ref.text}" names a reference product but no specific features are listed.`, `Scope: ${ref.text}`));
  else if (nouns.length) out.push(make("deliverables", "UNCLEAR", hit(nouns[0]), `"${nouns[0].text}" is named but features and scope are not listed.`, `Deliverable: ${nouns[0].text}`));
  else out.push(make("deliverables", "MISSING", null, "No deliverable identified.", "Deliverables"));

  const amb = by("ambiguity");
  for (const a of amb) out.push(make("visual_style", "UNCLEAR", hit(a), `"${a.text}" is subjective and cannot be tested.`, `Visual/quality direction: "${a.text}"`));

  const acc = find(source, ACCEPT);
  out.push(acc ? make("acceptance_criteria", "CONFIRMED", acc, "", `Acceptance: ${acc.quote.trim()}`) : make("acceptance_criteria", "MISSING", null, "No definition of done or acceptance criteria stated.", "Acceptance criteria"));
  const con = find(source, CONTENT);
  out.push(con ? make("content_ownership", "CONFIRMED", con, "", `Content: ${con.quote.trim()}`) : make("content_ownership", "MISSING", null, "Nobody is named as responsible for copy, images or assets.", "Content ownership"));
  const tech = find(source, TECH);
  out.push(tech ? make("tech_stack", "CONFIRMED", tech, "", `Technology/hosting: ${tech.quote}`) : make("tech_stack", "MISSING", null, "No platform, stack or hosting stated.", "Technology and hosting"));
  return out;
}
