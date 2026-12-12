import { currentUser, clerkClient } from "@clerk/nextjs/server";
import { User as ClerkUser } from "@clerk/nextjs/server";
import { executeQuery, withTransaction } from "./database/connection";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { seedStarterRecipes } from "./database/recipes";
import { syncRecipesToRag } from "./rag/sync";
import { User, STARTER_RECIPE_IDS } from "@/types/types";
import { headers } from "next/headers";
import { createHmac } from "crypto";

export class UnauthenticatedError extends Error {
  constructor(message = "Not authenticated") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function isAdmin(user: Pick<User, "role" | "is_deleted"> | null): boolean {
  return !!user && user.role === "admin" && !user.is_deleted;
}

interface UserRow extends RowDataPacket {
  user_id: number;
  user_name: string;
  email: string;
  profile_pic_url: string | null;
  plan_tier: string;
  is_deleted: number;
  role: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
}

function verifyMobileToken(token: string): number | null {
  try {
    const [header, body, signature] = token.split(".");
    const secret = process.env.CLERK_SECRET_KEY!;
    const expectedSig = createHmac("sha256", secret)
      .update(`${header}.${body}`)
      .digest("base64url");
    if (signature !== expectedSig) return null;

    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload.sub as number;
  } catch {
    return null;
  }
}

export async function getAuthenticatedUserId(): Promise<number> {
  // Check for mobile Bearer token first
  const headersList = await headers();
  const authHeader = headersList.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    const userId = verifyMobileToken(token);
    if (userId) return userId;
  }

  // Fall back to Clerk session auth
  const user = await currentUser();
  if (!user) {
    throw new UnauthenticatedError();
  }

  // Fast path: ID already in metadata
  const dbUserId = user.publicMetadata?.dbUserId as number | undefined;
  if (dbUserId) {
    return dbUserId;
  }

  // Slow path (first time): Create/find user and store ID in metadata
  return await createUserAndSyncMetadata(user);
}

/**
 * Returns the authenticated userId, or null if the request is anonymous.
 * Use this for endpoints that work for both signed-in and signed-out users
 * (e.g. /api/explore-recipes), where auth is used only for personalization.
 */
export async function getOptionalAuthenticatedUserId(): Promise<number | null> {
  try {
    return await getAuthenticatedUserId();
  } catch (error) {
    if (error instanceof UnauthenticatedError) return null;
    throw error;
  }
}

/**
 * Get full user record with plan and Stripe info
 * Use this when you need more than just the userId
 */
export async function getAuthenticatedUser(): Promise<User | null> {
  const userId = await getAuthenticatedUserId();
  return await getUserById(userId);
}

/**
 * Returns the authenticated user if they are an admin (ltc_users.role = 'admin').
 * Throws UnauthenticatedError (→ 401) when signed out and ForbiddenError
 * (→ 403) for any other user. Use for admin-only routes and pages.
 */
export async function requireAdmin(): Promise<User> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new UnauthenticatedError();
  }
  if (!isAdmin(user)) {
    throw new ForbiddenError();
  }
  return user;
}

/**
 * Get user by database ID
 */
export async function getUserById(userId: number): Promise<User | null> {
  const users = await executeQuery<UserRow[]>(
    `SELECT user_id, user_name, email, profile_pic_url, plan_tier,
            is_deleted, role, stripe_customer_id, stripe_subscription_id
     FROM ltc_users WHERE user_id = ? LIMIT 1`,
    [userId],
  );

  if (users.length === 0) {
    return null;
  }

  const user = users[0];
  return {
    user_id: user.user_id,
    user_name: user.user_name,
    email: user.email,
    profile_pic_url: user.profile_pic_url || "",
    plan_tier: user.plan_tier || "free",
    is_deleted: user.is_deleted,
    role: user.role,
    stripe_customer_id: user.stripe_customer_id,
    stripe_subscription_id: user.stripe_subscription_id,
  };
}

/**
 * Creates user if needed and syncs dbUserId to Clerk metadata
 * Called on first authenticated request when metadata is empty
 */
async function createUserAndSyncMetadata(
  clerkUser: ClerkUser,
): Promise<number> {
  const email = clerkUser.emailAddresses[0]?.emailAddress;
  const userName =
    clerkUser.username || clerkUser.firstName || email?.split("@")[0] || "User";
  const profilePicUrl = clerkUser.imageUrl || null;

  if (!email) {
    throw new Error("User email not found");
  }

  // Use INSERT IGNORE to handle race conditions - if user already exists, it's a no-op
  const insertResult = await executeQuery<ResultSetHeader>(
    `INSERT IGNORE INTO ltc_users (user_name, email, plan_tier, profile_pic_url)
     VALUES (?, ?, ?, ?)`,
    [userName, email, "free", profilePicUrl],
  );

  // affectedRows === 1 means we just created the row; 0 means it already existed.
  // This is what keeps starter recipes a one-time, first-signup-only event.
  const isNewUser = insertResult.affectedRows === 1;

  // Update profile pic if user already exists (in case they changed it in Clerk)
  if (profilePicUrl) {
    await executeQuery<ResultSetHeader>(
      `UPDATE ltc_users SET profile_pic_url = ? WHERE email = ? AND (profile_pic_url IS NULL OR profile_pic_url != ?)`,
      [profilePicUrl, email, profilePicUrl],
    );
  }

  // Now fetch the user_id (whether just created or already existed)
  const users = await executeQuery<RowDataPacket[]>(
    "SELECT user_id FROM ltc_users WHERE email = ? LIMIT 1",
    [email],
  );

  if (users.length === 0) {
    throw new Error("Failed to create or find user");
  }

  const userId = users[0].user_id;

  if (isNewUser) {
    const seeded = await seedStarterRecipes(userId);
    console.log(
      `✅ Seeded ${seeded.length}/${STARTER_RECIPE_IDS.length} starter recipes for user ${userId}`,
    );
    // Sync seeded recipes into the RAG knowledge base (fire-and-forget — must
    // never block signup).
    void syncRecipesToRag(userId, seeded).catch((e) =>
      console.error("[rag] sync failed after seeding starter recipes", e),
    );
  }

  // Store in Clerk metadata for future requests (no DB query needed next time)
  const client = await clerkClient();
  await client.users.updateUserMetadata(clerkUser.id, {
    publicMetadata: { dbUserId: userId },
  });

  return userId;
}
