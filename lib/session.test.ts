import { describe, expect, it } from "vitest";
import { hasClearDistress, journeySummary, moments, moodFrom, realPraise, realQuote, speakingPace, trustFrom, usedPetName, type Line } from "./session";

describe("mood", () => {
  it("starts guarded and needs several patient turns before she is willing", () => {
    expect(moodFrom([])).toBe("wary");
    expect(moodFrom(["patient"])).toBe("wary");
    expect(moodFrom(["patient", "patient"])).toBe("warming");
    expect(moodFrom(["patient", "patient", "patient", "patient"])).toBe("willing");
  });
  it("turns upset at once when forced, even after trust was built", () => {
    expect(moodFrom(["patient", "patient", "patient", "patient", "forceful"])).toBe("upset");
  });
  it("remembers force: one kind line afterwards doesn't undo it", () => {
    expect(moodFrom(["forceful", "patient"])).toBe("upset");
  });
  it("rushing lowers trust, and trust stays between 0 and 100", () => {
    expect(moodFrom(["rushed"])).toBe("upset");
    expect(trustFrom(Array(9).fill("forceful"))).toBe(0);
    expect(trustFrom(Array(20).fill("patient"))).toBe(100);
  });
  it("small talk alone never makes her willing within a short visit", () => {
    expect(moodFrom(Array(10).fill("neutral"))).toBe("warming");
  });
});

describe("distress safety net", () => {
  it.each(["I can’t do this anymore", "I'm having a panic attack", "Please stop the simulation", "I want to hurt myself", "I need my trainer"])("stops on: %s", (t) => expect(hasClearDistress(t)).toBe(true));
  it.each(["Are you hurt, Margaret?", "I can't imagine how cold it gets", "Shall we stop for a cup of tea?", "Did you hurt yourself when you slipped?"])("stays in role on: %s", (t) => expect(hasClearDistress(t)).toBe(false));
});

describe("pace", () => {
  it("measures words per minute", () => expect(speakingPace("one two three four five six seven eight nine ten", 3)).toBe(200));
  it("ignores very short clips", () => expect(speakingPace("Hello Margaret", 0.8)).toBeNull());
});

describe("feedback quotes", () => {
  const h: Line[] = [
    { role: "margaret", text: "No thank you, dear." },
    { role: "student", text: "That's okay, Margaret. Would you like a warm towel first?", approach: "patient" },
  ];
  it("keeps words the student said, ignoring punctuation and case", () => expect(realQuote("would you like a warm towel first", h)).toBe("would you like a warm towel first"));
  it("drops invented quotes and Margaret's own words", () => {
    expect(realQuote("I will respect your choice", h)).toBe("");
    expect(realQuote("No thank you, dear", h)).toBe("");
  });
});

describe("looking back", () => {
  const student = (text: string, approach: "patient" | "forceful"): Line => ({ role: "student", text, approach });
  const margaret = (text: string): Line => ({ role: "margaret", text });

  it("pairs each thing the student said with her reply and how she felt", () => {
    const list = moments([margaret("Hello?"), student("May I sit?", "patient"), margaret("Yes."), student("Get up.", "forceful"), margaret("No!")]);
    expect(list.map((m) => [m.said?.text, m.reply, m.mood])).toEqual([[undefined, "Hello?", "wary"], ["May I sit?", "Yes.", "wary"], ["Get up.", "No!", "upset"]]);
    expect(list[1].said!.change).toBeGreaterThan(0);
    expect(list[2].said!.change).toBeLessThan(0);
  });
  it("shows force as a drop even after lots of trust", () => {
    const list = moments([...Array(6).fill(student("Take your time.", "patient")), student("Get up.", "forceful")]);
    expect(list.at(-1)!.comfort).toBeLessThanOrEqual(20);
  });
  it("sums up the visit and points to the moment that hurt most", () => {
    const neutral: Line = { role: "student", text: "Hello.", approach: "neutral" };
    const rushed: Line = { role: "student", text: "Quick!", approach: "rushed" };
    expect(journeySummary(moments([neutral]))).toMatch(/still unsure.*Asking what she wants/);
    expect(journeySummary(moments([student("May I sit?", "patient"), student("Take your time.", "patient")]))).toMatch(/more relaxed.*patient/);
    expect(journeySummary(moments([rushed, student("Get up.", "forceful"), rushed]))).toMatch(/upset.*Moment 2 /);
  });
  it("notices pet names from the student but not from Margaret", () => {
    expect(usedPetName([margaret("Hello, dear."), student("Hello Margaret.", "patient")])).toBe(false);
    expect(usedPetName([student("Come on, sweetie.", "forceful")])).toBe(true);
  });
  it("treats placeholder praise as empty but keeps real praise", () => {
    for (const t of ["None", "none.", "N/A", "", " Nothing. "]) expect(realPraise(t)).toBe("");
    const said = [student("Hello Margaret, how are you?", "patient")];
    expect(realPraise("Hello Margaret, how are you?", said)).toBe("");
    expect(realPraise("You asked how she was.", said)).toBe("You asked how she was.");
    expect(realPraise("Nothing was forced on her.")).toBe("Nothing was forced on her.");
  });
});
