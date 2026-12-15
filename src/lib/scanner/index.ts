export type MatchType =
  | "date" | "relative_deadline" | "budget" | "url" | "file_reference" | "page_count"
  | "screen_count" | "deliverable" | "action_verb" | "ambiguity" | "scope_reference";

export interface ScanMatch { text: string; category: MatchType; matchType: "regex" | "lexicon"; startIndex: number; endIndex: number }

export const AMBIGUITY_LEXICON = ["modern", "clean", "simple", "fast", "user-friendly", "responsive", "scalable", "pop", "intuitive", "sleek", "professional", "nice", "good looking", "premium", "robust", "seamless", "minimal"];
const DELIVERABLES = ["app", "website", "web app", "landing page", "logo", "dashboard", "api", "backend", "store", "e-commerce", "portal", "brand identity", "mobile app", "plugin", "chatbot", "newsletter", "video", "report", "prototype"];
const VERBS = ["build", "design", "develop", "create", "make", "need", "redesign", "fix", "migrate", "launch", "integrate", "deploy", "write"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?";

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (list: string[]) => `\\b(?:${[...list].sort((a, b) => b.length - a.length).map(esc).join("|")})\\b`;

const RULES: { category: MatchType; matchType: "regex" | "lexicon"; re: RegExp }[] = [
  { category: "date", matchType: "regex", re: new RegExp(`\\b\\d{4}-\\d{2}-\\d{2}\\b|\\b\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4}\\b|\\b${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?\\b|\\b\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}(?:,? \\d{4})?\\b`, "gi") },
  { category: "relative_deadline", matchType: "regex", re: new RegExp(`\\b(?:by |before |until |on )?(?:next |this )?${DAY}\\b|\\b(?:asap|tomorrow|tonight|today|end of (?:the )?(?:day|week|month|quarter)|(?:this|next) (?:week|month)|in \\d+ (?:days?|weeks?|months?)|within \\d+ (?:days?|weeks?|months?)|urgent(?:ly)?)\\b`, "gi") },
  { category: "budget", matchType: "regex", re: /(?:\b(?:around|about|approx(?:imately)?\.?|roughly|under|up to|max(?:imum)?)\s+|~)?(?:[$€£₹]\s?\d[\d,]*(?:\.\d+)?\s?[kKmM]?\b|\b\d[\d,]*(?:\.\d+)?\s?[kK]\b|\b\d[\d,]*(?:\.\d+)?\s?(?:usd|eur|euro|euros|gbp|pound|pounds|inr|aed|dollars?|rupees?)\b)/gi },
  { category: "url", matchType: "regex", re: /\bhttps?:\/\/[^\s<>"')]+|\bwww\.[^\s<>"')]+/gi },
  { category: "file_reference", matchType: "regex", re: /\b[\w-]+\.(?:pdf|docx?|xlsx?|pptx?|fig|figma|psd|ai|sketch|zip|png|jpe?g|svg|csv|json)\b/gi },
  { category: "page_count", matchType: "regex", re: /\b\d+\s*(?:-\s*)?pages?\b/gi },
  { category: "screen_count", matchType: "regex", re: /\b\d+\s*(?:-\s*)?(?:screens?|views?)\b/gi },
  { category: "scope_reference", matchType: "regex", re: /\b(?:like|similar to|same as|clone of|inspired by)\s+(?:an?\s+)?[A-Z][\w&-]*(?:\s+[A-Z][\w&-]*)*/g },
  { category: "deliverable", matchType: "lexicon", re: new RegExp(word(DELIVERABLES), "gi") },
  { category: "action_verb", matchType: "lexicon", re: new RegExp(word(VERBS), "gi") },
  { category: "ambiguity", matchType: "lexicon", re: new RegExp(word(AMBIGUITY_LEXICON), "gi") },
];

/** Deterministic, offline scan. Offsets index into the untouched source string. */
export function scan(source: string): ScanMatch[] {
  const out: ScanMatch[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    for (const m of source.matchAll(rule.re)) {
      if (!m[0]) continue;
      const startIndex = m.index!;
      out.push({ text: m[0], category: rule.category, matchType: rule.matchType, startIndex, endIndex: startIndex + m[0].length });
    }
  }
  return out.sort((a, b) => a.startIndex - b.startIndex || a.endIndex - b.endIndex);
}
