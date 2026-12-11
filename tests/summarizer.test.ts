import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { ObjectId } from "mongodb";
import { APICallError, NoObjectGeneratedError } from "ai";

// Mock authentication, permissions, and database calls.
const getSession = vi.fn();
const userHasPermission = vi.fn();
const findOne = vi.fn();
const updateOne = vi.fn();

vi.mock("../src/auth.js", () => ({
  auth: {
    handler: vi.fn(),
    api: { getSession, userHasPermission },
  },
}));

vi.mock("../src/db.js", () => ({
  getIssuesCollection: () => ({ findOne, updateOne }),
  getDb: vi.fn(),
}));

// Mock the AI so tests do not use the Groq API.
const summarizeIssue = vi.fn();

vi.mock("../src/agent/summarizer.js", () => ({
  summarizeIssue,
}));

const { app } = await import("../src/app.js");

const id = new ObjectId().toString();

const issue = {
  _id: new ObjectId(id),
  title: "Login button not working",
  description: "The login button stops responding on mobile devices.",
};

const suggestion = {
  summary: "The login button is unresponsive on mobile devices.",
  keyPoints: ["Affects mobile users", "Login button stops responding"],
};

const signedIn = {
  user: {
    id: "u1",
    name: "Dana Dev",
    role: "developer",
  },
};

beforeEach(() => {
  getSession.mockReset().mockResolvedValue(signedIn);
  userHasPermission.mockReset().mockResolvedValue({ success: true });
  findOne.mockReset().mockResolvedValue(issue);
  updateOne.mockReset().mockResolvedValue({ matchedCount: 1 });
  summarizeIssue.mockReset().mockResolvedValue(suggestion);
});

describe("POST /issues/:id/summarize", () => {
  it("returns 401 when the user is signed out", async () => {
    getSession.mockResolvedValue(null);

    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(401);
    expect(summarizeIssue).not.toHaveBeenCalled();
  });

  it("returns 403 when the user lacks permission", async () => {
    userHasPermission.mockResolvedValue({ success: false });

    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(403);
    expect(summarizeIssue).not.toHaveBeenCalled();
  });

  it("checks the summarize permission", async () => {
    await request(app).post(`/issues/${id}/summarize`);

    expect(userHasPermission).toHaveBeenCalledWith({
      body: {
        userId: "u1",
        permissions: { issue: ["summarize"] },
      },
    });
  });

  it("returns 400 when the issue id is invalid", async () => {
    const res = await request(app).post("/issues/abc/summarize");

    expect(res.status).toBe(400);
    expect(summarizeIssue).not.toHaveBeenCalled();
  });

  it("returns 404 when the issue does not exist", async () => {
    findOne.mockResolvedValue(null);

    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(404);
    expect(summarizeIssue).not.toHaveBeenCalled();
  });

  // Generating a suggestion must not save anything.
  it("returns a suggestion without updating the issue", async () => {
    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ suggestion });

    expect(summarizeIssue).toHaveBeenCalledWith({
      title: issue.title,
      description: issue.description,
    });

    expect(updateOne).not.toHaveBeenCalled();
  });

  it("returns a friendly message when Groq is rate limited", async () => {
    summarizeIssue.mockRejectedValue(
      new APICallError({
        message: "Rate limit reached",
        url: "https://api.groq.com",
        requestBodyValues: {},
        statusCode: 429,
        responseHeaders: { "retry-after": "12" },
      }),
    );

    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBe("12");
    expect(res.body.error).toContain("12 seconds");
  });

  it("returns a friendly message for an unusable AI answer", async () => {
    summarizeIssue.mockRejectedValue(
      new NoObjectGeneratedError({
        message: "Invalid AI response",
        response: {} as never,
        usage: {} as never,
        finishReason: "stop",
      }),
    );

    const res = await request(app).post(`/issues/${id}/summarize`);

    expect(res.status).toBe(502);
    expect(res.body.error).toMatch(/could not use/i);
    expect(updateOne).not.toHaveBeenCalled();
  });
});

describe("PATCH /issues/:id/summary", () => {
  it("returns 401 when the user is signed out", async () => {
    getSession.mockResolvedValue(null);

    const res = await request(app)
      .patch(`/issues/${id}/summary`)
      .send(suggestion);

    expect(res.status).toBe(401);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("returns 403 when the user lacks permission", async () => {
    userHasPermission.mockResolvedValue({ success: false });

    const res = await request(app)
      .patch(`/issues/${id}/summary`)
      .send(suggestion);

    expect(res.status).toBe(403);
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("rejects a summary that is too long", async () => {
    const res = await request(app)
      .patch(`/issues/${id}/summary`)
      .send({ ...suggestion, summary: "x".repeat(301) });

    expect(res.status).toBe(400);
    expect(updateOne).not.toHaveBeenCalled();
  });

  // Accepting a summary saves it without replacing the description.
  it("saves the accepted summary", async () => {
    const res = await request(app)
      .patch(`/issues/${id}/summary`)
      .send(suggestion);

    expect(res.status).toBe(200);

    const changes = updateOne.mock.calls[0][1].$set;

    expect(changes.aiSummary.summary).toBe(suggestion.summary);
    expect(changes.aiSummary.keyPoints).toEqual(suggestion.keyPoints);
    expect(changes).not.toHaveProperty("description");
  });

  // The signed-in user is recorded instead of trusting the request body.
  it("records the real user who accepted the summary", async () => {
    await request(app)
      .patch(`/issues/${id}/summary`)
      .send({
        ...suggestion,
        acceptedBy: { userId: "fake-user", fullName: "Fake User" },
      });

    const changes = updateOne.mock.calls[0][1].$set;

    expect(changes.aiSummary.acceptedBy).toEqual({
      userId: "u1",
      fullName: "Dana Dev",
    });

    expect(changes.aiSummary.acceptedAt).toBeInstanceOf(Date);
    expect(changes.updatedBy.userId).toBe("u1");
    expect(changes.updatedAt).toBeInstanceOf(Date);
  });
});
