import { ObjectId } from "mongodb";
import { getDb } from "./db.js";

// Look up a user's current role in MongoDB
export async function getUserRole(userId: string): Promise<string | undefined> {
  let id: ObjectId;

  try {
    id = new ObjectId(userId);
  } catch {
    return undefined;
  }

  const db = await getDb();
  const user = await db.collection("user").findOne({ _id: id });

  return user ? (user.role ?? "none") : undefined;
}

// Look up a voter's name in MongoDB.
export async function getUserName(userId: string): Promise<string> {
  if (!ObjectId.isValid(userId)) {
    return "Unknown user";
  }

  const db = await getDb();
  const user = await db.collection("user").findOne({
    _id: new ObjectId(userId),
  });

  return user?.name ?? "Unknown user";
}
