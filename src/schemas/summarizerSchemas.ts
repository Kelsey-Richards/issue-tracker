import { z } from "zod";

// Checks the issue ID sent in the URL.
export const summarizerInputSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid issue id"),
});

// Checks the issue information before sending it to the AI.
export const summarizerIssueSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(1500),
});

// Checks the summary and key points returned by the AI.
export const summarizerSuggestionSchema = z.object({
  summary: z.string().min(1).max(300),
  keyPoints: z.array(z.string().min(1).max(120)).max(3),
});

export type SummarizerIssue = z.infer<typeof summarizerIssueSchema>;
export type SummarizerSuggestion = z.infer<typeof summarizerSuggestionSchema>;
