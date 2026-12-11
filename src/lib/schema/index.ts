import { z } from "zod";

export const STATUSES = ["CONFIRMED", "UNCLEAR", "MISSING"] as const;
export const CATEGORIES = ["deliverables", "content_ownership", "timeline", "acceptance_criteria", "tech_stack", "budget", "visual_style"] as const;

export const StatusSchema = z.enum(STATUSES);
export const CategorySchema = z.enum(CATEGORIES);

export const ExtractedRequirementSchema = z.object({
  id: z.string(),
  status: StatusSchema,
  category: CategorySchema,
  verbatimQuote: z.string(),
  startIndex: z.number().int().min(0),
  endIndex: z.number().int().min(0),
  ambiguityReason: z.string(),
  briefStatement: z.string(),
  needsReview: z.boolean().optional(),
});

export const PrioritizedQuestionSchema = z.object({
  id: z.string(),
  priority: z.enum(["P1", "P2", "P3"]),
  question: z.string(),
  reason: z.string(),
  relatedRequirementId: z.string(),
});

export const ChecklistItemSchema = z.object({ id: z.string(), label: z.string(), done: z.boolean() });

export const BriefAuditResultSchema = z.object({
  readinessScore: z.number().min(0).max(100),
  originalRequest: z.string(),
  requirements: z.array(ExtractedRequirementSchema),
  deliverablesChecklist: z.array(ChecklistItemSchema),
  prioritizedQuestions: z.array(PrioritizedQuestionSchema),
  editableBriefMarkdown: z.string(),
});

export type Status = z.infer<typeof StatusSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type ExtractedRequirement = z.infer<typeof ExtractedRequirementSchema>;
export type PrioritizedQuestion = z.infer<typeof PrioritizedQuestionSchema>;
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type BriefAuditResult = z.infer<typeof BriefAuditResultSchema>;
export const TBC = "[TO BE CONFIRMED: Pending Client Response]";
