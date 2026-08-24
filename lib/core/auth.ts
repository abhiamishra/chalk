export const SESSION_COOKIE = "chalk_session";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

// Session tokens are stateless: "v1.<userId>.<expiresEpochSeconds>.<hmac>",
// signed with APP_TOKEN via Web Crypto so both the edge proxy and Node route
// handlers can verify them without a DB round trip.

const encoder = new TextEncoder();

async function hmacSign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  // base64url by hand — Buffer isn't guaranteed in the edge runtime.
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createSessionToken(userId: number, secret: string): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `v1.${userId}.${expires}`;
  return `${payload}.${await hmacSign(payload, secret)}`;
}

/** Returns the userId the token was issued for, or null if invalid/expired. */
export async function verifySessionToken(token: string, secret: string): Promise<number | null> {
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  const [version, userIdPart, expiresPart, signature] = parts;

  const userId = Number(userIdPart);
  const expires = Number(expiresPart);
  if (!Number.isInteger(userId) || userId <= 0 || !Number.isInteger(expires)) return null;
  if (expires < Math.floor(Date.now() / 1000)) return null;

  const expected = await hmacSign(`${version}.${userIdPart}.${expiresPart}`, secret);
  return constantTimeEqual(signature, expected) ? userId : null;
}

/** Constant-time string comparison — avoids leaking the signature via timing. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
