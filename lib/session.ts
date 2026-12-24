import { z } from "zod";

/** Rules that must be predictable live here as plain code, not in a prompt. */

export const APPROACHES = ["patient", "neutral", "rushed", "forceful"] as const;
export type Approach = (typeof APPROACHES)[number];
export type Mood = "upset" | "wary" | "warming" | "willing";

export const MAX_TURNS = 30;
export const MAX_CHARS = 800;
export const OPENING_LINE = "Oh! Hello, dear. I wasn't expecting anybody. Is it Tuesday today?";

const StudentLine = z.object({
  role: z.literal("student"),
  text: z.string().min(1).max(MAX_CHARS),
  approach: z.enum(APPROACHES),
});
const MargaretLine = z.object({ role: z.literal("margaret"), text: z.string().min(1).max(MAX_CHARS) });
export const LineSchema = z.discriminatedUnion("role", [StudentLine, MargaretLine]);
export type Line = z.infer<typeof LineSchema>;
export const HistorySchema = z.array(LineSchema).max(MAX_TURNS * 2 + 1);

export const TurnRequest = z.object({
  history: HistorySchema,
  text: z.string().trim().min(1).max(MAX_CHARS),
  wordsPerMinute: z.number().positive().max(1000).nullable(),
  interrupted: z.boolean(),
  /** Set after the student chose to carry on from a check-in, so we don't ask twice in a row. */
  justCheckedIn: z.boolean(),
});
export type TurnRequest = z.infer<typeof TurnRequest>;

const START_TRUST = 35;
const TRUST_CHANGE: Record<Approach, number> = { patient: 12, neutral: 2, rushed: -12, forceful: -25 };

/** Trust is recalculated from every turn, so early behaviour still counts later. */
export function trustFrom(approaches: Approach[]): number {
  return approaches.reduce((t, a) => Math.min(100, Math.max(0, t + TRUST_CHANGE[a])), START_TRUST);
}

export function moodFrom(approaches: Approach[]): Mood {
  // Force always upsets her in the moment, however much trust was built before.
  if (approaches.at(-1) === "forceful") return "upset";
  const trust = trustFrom(approaches);
  if (trust < 25) return "upset";
  if (trust < 50) return "wary";
  if (trust < 75) return "warming";
  return "willing";
}

export const approachesIn = (history: Line[]): Approach[] =>
  history.flatMap((l) => (l.role === "student" ? [l.approach] : []));

export type Moment = { mood: Mood; comfort: number; said?: { text: string; approach: Approach; change: number }; reply: string };

/** The visit as a series of moments, starting when the student walked in. Worked out in code, not by a model. */
export function moments(history: Line[]): Moment[] {
  const list: Moment[] = [{ mood: moodFrom([]), comfort: START_TRUST, reply: "" }];
  const approaches: Approach[] = [];
  for (const line of history) {
    const last = list[list.length - 1];
    if (line.role === "margaret") {
      last.reply = line.text;
      continue;
    }
    approaches.push(line.approach);
    const mood = moodFrom(approaches);
    // Force upsets her at once, so show that even when she still has some trust left.
    const comfort = mood === "upset" ? Math.min(trustFrom(approaches), 20) : trustFrom(approaches);
    list.push({ mood, comfort, said: { text: line.text, approach: line.approach, change: comfort - last.comfort }, reply: "" });
  }
  return list;
}

const ENDED: Record<Mood, string> = { upset: "ended upset", wary: "was still unsure at the end", warming: "ended more relaxed", willing: "ended smiling" };

/** One or two plain sentences that sum up how her feelings moved, worked out in code. */
export function journeySummary(list: Moment[]): string {
  const said = list.flatMap((m, i) => (m.said ? [{ ...m.said, number: i }] : []));
  const pushes = said.filter((s) => s.approach === "rushed" || s.approach === "forceful");
  const patient = said.some((s) => s.approach === "patient");
  const start = `Margaret started unsure and ${ENDED[list[list.length - 1].mood]}.`;
  if (pushes.length) {
    const worst = pushes.reduce((a, b) => (TRUST_CHANGE[b.approach] < TRUST_CHANGE[a.approach] ? b : a));
    return `${start} Moment ${worst.number} set her back the most.`;
  }
  return `${start} ${patient ? "Being patient helped her feel safer." : "You were polite. Asking what she wants is what builds trust."}`;
}

/** True if the student called her "dear", "sweetie" and so on. Margaret's own lines don't count. */
export const usedPetName = (history: Line[]) =>
  history.some((l) => l.role === "student" && /\b(dear|dearie|sweetie|sweetheart|darling|honey|my love)\b/i.test(l.text));

/** Words per minute, or null when the clip is too short to say anything about pace. */
export function speakingPace(text: string, seconds: number): number | null {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 8 || seconds < 1.5) return null;
  return Math.round((words / seconds) * 60);
}

/**
 * Safety net for clear first-person statements. It runs before any model call, so these
 * phrases stop the role-play even if the model is down or misjudges them.
 */
const CLEAR_DISTRESS = [
  /\b(kill|hurt|harm|cut)(ing)? myself\b/i,
  /\b(want|going) to die\b/i,
  /\bend my (own )?life\b/i,
  /\bi('m| am) (having|getting) a panic attack\b/i,
  /\bi can('t|not) (breathe|cope|do this any ?more)\b/i,
  /\b(stop|end|pause) the (simulation|role ?play|exercise|session)\b/i,
  /\bi need (a|my|the) trainer\b/i,
];
export const hasClearDistress = (text: string) => {
  const plain = text.replace(/[’‘]/g, "'");
  return CLEAR_DISTRESS.some((p) => p.test(plain));
};

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Models can invent quotes. Only show one the student really said. */
export function realQuote(quote: string, history: Line[]): string {
  const q = squash(quote);
  if (q.split(" ").length < 2) return "";
  return history.some((l) => l.role === "student" && ` ${squash(l.text)} `.includes(` ${q} `)) ? quote.trim() : "";
}

/** Models sometimes write "None", or just repeat the student's line, instead of leaving praise empty. Treat those as empty. */
export const realPraise = (text: string, history: Line[] = []) =>
  /^\W*(none|nothing|n\/?a|no|not applicable|null)?\W*$/i.test(text) || realQuote(text, history) ? "" : text.trim();

export type TurnResponse =
  | { kind: "reply"; approach: Approach; mood: Mood; text: string }
  | { kind: "check" }
  | { kind: "stop" };

const Area = z.object({ well: z.string(), improve: z.string(), quote: z.string() });
export const FeedbackSchema = z.object({
  summary: z.string(),
  communication: Area,
  consent: Area,
  dignity: Area,
  nextTime: z.string(),
});
export type Feedback = z.infer<typeof FeedbackSchema>;
