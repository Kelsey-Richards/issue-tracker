import { Request, Response, NextFunction } from "express";
import { summarizeIssue } from "../agent/summarizer.js";
import {
  isRateLimited,
  isUnusableAnswer,
  retryAfterSeconds,
} from "../agent/groqErrors.js";
import {
  summarizerIssueSchema,
  type SummarizerSuggestion,
} from "../schemas/summarizerSchemas.js";
import { getIssuesCollection } from "../db.js";
import { ObjectId } from "mongodb";

// Generates a summary without saving anything to the database.
export async function suggestSummary(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const input = summarizerIssueSchema.safeParse({
      title: req.issue.title.slice(0, 200),
      description: req.issue.description.slice(0, 1500),
    });

    if (!input.success) {
      res.status(400).json({
        error: "This issue does not contain valid text to summarize.",
      });
      return;
    }

    const suggestion = await summarizeIssue(input.data);
    res.status(200).json({ suggestion });
  } catch (err) {
    // Handles too many requests to Groq.
    if (isRateLimited(err)) {
      const seconds = retryAfterSeconds(err);
      res.set("Retry-After", String(seconds));
      res.status(429).json({
        error: `The assistant is busy. Try again in ${seconds} seconds.`,
      });
      return;
    }

    // Handles AI responses that do not match our schema.
    if (isUnusableAnswer(err)) {
      res.status(502).json({
        error: "The assistant gave an answer I could not use. Try again.",
      });
      return;
    }

    next(err);
  }
}

// Saves the summary after the user accepts it.
export async function acceptSummary(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const suggestion = req.body as SummarizerSuggestion;
    const now = new Date();

    const aiSummary = {
      summary: suggestion.summary,
      keyPoints: suggestion.keyPoints,
      acceptedBy: req.user,
      acceptedAt: now,
    };

    const result = await getIssuesCollection().updateOne(
      { _id: new ObjectId(req.params.id as string) },
      {
        $set: {
          aiSummary,
          updatedBy: req.user,
          updatedAt: now,
        },
      },
    );

    if (result.matchedCount === 0) {
      res.status(404).json({ error: "Issue not found" });
      return;
    }

    res.status(200).json({ aiSummary });
  } catch (err) {
    next(err);
  }
}
