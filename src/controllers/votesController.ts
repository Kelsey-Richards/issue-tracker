import { Request, Response, NextFunction } from "express";
import { MongoServerError, ObjectId } from "mongodb";
import { getIssuesCollection, getVotesCollection } from "../db.js";
import { voteSchema } from "../schemas/voteSchemas.js";
import { userCan } from "../middleware/requirePermission.js";
import { getUserName } from "../userLookup.js";

// Returns issues ranked by their total number of votes.
export async function listRankedIssues(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const issues = await getIssuesCollection().find({}).toArray();
    const votes = await getVotesCollection().find({}).toArray();

    // Check if the current user can manage other users' votes.
    const canManageVotes = await userCan(req.user.userId, "vote", "deleteAny");

    // Count votes and check if the current user has voted.
    const rankedIssues = await Promise.all(
      issues.map(async (issue) => {
        const issueVotes = votes.filter((vote) =>
          vote.issueId.equals(issue._id),
        );

        // Only authorized managers can see individual voters.
        const voters = canManageVotes
          ? await Promise.all(
              issueVotes.map(async (vote) => ({
                userId: vote.userId,
                fullName: await getUserName(vote.userId),
                createdAt: vote.createdAt,
              })),
            )
          : undefined;

        return {
          ...issue,
          voteCount: issueVotes.length,
          hasVoted: issueVotes.some((vote) => vote.userId === req.user.userId),
          ...(canManageVotes ? { voters } : {}),
        };
      }),
    );

    // Sort issues from most votes to fewest votes.
    rankedIssues.sort(
      (a, b) => b.voteCount - a.voteCount || a.title.localeCompare(b.title),
    );

    res.status(200).json(rankedIssues);
  } catch (err) {
    next(err);
  }
}

// Adds a vote using the signed-in user's information.
export async function addVote(req: Request, res: Response, next: NextFunction) {
  try {
    const input = voteSchema.parse({
      issueId: req.params.id,
      userId: req.user.userId,
      createdAt: new Date(),
    });

    const vote = {
      ...input,
      issueId: new ObjectId(input.issueId),
    };

    await getVotesCollection().insertOne(vote);

    res.status(201).json({ message: "Vote added" });
  } catch (err) {
    // MongoDB rejects duplicate votes because of our unique index.
    if (err instanceof MongoServerError && err.code === 11000) {
      res.status(409).json({
        error: "You have already voted for this issue",
      });
      return;
    }

    next(err);
  }
}

// Removes the signed-in user's own vote.
export async function removeOwnVote(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await getVotesCollection().deleteOne({
      issueId: new ObjectId(req.params.id as string),
      userId: req.user.userId,
    });

    if (result.deletedCount === 0) {
      res.status(404).json({ error: "Vote not found" });
      return;
    }

    res.status(200).json({ message: "Vote removed" });
  } catch (err) {
    next(err);
  }
}

// Allows an authorized manager to remove another user's vote.
export async function removeUserVote(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await getVotesCollection().deleteOne({
      issueId: new ObjectId(req.params.id as string),
      userId: req.params.userId as string,
    });

    if (result.deletedCount === 0) {
      res.status(404).json({ error: "Vote not found" });
      return;
    }

    res.status(200).json({ message: "Vote removed" });
  } catch (err) {
    next(err);
  }
}
