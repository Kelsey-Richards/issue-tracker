// Student Name: Kelsey Richards
// Date: 9/25/2026

// function to connect to the MongoDB database and return the database instance
import { Db, MongoClient } from "mongodb";
import { Issue } from "./data/issues.js";
import { Vote } from "./data/votes.js";

let db: Db;

export async function getDb(): Promise<Db> {
  if (db) return db; // Reuse the existing database connection
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not defined");
  }

  const client = new MongoClient(uri);

  await client.connect();

  db = client.db("issueTracker");

  // Creates an index for filtering by status and sorting by date
  await db.collection("issues").createIndex({ status: 1, createdOn: -1 });

  // Prevents a user from voting on the same issue more than once.
  await db
    .collection("votes")
    .createIndex({ issueId: 1, userId: 1 }, { unique: true });

  return db;
}

export function getIssuesCollection() {
  return db.collection<Issue>("issues");
}

// Returns the collection that stores issue votes.
export function getVotesCollection() {
  return db.collection<Vote>("votes");
}
