import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb, rateLimits } from "@/db";
import { getServerEnv } from "@/lib/env";

export interface RateLimitCheckInput {
  scope: "intake" | "leads" | "reports";
  ip: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "127.0.0.1";
}

export function hashIpAddress(ip: string): string {
  const salt = getServerEnv().RATE_LIMIT_SALT ?? "tokentrim-default-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

/**
 * Postgres-backed fixed-window IP rate limiter using a single atomic upsert.
 */
export async function checkRateLimit({
  scope,
  ip,
  limit,
  windowSeconds,
}: RateLimitCheckInput): Promise<RateLimitCheckResult> {
  const key = `${scope}:${hashIpAddress(ip)}`;
  const now = new Date();
  const nextExpiry = new Date(now.getTime() + windowSeconds * 1000);
  const db = getDb();

  const [row] = await db
    .insert(rateLimits)
    .values({
      key,
      count: 1,
      expiresAt: nextExpiry,
    })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.expiresAt} <= NOW() THEN 1 ELSE ${rateLimits.count} + 1 END`,
        expiresAt: sql`CASE WHEN ${rateLimits.expiresAt} <= NOW() THEN ${nextExpiry} ELSE ${rateLimits.expiresAt} END`,
      },
    })
    .returning({
      count: rateLimits.count,
      expiresAt: rateLimits.expiresAt,
    });

  const count = row?.count ?? 1;
  const resetAt = row?.expiresAt ?? nextExpiry;
  const allowed = count <= limit;

  return {
    allowed,
    remaining: Math.max(0, limit - count),
    resetAt,
  };
}
