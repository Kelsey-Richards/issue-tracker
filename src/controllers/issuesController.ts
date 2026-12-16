// Controller for handling issues in the application
import { randomUUID } from "crypto";
import { Request, Response, NextFunction } from "express";
import { Document, ObjectId } from "mongodb";

import { getIssuesCollection, getVotesCollection } from "../db.js";
import {
  CreateIssueInput,
  UpdateIssueInput,
  SetStatusInput,
  ClassifyIssueInput,
  AssignIssueInput,
  AddCommentInput,
  SetTestCaseResultInput,
  ListIssuesQuery,
  AddTimeLogInput,
} from "../schemas/issueSchemas.js";

// Converts the id to an ObjectId
function parseId(req: Request, res: Response): ObjectId | undefined {
  try {
    return new ObjectId(req.params.id as string);
  } catch {
    res.status(400).json({ error: "Invalid issue id" });
    return undefined;
  }
}

// List issues with filters, search, sorting, and an optional total count
export async function listIssues(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const issues = getIssuesCollection();
    const query = req.query as unknown as ListIssuesQuery;

    // Build filters from the query parameters
    const filter: Record<string, unknown> = {};

    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.classification) filter.classification = query.classification;
    if (query.assignedTo) filter["assignedTo.userId"] = query.assignedTo;

    const skip = (query.page - 1) * query.limit;

    // Only calculate the total when the frontend requests it
    const includeTotal = req.get("X-Include-Total") === "true";

    // Use Atlas Search when a keyword is provided
    if (query.q) {
      const pipeline: Document[] = [
        {
          $search: {
            index: "default",
            text: {
              query: query.q,
              path: ["title", "description"],
            },
          },
        },
      ];

      if (Object.keys(filter).length > 0) {
        pipeline.push({ $match: filter });
      }

      // Count matching issues before applying pagination
      if (includeTotal) {
        const counts = await issues
          .aggregate<{ total: number }>([...pipeline, { $count: "total" }])
          .toArray();

        res.setHeader("X-Total-Count", counts[0]?.total ?? 0);
      }

      if (query.sort) {
        const descending = query.sort.startsWith("-");
        const field = descending ? query.sort.slice(1) : query.sort;

        pipeline.push({
          $sort: { [field]: descending ? -1 : 1 },
        });
      }

      pipeline.push({ $skip: skip }, { $limit: query.limit });

      return res.json(await issues.aggregate(pipeline).toArray());
    }

    // Count matching issues without a keyword search
    if (includeTotal) {
      const total = await issues.countDocuments(filter);
      res.setHeader("X-Total-Count", total);
    }

    // Regular filtering and sorting without keyword search
    const cursor = issues.find(filter);

    if (query.sort) {
      const descending = query.sort.startsWith("-");
      const field = descending ? query.sort.slice(1) : query.sort;

      cursor.sort({
        [field]: descending ? -1 : 1,
      });
    }

    cursor.skip(skip).limit(query.limit);

    res.json(await cursor.toArray());
  } catch (err) {
    next(err);
  }
}

// Get one issue by ID
export async function getIssueById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const issue = await issues.findOne({ _id: objectId });

    if (!issue) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(issue);
  } catch (err) {
    next(err);
  }
}

// Create a new issue
export async function createIssue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Body was already checked by Zod
    const input = req.body as CreateIssueInput;

    const newIssue = {
      ...input,
      status: "open" as const,
      classification: "unclassified" as const,
      author: req.user,
      createdOn: new Date(),
      comments: [],
      testCases: [],
      timeLog: [],
    };

    const issues = getIssuesCollection();
    const result = await issues.insertOne(newIssue);

    res.status(201).json({
      _id: result.insertedId,
      ...newIssue,
    });
  } catch (err) {
    next(err);
  }
}

