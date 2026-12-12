import { z } from "zod";

// Define the allowed status and priority values.
export const statusSchema = z.enum(["open", "in-progress", "closed"]);
export const prioritySchema = z.enum(["low", "medium", "high"]);

// Describe the user who created or is assigned an issue.
const userRefSchema = z.object({
  userId: z.string(),
  fullName: z.string(),
});

// Describes the suggestion returned by the AI.
export const summarySuggestionSchema = z.object({
  summary: z.string().min(1).max(300),
  keyPoints: z.array(z.string().min(1).max(120)).max(3),
});

// Describes a summary that has been accepted and saved.
export const aiSummarySchema = summarySuggestionSchema.extend({
  acceptedBy: userRefSchema,
  acceptedAt: z.string(),
});

// Describe what an issue looks like when it comes from our API.
export const issueSchema = z.object({
  _id: z.string(),
  title: z.string(),
  description: z.string(),
  aiSummary: aiSummarySchema.optional(),
  stepsToReproduce: z.string(),
  priority: prioritySchema,
  status: statusSchema,
  author: userRefSchema,
  assignedTo: userRefSchema.optional(),
  createdOn: z.string(),
});

// Describes a user who voted on an issue.
export const voterSchema = userRefSchema.extend({
  createdAt: z.string(),
});

// Adds voting information to an existing issue.
export const rankedIssueSchema = issueSchema.extend({
  voteCount: z.number().int().nonnegative(),
  hasVoted: z.boolean(),
  voters: z.array(voterSchema).optional(),
});

// Create TypeScript types from our Zod schemas.
export type Status = z.infer<typeof statusSchema>;
export type Priority = z.infer<typeof prioritySchema>;
export type Issue = z.infer<typeof issueSchema>;
export type StatusFilter = Status | "all";
export type SummarySuggestion = z.infer<typeof summarySuggestionSchema>;
export type AiSummary = z.infer<typeof aiSummarySchema>;
export type Voter = z.infer<typeof voterSchema>;
export type RankedIssue = z.infer<typeof rankedIssueSchema>;
