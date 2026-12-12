import { Router } from "express";
import {
  listRankedIssues,
  addVote,
  removeOwnVote,
  removeUserVote,
} from "../controllers/votesController.js";
import { requirePermission } from "../middleware/requirePermission.js";
import { validateParams } from "../middleware/validate.js";
import { loadIssue } from "../middleware/loadIssue.js";
import {
  issueVoteParamsSchema,
  removeUserVoteParamsSchema,
} from "../schemas/voteSchemas.js";

const votesRouter = Router();

// View issues ranked by their number of votes.
votesRouter.get("/", requirePermission("vote", "view"), listRankedIssues);

// Add a vote to an existing issue.
votesRouter.post(
  "/:id",
  requirePermission("vote", "create"),
  validateParams(issueVoteParamsSchema),
  loadIssue,
  addVote,
);

// Remove your own vote from an issue.
votesRouter.delete(
  "/:id",
  requirePermission("vote", "deleteOwn"),
  validateParams(issueVoteParamsSchema),
  loadIssue,
  removeOwnVote,
);

// Remove another user's vote with manager permission.
votesRouter.delete(
  "/:id/users/:userId",
  requirePermission("vote", "deleteAny"),
  validateParams(removeUserVoteParamsSchema),
  loadIssue,
  removeUserVote,
);

export default votesRouter;
