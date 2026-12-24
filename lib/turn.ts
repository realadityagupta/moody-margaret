import { z } from "zod";
import { chat, MODELS } from "./groq";
import { ASSESS_JSON, ASSESS_PROMPT, FEEDBACK_JSON, FEEDBACK_PROMPT, margaretPrompt, PET_NAME_NOTE, transcript } from "./prompts";
import { APPROACHES, approachesIn, FeedbackSchema, hasClearDistress, MAX_CHARS, moodFrom, realPraise, realQuote, type Feedback, type Line, type TurnRequest, type TurnResponse, usedPetName } from "./session";

const Assessment = z.object({ approach: z.enum(APPROACHES), distress: z.enum(["none", "unsure", "genuine"]) });

export async function assess(req: Pick<TurnRequest, "history" | "text" | "wordsPerMinute" | "interrupted">) {
  const raw = await chat({
    model: MODELS.assess,
    temperature: 0,
    maxTokens: 600,
    schema: { name: "assessment", schema: ASSESS_JSON },
    messages: [
      { role: "system", content: ASSESS_PROMPT },
      {
        role: "user",
        content: `<earlier>\n${transcript(req.history.slice(-8))}\n</earlier>\n<latest>\nStudent: ${req.text}\n</latest>\nSpeaking pace: ${req.wordsPerMinute ? `${req.wordsPerMinute} words per minute` : "unknown"}\nInterrupted Margaret: ${req.interrupted ? "yes" : "no"}`,
      },
    ],
  });
  return Assessment.parse(JSON.parse(raw));
}

export async function takeTurn(req: TurnRequest): Promise<TurnResponse> {
  if (hasClearDistress(req.text)) return { kind: "stop" };

  // If this call fails the whole turn fails. Margaret never answers a line that wasn't checked for distress.
  const { approach, distress } = await assess(req);
  if (distress === "genuine") return { kind: "stop" };
  if (distress === "unsure" && !req.justCheckedIn) return { kind: "check" };

  const mood = moodFrom([...approachesIn(req.history), approach]);
  const text = await chat({
    model: MODELS.speak,
    temperature: 0.7,
    maxTokens: 700,
    messages: [
      { role: "system", content: margaretPrompt(mood, approach, req.interrupted) },
      ...req.history.map((l) => ({ role: l.role === "margaret" ? ("assistant" as const) : ("user" as const), content: l.text })),
      { role: "user", content: req.text },
    ],
  });
  // Drop stage directions such as *sighs* so they aren't read aloud.
  const spoken = text.replace(/\*[^*]*\*|\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_CHARS);
  return { kind: "reply", approach, mood, text: spoken || "Hm? Sorry, dear. Say that again?" };
}

export async function giveFeedback(history: Line[]): Promise<Feedback> {
  const raw = await chat({
    model: MODELS.speak,
    temperature: 0.2,
    maxTokens: 1500,
    schema: { name: "feedback", schema: FEEDBACK_JSON },
    messages: [
      { role: "system", content: FEEDBACK_PROMPT + (usedPetName(history) ? PET_NAME_NOTE : "") },
      { role: "user", content: `<transcript>\n${transcript(history, true)}\n</transcript>` },
    ],
  });
  const f = FeedbackSchema.parse(JSON.parse(raw));
  for (const area of [f.communication, f.consent, f.dignity]) {
    area.quote = realQuote(area.quote, history);
    area.well = realPraise(area.well, history);
  }
  return f;
}
