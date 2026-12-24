import { NextResponse, type NextRequest } from "next/server";
import { passwordMatches } from "@/lib/password";

/** Asks for SITE_PASSWORD before anything is served. There's no matcher, so this covers every page, file and API route. */
export function proxy(request: NextRequest) {
  // Browsers resend the password automatically, so stop other websites from using a visitor's sign-in.
  const from = request.headers.get("sec-fetch-site");
  if (request.method !== "GET" && request.method !== "HEAD" && (from === "cross-site" || from === "same-site")) return new NextResponse("Requests from other websites aren't allowed.", { status: 403 });

  const password = process.env.SITE_PASSWORD;
  if (!password) {
    if (process.env.NODE_ENV === "development") return NextResponse.next();
    // Stay closed if it was forgotten, rather than quietly going public.
    return new NextResponse("This site isn't set up yet: SITE_PASSWORD is missing.", { status: 503 });
  }
  if (passwordMatches(request.headers.get("authorization"), password)) return NextResponse.next();
  return new NextResponse("Password required.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Moody Margaret", charset="UTF-8"', "Cache-Control": "no-store" } });
}
