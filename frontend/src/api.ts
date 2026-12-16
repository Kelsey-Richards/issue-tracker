import { z } from "zod";
import {
  issueSchema,
  summarySuggestionSchema,
  aiSummarySchema,
  rankedIssueSchema,
} from "./types";
import type {
  Issue,
  Status,
  SummarySuggestion,
  AiSummary,
  RankedIssue,
} from "./types";
import type { CreateIssueInput } from "./schemas/issueForm";

type FieldProblem = { path: string; message: string };

// Store the error message and status from our API.
export class ApiError extends Error {
  status: number;
  details: FieldProblem[];

  constructor(status: number, message: string, details: FieldProblem[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

// Send requests to our API and check for errors.
async function send(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init);

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let details: FieldProblem[] = [];

    try {
      const body: unknown = await res.json();

      if (typeof body === "object" && body !== null) {
        if ("error" in body && typeof body.error === "string") {
          message = body.error;
        }
        if ("details" in body && Array.isArray(body.details)) {
          details = body.details;
        }
      }
    } catch {
      // Use the default message if the response isn't JSON.
    }

    throw new ApiError(res.status, message, details);
  }

  return res;
}

// Check that the data matches our Zod schema.
async function getJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const res = await send(path, init);
  return schema.parse(await res.json());
}

// Prepare JSON data for requests that change an issue.
function withBody(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

// The four fields someone fills out when creating an issue.
export type IssueDraft = CreateIssueInput;

// Get the issues from our backend.
export function listIssues(): Promise<Issue[]> {
  return getJson("/issues", z.array(issueSchema));
}

export type SearchParams = {
  q?: string;
  status?: Status;
  priority?: Issue["priority"];
  sort?: "createdOn" | "-createdOn";
  page?: number;
  limit?: number;
};

// Build the search URL using only the filters provided.
function searchPath(params: SearchParams): string {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }

  const text = query.toString();
  return text ? `/issues?${text}` : "/issues";
}

// Keep the original search function for existing callers.
export function searchIssues(params: SearchParams): Promise<Issue[]> {
  return getJson(searchPath(params), z.array(issueSchema));
}

// Request a page of issues along with the total number of matches.
export async function searchIssuesWithTotal(params: SearchParams): Promise<{
  issues: Issue[];
  totalCount: number | null;
}> {
  const res = await send(searchPath(params), {
    headers: { "X-Include-Total": "true" },
  });

  const issues = z.array(issueSchema).parse(await res.json());
  const header = res.headers?.get("X-Total-Count");
  const count = header == null ? NaN : Number(header);

  return {
    issues,
    totalCount: Number.isSafeInteger(count) && count >= 0 ? count : null,
  };
}

export function listBoardIssues(): Promise<Issue[]> {
  return getJson("/issues?limit=50", z.array(issueSchema));
}

// Get one issue using its MongoDB ID.
export function getIssue(id: string): Promise<Issue> {
  return getJson(`/issues/${id}`, issueSchema);
}

// Send a new issue to our backend.
export function createIssue(draft: IssueDraft): Promise<Issue> {
  return getJson("/issues", issueSchema, withBody("POST", draft));
}

// Update specific fields on an existing issue.
export function updateIssue(
  id: string,
  changes: Partial<IssueDraft>,
): Promise<Issue> {
  return getJson(`/issues/${id}`, issueSchema, withBody("PATCH", changes));
}

// Change an issue's status.
export function setStatus(id: string, status: Status): Promise<Issue> {
  return getJson(
    `/issues/${id}/status`,
    issueSchema,
    withBody("PATCH", { status }),
  );
}

// Delete an issue from the database.
export async function deleteIssue(id: string): Promise<void> {
  await send(`/issues/${id}`, { method: "DELETE" });
}

// Ask the AI to summarize an issue without saving it.
export async function suggestSummary(id: string): Promise<SummarySuggestion> {
  const result = await getJson(
    `/issues/${id}/summarize`,
    z.object({ suggestion: summarySuggestionSchema }),
    { method: "POST" },
  );

  return result.suggestion;
}

// Save the summary after the user accepts it.
export async function acceptSummary(
  id: string,
  suggestion: SummarySuggestion,
): Promise<AiSummary> {
  const result = await getJson(
    `/issues/${id}/summary`,
    z.object({ aiSummary: aiSummarySchema }),
    withBody("PATCH", suggestion),
  );

  return result.aiSummary;
}

// Get issues ranked by their total number of votes.
export function listRankedIssues(): Promise<RankedIssue[]> {
  return getJson("/votes", z.array(rankedIssueSchema));
}

// Add a vote for the signed-in user.
export async function addVote(id: string): Promise<void> {
  await send(`/votes/${id}`, { method: "POST" });
}

// Remove the signed-in user's own vote.
export async function removeOwnVote(id: string): Promise<void> {
  await send(`/votes/${id}`, { method: "DELETE" });
}

// Remove another user's vote with manager permission.
export async function removeUserVote(
  id: string,
  userId: string,
): Promise<void> {
  await send(`/votes/${id}/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}
