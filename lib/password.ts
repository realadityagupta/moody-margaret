import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Checks a browser sign-in (HTTP Basic). Any username is accepted; only the password matters. */
export function passwordMatches(authorization: string | null, password: string): boolean {
  const encoded = /^Basic (\S+)$/i.exec(authorization ?? "")?.[1];
  if (!encoded || !password) return false;
  const login = Buffer.from(encoded, "base64").toString("utf8");
  const colon = login.indexOf(":");
  return colon >= 0 && timingSafeEqual(digest(login.slice(colon + 1)), digest(password));
}
