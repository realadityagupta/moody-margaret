import { errorResponse, transcribe } from "@/lib/groq";
import { rateLimited } from "@/lib/rate-limit";

const MAX_BYTES = 4_000_000; // About a minute of audio, and under Vercel's 4.5 MB request limit.

export async function POST(request: Request) {
  const limited = rateLimited(request);
  if (limited) return limited;
  const audio = (await request.formData().catch(() => null))?.get("audio");
  if (!(audio instanceof File) || audio.size === 0) return Response.json({ error: "No recording was received." }, { status: 400 });
  if (audio.size > MAX_BYTES) return Response.json({ error: "That recording is too long. Keep it under a minute." }, { status: 413 });
  try {
    return Response.json({ text: await transcribe(audio) });
  } catch (e) {
    return errorResponse(e);
  }
}
