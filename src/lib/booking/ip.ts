import { createHash } from "node:crypto";
import { headers } from "next/headers";

export async function hashClientIp(): Promise<string | null> {
  const hdrs = await headers();
  // Netlify sets its own header; x-forwarded-for there may start with a value the
  // visitor sent, which would let them dodge the booking limits.
  const netlify = process.env.AGENDE_HOSTING === "netlify" ? hdrs.get("x-nf-client-connection-ip")?.trim() : null;
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = netlify || forwarded || hdrs.get("x-real-ip")?.trim() || null;
  if (!ip) {
    return null;
  }
  return createHash("sha256").update(ip).digest("hex");
}
