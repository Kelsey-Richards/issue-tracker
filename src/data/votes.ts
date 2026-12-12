import type { ObjectId } from "mongodb";

// Defines a vote placed by a user on an issue.
export interface Vote {
  issueId: ObjectId;
  userId: string;
  createdAt: Date;
}
