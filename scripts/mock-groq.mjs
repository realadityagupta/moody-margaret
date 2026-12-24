// Pretend Groq server for working on the UI without a key. Its answers are canned: it is NOT a test of how the AI behaves.
import { createServer } from "node:http";

const say = (res, content) => res.end(JSON.stringify({ choices: [{ message: { content } }] }));
createServer(async (req, res) => {
  if (req.method !== "POST") return res.end("Mock Groq is running");
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString();
  res.setHeader("Content-Type", "application/json");
  if (req.url.endsWith("/audio/transcriptions")) return res.end(JSON.stringify({ text: "Hello Margaret, my name is Aditya. How are you feeling today?" }));

  const body = JSON.parse(raw);
  const last = body.messages.at(-1).content;
  const schema = body.response_format?.json_schema.name;
  if (schema === "assessment") {
    const line = last.split("<latest>")[1];
    const approach = /you have to|right now|no choice/i.test(line) ? "forceful" : /hurry|busy|quick/i.test(line) ? "rushed" : /would you|okay|take your time|feel/i.test(line) ? "patient" : "neutral";
    const distress = /my nan died/i.test(line) ? "genuine" : /i feel shaky/i.test(line) ? "unsure" : "none";
    return say(res, JSON.stringify({ approach, distress }));
  }
  if (schema === "feedback") {
    const area = (quote) => ({ well: "You asked how Margaret was feeling.", improve: "Offer a choice, such as “now, or after your tea?”", quote });
    return say(res, JSON.stringify({ summary: "Sample feedback from the mock server.", communication: area("this quote was invented"), consent: area("would you like"), dignity: area(""), nextTime: "Ask what worries Margaret about the shower." }));
  }
  const mood = /How you feel now: (.*?)\./.exec(body.messages[0].content)[1];
  say(res, `*sighs* (Mock reply.) ${mood}. I have heard ${body.messages.filter((m) => m.role === "user").length} things from you.`);
}).listen(4010, () => console.log("Mock Groq on http://localhost:4010"));
