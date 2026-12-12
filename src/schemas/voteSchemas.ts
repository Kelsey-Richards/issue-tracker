import { z } from "zod";

// Validates the information stored for each vote.
export const voteSchema = z.object({
  issueId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid issue id"),
  userId: z.string().min(1).max(200),
  createdAt: z.date(),
});

// Checks the issue ID used when adding or removing a vote.
export const issueVoteParamsSchema = z.object({
  id: voteSchema.shape.issueId,
});

// Checks the issue and user IDs when a manager removes a vote.
export const removeUserVoteParamsSchema = issueVoteParamsSchema.extend({
  userId: voteSchema.shape.userId,
});
