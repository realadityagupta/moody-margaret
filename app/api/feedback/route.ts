import { z } from "zod";
import { errorResponse } from "@/lib/groq";
import { rateLimited } from "@/lib/rate-limit";
import { approachesIn, HistorySchema } from "@/lib/session";
import { giveFeedback } from "@/lib/turn";

export async function POST(request: Request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const body = z.object({ history: HistorySchema }).safeParse(await request.json().catch(() => null));
  if (!body.success || approachesIn(body.data.history).length === 0) return Response.json({ error: "There's no conversation to review yet." }, { status: 400 });
  try {
    return Response.json(await giveFeedback(body.data.history));
  } catch (e) {
    return errorResponse(e);
  }
}
