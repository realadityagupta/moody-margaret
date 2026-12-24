import { errorResponse } from "@/lib/groq";
import { rateLimited } from "@/lib/rate-limit";
import { approachesIn, MAX_TURNS, TurnRequest } from "@/lib/session";
import { takeTurn } from "@/lib/turn";

export async function POST(request: Request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const body = TurnRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "That message couldn't be read. Keep it under a minute and try again." }, { status: 400 });
  if (approachesIn(body.data.history).length >= MAX_TURNS) return Response.json({ error: "This visit has reached its limit. Finish it to see your feedback." }, { status: 400 });
  try {
    return Response.json(await takeTurn(body.data));
  } catch (e) {
    return errorResponse(e);
  }
}
