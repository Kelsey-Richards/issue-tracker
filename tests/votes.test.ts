import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { MongoServerError, ObjectId } from "mongodb";

// Mock authentication and database calls.
const getSession = vi.fn();
const userHasPermission = vi.fn();
const findIssue = vi.fn();
const findIssues = vi.fn();
const findVotes = vi.fn();
const insertVote = vi.fn();
const deleteVote = vi.fn();
const deleteIssue = vi.fn();
const deleteManyVotes = vi.fn();
const getUserName = vi.fn();

vi.mock("../src/auth.js", () => ({
  auth: {
    handler: vi.fn(),
    api: { getSession, userHasPermission },
  },
}));

vi.mock("../src/db.js", () => ({
  getIssuesCollection: () => ({
    findOne: findIssue,
    find: findIssues,
    deleteOne: deleteIssue,
  }),
  getVotesCollection: () => ({
    find: findVotes,
    insertOne: insertVote,
    deleteOne: deleteVote,
    deleteMany: deleteManyVotes,
  }),
  getDb: vi.fn(),
}));

vi.mock("../src/userLookup.js", () => ({
  getUserRole: vi.fn(),
  getUserName,
}));

const { app } = await import("../src/app.js");

const id = new ObjectId();
const secondId = new ObjectId();

const issue = {
  _id: id,
  title: "Login button not working",
  description: "The login button stops responding.",
  status: "open",
  priority: "medium",
};

const secondIssue = {
  ...issue,
  _id: secondId,
  title: "Dashboard loading slowly",
};

const votes = [
  {
    issueId: id,
    userId: "u1",
    createdAt: new Date(),
  },
  {
    issueId: id,
    userId: "u2",
    createdAt: new Date(),
  },
  {
    issueId: secondId,
    userId: "u2",
    createdAt: new Date(),
  },
];

const developer = {
  user: {
    id: "u1",
    name: "Dana Dev",
    role: "developer",
  },
};

const manager = {
  user: {
    id: "u3",
    name: "Taylor Manager",
    role: "technicalManager",
  },
};

beforeEach(() => {
  vi.resetAllMocks();

  getSession.mockResolvedValue(developer);

  // Regular users can vote but cannot manage other users' votes.
  userHasPermission.mockImplementation(async ({ body }) => ({
    success: !body.permissions.vote.includes("deleteAny"),
  }));

  findIssue.mockResolvedValue(issue);

  findIssues.mockReturnValue({
    toArray: async () => [secondIssue, issue],
  });

  findVotes.mockReturnValue({
    toArray: async () => votes,
  });

  insertVote.mockResolvedValue({ acknowledged: true });
  deleteVote.mockResolvedValue({ deletedCount: 1 });
  deleteIssue.mockResolvedValue({ deletedCount: 1 });
  deleteManyVotes.mockResolvedValue({ deletedCount: 2 });

  getUserName.mockResolvedValue("Test User");
});

