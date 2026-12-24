/** Small Groq client. Used on the server only, so the key never reaches the browser. */

export const MODELS = {
  hear: "whisper-large-v3-turbo",
  assess: "openai/gpt-oss-20b",
  speak: "openai/gpt-oss-120b",
} as const;

export class GroqError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(path: string, init: () => RequestInit): Promise<Response> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new GroqError("GROQ_API_KEY is not set. Copy .env.example to .env.local and add your key.", 500);
  const base = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";

  for (let attempt = 0; ; attempt++) {
    let failure: GroqError;
    let waitMs = 600;
    try {
      const options = init();
      const res = await fetch(base + path, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return res;
      console.error("Groq error", path, res.status, (await res.text()).slice(0, 300));
      failure = new GroqError(res.status === 429 ? "The free usage limit was reached. Wait a minute and try again." : "The AI service returned an error. Please try again.", res.status);
      if (res.status !== 429 && res.status < 500) throw failure;
      waitMs = Number(res.headers.get("retry-after") ?? 0.6) * 1000;
    } catch (e) {
      if (e instanceof GroqError) throw e;
      console.error("Groq request failed", path, e);
      failure = new GroqError("Couldn't reach the AI service. Please try again.", 503);
    }
    // One retry, and only if the wait is short enough for a live conversation.
    if (attempt > 0 || waitMs > 5000) throw failure;
    await sleep(waitMs);
  }
}

type Message = { role: "system" | "user" | "assistant"; content: string };

export async function chat(opts: { model: string; messages: Message[]; maxTokens: number; temperature: number; schema?: { name: string; schema: object } }): Promise<string> {
  const res = await call("/chat/completions", () => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      max_completion_tokens: opts.maxTokens,
      temperature: opts.temperature,
      reasoning_effort: "low",
      ...(opts.schema && { response_format: { type: "json_schema", json_schema: { ...opts.schema, strict: true } } }),
    }),
  }));
  const text = (await res.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new GroqError("The AI service sent an empty answer. Please try again.", 502);
  return text;
}

export async function transcribe(audio: File): Promise<string> {
  const res = await call("/audio/transcriptions", () => {
    const body = new FormData();
    body.append("file", audio, audio.name);
    body.append("model", MODELS.hear);
    body.append("language", "en");
    body.append("temperature", "0");
    body.append("response_format", "verbose_json");
    return { method: "POST", body };
  });
  const data = (await res.json()) as { text?: string; segments?: { text: string; no_speech_prob?: number }[] };
  // Whisper can invent words such as "Thank you" when it hears silence, so drop those segments.
  if (data.segments?.length) return data.segments.filter((s) => (s.no_speech_prob ?? 0) < 0.6).map((s) => s.text).join("").trim();
  return data.text?.trim() ?? "";
}

export function errorResponse(e: unknown): Response {
  if (e instanceof GroqError) return Response.json({ error: e.message }, { status: e.status === 429 ? 429 : 502 });
  console.error(e);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
