import { z } from "zod";
import { ExtractedRequirementSchema, type ExtractedRequirement } from "@/lib/schema";

export const AiResponseSchema = z.object({ requirements: z.array(ExtractedRequirementSchema) });

export const SYSTEM_PROMPT = `You extract project requirements from a client message. Never invent requirements. Only quote text that appears verbatim in the message. Use CONFIRMED only when the message states the fact explicitly; otherwise UNCLEAR (vague) or MISSING (absent, empty quote). Return JSON {requirements:[...]} with id,status,category,verbatimQuote,startIndex,endIndex,ambiguityReason,briefStatement. Categories: deliverables, content_ownership, timeline, acceptance_criteria, tech_stack, budget, visual_style.`;

export function parseAiRequirements(text: string): ExtractedRequirement[] {
  const json = text.replace(/^```(?:json)?|```$/gm, "").trim();
  return AiResponseSchema.parse(JSON.parse(json)).requirements;
}