describe("GET /votes", () => {
  it("returns 401 when signed out", async () => {
    getSession.mockResolvedValue(null);

    const res = await request(app).get("/votes");

    expect(res.status).toBe(401);
  });

  it("returns 403 when viewing votes is not allowed", async () => {
    userHasPermission.mockResolvedValue({ success: false });

    const res = await request(app).get("/votes");

    expect(res.status).toBe(403);
  });

  // Issues with the most votes should appear first.
  it("returns issues ranked by vote count", async () => {
    const res = await request(app).get("/votes");

    expect(res.status).toBe(200);
    expect(res.body[0]._id).toBe(id.toString());
    expect(res.body[0].voteCount).toBe(2);
    expect(res.body[1].voteCount).toBe(1);
  });

  it("shows whether the signed-in user has voted", async () => {
    const res = await request(app).get("/votes");

    expect(res.body[0].hasVoted).toBe(true);
    expect(res.body[1].hasVoted).toBe(false);
  });

  it("does not expose individual voters to a developer", async () => {
    const res = await request(app).get("/votes");

    expect(res.status).toBe(200);
    expect(res.body[0]).not.toHaveProperty("voters");
    expect(getUserName).not.toHaveBeenCalled();
  });

  it("allows a technical manager to see individual voters", async () => {
    getSession.mockResolvedValue(manager);
    userHasPermission.mockResolvedValue({ success: true });

    const res = await request(app).get("/votes");

    expect(res.status).toBe(200);
    expect(res.body[0].voters).toHaveLength(2);
    expect(res.body[0].voters[0].fullName).toBe("Test User");
  });

  it("returns an empty array when there are no issues", async () => {
    findIssues.mockReturnValue({
      toArray: async () => [],
    });

    const res = await request(app).get("/votes");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe("POST /votes/:id", () => {
  it("returns 401 when signed out", async () => {
    getSession.mockResolvedValue(null);

    const res = await request(app).post(`/votes/${id}`);

    expect(res.status).toBe(401);
    expect(insertVote).not.toHaveBeenCalled();
  });

  it("returns 403 when voting is not allowed", async () => {
    userHasPermission.mockResolvedValue({ success: false });

    const res = await request(app).post(`/votes/${id}`);

    expect(res.status).toBe(403);
    expect(insertVote).not.toHaveBeenCalled();
  });

  it("rejects an invalid issue id", async () => {
    const res = await request(app).post("/votes/abc");

    expect(res.status).toBe(400);
    expect(insertVote).not.toHaveBeenCalled();
  });

  it("returns 404 when the issue does not exist", async () => {
    findIssue.mockResolvedValue(null);

    const res = await request(app).post(`/votes/${id}`);

    expect(res.status).toBe(404);
    expect(insertVote).not.toHaveBeenCalled();
  });

  // The vote must belong to the actual signed-in user.
  it("creates a vote using the session user", async () => {
    const res = await request(app)
      .post(`/votes/${id}`)
      .send({ userId: "fake-user" });

    expect(res.status).toBe(201);

    expect(insertVote).toHaveBeenCalledWith({
      issueId: id,
      userId: "u1",
      createdAt: expect.any(Date),
    });
  });

  it("returns 409 when MongoDB rejects a duplicate vote", async () => {
    insertVote.mockRejectedValue(
      new MongoServerError({
        message: "Duplicate vote",
        code: 11000,
      }),
    );

    const res = await request(app).post(`/votes/${id}`);

    expect(res.status).toBe(409);
    expect(res.body.error).toContain("already voted");
  });
});

describe("DELETE /votes/:id", () => {
  it("removes only the signed-in user's vote", async () => {
    const res = await request(app)
      .delete(`/votes/${id}`)
      .send({ userId: "u2" });

    expect(res.status).toBe(200);

    expect(deleteVote).toHaveBeenCalledWith({
      issueId: id,
      userId: "u1",
    });
  });

  it("returns 404 when there is no vote to remove", async () => {
    deleteVote.mockResolvedValue({ deletedCount: 0 });

    const res = await request(app).delete(`/votes/${id}`);

    expect(res.status).toBe(404);
  });

  it("returns 403 when removing a vote is not allowed", async () => {
    userHasPermission.mockResolvedValue({ success: false });

    const res = await request(app).delete(`/votes/${id}`);

    expect(res.status).toBe(403);
    expect(deleteVote).not.toHaveBeenCalled();
  });
});

describe("DELETE /votes/:id/users/:userId", () => {
  it("prevents a developer from removing another user's vote", async () => {
    const res = await request(app).delete(`/votes/${id}/users/u2`);

    expect(res.status).toBe(403);
    expect(deleteVote).not.toHaveBeenCalled();
  });

  it("allows a technical manager to remove another user's vote", async () => {
    getSession.mockResolvedValue(manager);
    userHasPermission.mockResolvedValue({ success: true });

    const res = await request(app).delete(`/votes/${id}/users/u2`);

    expect(res.status).toBe(200);

    expect(deleteVote).toHaveBeenCalledWith({
      issueId: id,
      userId: "u2",
    });
  });

  it("returns 404 if the targeted vote does not exist", async () => {
    getSession.mockResolvedValue(manager);
    userHasPermission.mockResolvedValue({ success: true });
    deleteVote.mockResolvedValue({ deletedCount: 0 });

    const res = await request(app).delete(`/votes/${id}/users/u2`);

    expect(res.status).toBe(404);
  });
});

describe("Vote cleanup when deleting issues", () => {
  it("removes votes belonging to a deleted issue", async () => {
    getSession.mockResolvedValue(manager);
    userHasPermission.mockResolvedValue({ success: true });

    const res = await request(app).delete(`/issues/${id}`);

    expect(res.status).toBe(204);

    expect(deleteManyVotes).toHaveBeenCalledWith({
      issueId: id,
    });
  });

  it("does not remove votes when the issue does not exist", async () => {
    getSession.mockResolvedValue(manager);
    userHasPermission.mockResolvedValue({ success: true });
    deleteIssue.mockResolvedValue({ deletedCount: 0 });

    const res = await request(app).delete(`/issues/${id}`);

    expect(res.status).toBe(404);
    expect(deleteManyVotes).not.toHaveBeenCalled();
  });
});