// Update an issue
export async function updateIssue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let objectId: ObjectId;

  try {
    objectId = new ObjectId(req.params.id as string);
  } catch {
    return res.status(400).json({ error: "Invalid issue id" });
  }

  try {
    const issues = getIssuesCollection();

    // Body was already checked by Zod
    const updates = req.body as UpdateIssueInput;

    const updatedIssue = await issues.findOneAndUpdate(
      { _id: objectId },
      {
        // Stamp audit fields from the signed-in user
        $set: {
          ...updates,
          updatedBy: req.user,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!updatedIssue) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.status(200).json(updatedIssue);
  } catch (err) {
    next(err);
  }
}

// Delete an issue
export async function deleteIssue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let objectId: ObjectId;

  try {
    objectId = new ObjectId(req.params.id as string);
  } catch {
    return res.status(400).json({ error: "Invalid issue id" });
  }

  try {
    const issues = getIssuesCollection();

    const result = await issues.deleteOne({ _id: objectId });

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Issue not found" });
    }

    // Remove votes connected to the deleted issue
    await getVotesCollection().deleteMany({ issueId: objectId });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Change issue status
export async function setIssueStatus(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const { status } = req.body as SetStatusInput;
    const now = new Date();

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          status,
          updatedBy: req.user,
          updatedAt: now,
          // Record who closed the issue only when closing it
          ...(status === "closed" ? { closedBy: req.user, closedAt: now } : {}),
        },
      },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Change issue classification
export async function classifyIssue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const { classification } = req.body as ClassifyIssueInput;

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          classification,
          updatedBy: req.user,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Assign issue to a user
export async function assignIssue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const { userId, fullName } = req.body as AssignIssueInput;

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          assignedTo: {
            userId,
            fullName,
          },
          updatedBy: req.user,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Add a comment to an issue
export async function addComment(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const { comment } = req.body as AddCommentInput;

    // Create the new comment
    const newComment = {
      _id: randomUUID(),
      userId: req.user.userId,
      fullName: req.user.fullName,
      comment,
      createdOn: new Date(),
    };

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      { $push: { comments: newComment } },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

// Delete a comment from an issue
export async function deleteComment(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const commentId = req.params.commentId as string;

    // Remove the matching comment
    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      { $pull: { comments: { _id: commentId } } },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Add a new test case to an issue
export async function addTestCase(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();

    const newTestCase = {
      _id: randomUUID(),
      userId: req.user.userId,
      passed: false,
      createdOn: new Date(),
    };

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      { $push: { testCases: newTestCase } },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

// Mark a test case as passed or failed
export async function setTestCaseResult(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);

  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const testCaseId = req.params.testCaseId as string;
    const { passed } = req.body as SetTestCaseResultInput;

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      { $set: { "testCases.$[tc].passed": passed } },
      {
        arrayFilters: [{ "tc._id": testCaseId }],
        returnDocument: "after",
      },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
}

// Add hours worked to an issue
export async function addTimeLog(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const objectId = parseId(req, res);
  if (!objectId) return;

  try {
    const issues = getIssuesCollection();
    const { hoursWorked } = req.body as AddTimeLogInput;

    // Create a new time-log entry
    const newTimeLog = {
      userId: req.user.userId,
      hoursWorked,
      loggedOn: new Date(),
    };

    const result = await issues.findOneAndUpdate(
      { _id: objectId },
      { $push: { timeLog: newTimeLog } },
      { returnDocument: "after" },
    );

    if (!result) {
      return res.status(404).json({ error: "Issue not found" });
    }

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

// Get the total hours worked on an issue
export async function getTimeLogSummary(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // Zod already validated the issue ID
  const objectId = new ObjectId(req.params.id as string);

  try {
    const issues = getIssuesCollection();
    const issue = await issues.findOne({ _id: objectId });

    // Return 404 if the issue does not exist
    if (!issue) {
      return res.status(404).json({ error: "Issue not found" });
    }

    // Get the time logs, or use an empty array if none exist
    const timeLog = issue.timeLog ?? [];

    let totalHours = 0;
    const hoursByUser = new Map<string, number>();

    // Add up the hours for each user
    for (const entry of timeLog) {
      totalHours += entry.hoursWorked;

      const previousHours = hoursByUser.get(entry.userId) ?? 0;
      hoursByUser.set(entry.userId, previousHours + entry.hoursWorked);
    }

    // Convert the Map into the required response format
    const byUser = Array.from(hoursByUser, ([userId, hours]) => ({
      userId,
      hours,
    }));

    res.status(200).json({
      issueId: objectId.toHexString(),
      totalHours,
      byUser,
    });
  } catch (err) {
    next(err);
  }
}
