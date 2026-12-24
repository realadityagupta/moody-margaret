"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { approachesIn, MAX_CHARS, MAX_TURNS, moodFrom, OPENING_LINE, speakingPace, type Feedback, type Line, type TurnResponse } from "@/lib/session";
import { Dots, Icon, Logo, type IconName } from "./icons";
import { MargaretPortrait, MOOD_LABEL } from "./margaret-portrait";
import { Review } from "./review";
import { speak, startRecording, stopSpeaking, type Recording } from "./voice";

type Phase = "intro" | "visit" | "check" | "stop" | "ended" | "feedback";
type Status = "idle" | "listening" | "thinking" | "speaking";
type Said = { text: string; wordsPerMinute: number | null; interrupted: boolean };

const CHECK_TEXT = "I'm stepping out of the role-play for a moment. I'm the practice tool, not Margaret. Are you feeling okay?";
const STOP_TEXT = "I've stopped the role-play. I'm the practice tool, not Margaret. It sounds like this may be hard for you right now, and that's okay. Please talk to your trainer now. You don't have to finish this.";
const MAX_SECONDS = 60;
const NOTHING_HEARD = "I didn't hear any words. Check your microphone and try again.";

/** Changes screen so that Margaret glides to her new place. Browsers without view transitions just switch. */
function glide(update: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();
  document.startViewTransition(() => flushSync(update)).ready.catch(() => {}); // Rejects harmlessly if skipped.
}

async function post<T>(url: string, body: FormData | object): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, { method: "POST", ...(isForm ? { body } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) }).catch(() => null);
  if (!res) throw new Error("No connection. Check your internet and try again.");
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

const STEPS: { icon: IconName; label: string }[] = [{ icon: "door", label: "Meet" }, { icon: "chat", label: "Talk" }, { icon: "leaf", label: "Reflect" }];

/** The same header on every screen, showing where you are in the visit. */
function Header({ step }: { step: number }) {
  return (
    <header>
      <span className="brand"><Logo />Moody Margaret</span>
      <ol className="steps" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s.label} className={i < step ? "past" : ""} aria-current={i === step ? "step" : undefined}><Icon name={i < step ? "done" : s.icon} /><span>{s.label}</span></li>)}
      </ol>
    </header>
  );
}

/** Live bars and time left, so the student can see they're being heard. */
function MicMeter({ level }: { level: () => number }) {
  const bars = useRef<HTMLSpanElement>(null);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const began = performance.now();
    const id = setInterval(() => {
      bars.current?.style.setProperty("--level", Math.min(1, level() * 6).toFixed(2));
      setSeconds(Math.floor((performance.now() - began) / 1000));
    }, 60);
    return () => clearInterval(id);
  }, [level]);
  const left = Math.max(0, MAX_SECONDS - seconds);
  return <span className="meter"><span className="bars" ref={bars} aria-hidden="true"><i /><i /><i /><i /><i /></span>{left <= 15 ? `${left} seconds left` : "I'm listening. Take your time."}</span>;
}

export default function Page() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [status, setStatus] = useState<Status>("idle");
  const [history, setHistory] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [atDoor, setAtDoor] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState("");
  const [held, setHeld] = useState<Said | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const recording = useRef<Recording | null>(null);
  const interrupted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lines = useRef<HTMLDivElement>(null);
  const micLevel = useCallback(() => recording.current?.level() ?? 0, []);

  const turns = approachesIn(history).length;
  const mood = moodFrom(approachesIn(history));
  const lastMargaret = history.findLast((l) => l.role === "margaret")?.text ?? "";

  useEffect(() => {
    lines.current?.scrollTo({ top: lines.current.scrollHeight });
  }, [history, pending]);
  useEffect(() => {
    // The braces matter: some browsers return a Promise here, and an effect may only return a clean-up function.
    window.scrollTo(0, 0);
  }, [phase]);
  useEffect(() => () => { clearTimeout(timer.current); recording.current?.cancel(); stopSpeaking(); }, []);

  const say = (text: string, who: "margaret" | "guide" = "margaret") => {
    setStatus("speaking");
    // Only go back to idle if nothing else (such as a new recording) has started since.
    speak(text, who, () => setStatus((s) => (s === "speaking" ? "idle" : s)));
  };

  function begin() {
    glide(() => {
      setHistory([{ role: "margaret", text: OPENING_LINE }]);
      setFeedback(null);
      setHeld(null);
      setError("");
      setAtDoor(false);
      setPhase("visit");
    });
    say(OPENING_LINE);
  }

  async function send(said: Said, justCheckedIn = false) {
    setError("");
    setStatus("thinking");
    setPending(said.text);
    try {
      const res = await post<TurnResponse>("/api/turn", { history, ...said, justCheckedIn });
      setPending("");
      if (res.kind === "reply") {
        setHeld(null);
        setHistory([...history, { role: "student", text: said.text, approach: res.approach }, { role: "margaret", text: res.text }]);
        setPhase("visit");
        say(res.text);
      } else {
        // The line that raised concern is never added to the conversation or the feedback.
        setHeld(res.kind === "check" ? said : null);
        setPhase(res.kind);
        say(res.kind === "check" ? CHECK_TEXT : STOP_TEXT, "guide");
      }
    } catch (e) {
      setPending("");
      setTyped(said.text);
      setError(`${(e as Error).message} Your words are in the box below, so you can send them again.`);
      setPhase("visit");
      setStatus("idle");
    }
  }

  async function startTalking() {
    setError("");
    interrupted.current = status === "speaking";
    stopSpeaking();
    setStatus("listening");
    try {
      recording.current = await startRecording();
      timer.current = setTimeout(finishTalking, MAX_SECONDS * 1000);
    } catch {
      setStatus("idle");
      setError("I can't use your microphone. Allow it in your browser's address bar, or type below instead.");
    }
  }

  async function finishTalking() {
    clearTimeout(timer.current);
    const current = recording.current;
    if (!current) return;
    recording.current = null;
    setStatus("thinking");
    const { file, seconds, silent } = await current.finish();
    try {
      if (seconds < 0.6) throw new Error("That was too short to hear. Press the button, speak, then press it again.");
      // Checked here because Whisper turns silence into words such as "Thank you".
      if (silent) throw new Error(NOTHING_HEARD);
      const form = new FormData();
      form.append("audio", file);
      const text = (await post<{ text: string }>("/api/transcribe", form)).text.slice(0, MAX_CHARS);
      if (!text) throw new Error(NOTHING_HEARD);
      await send({ text, wordsPerMinute: speakingPace(text, seconds), interrupted: interrupted.current });
    } catch (e) {
      setError((e as Error).message);
      setStatus("idle");
    }
  }

  function sendTyped(e: React.FormEvent) {
    e.preventDefault();
    const text = typed.trim();
    if (!text) return;
    stopSpeaking();
    setTyped("");
    send({ text, wordsPerMinute: null, interrupted: false });
  }

  function backToMargaret() {
    stopSpeaking();
    if (held) send(held, true);
    else {
      setPhase("visit");
      setStatus("idle");
    }
  }

  async function finishVisit() {
    stopSpeaking();
    setError("");
    setStatus("thinking");
    setFeedback(null);
    // Only the screen changes here. This runs a moment later, so anything else could overwrite a fast reply.
    glide(() => setPhase("feedback"));
    try {
      setFeedback(await post<Feedback>("/api/feedback", { history }));
    } catch (e) {
      setError((e as Error).message);
    }
    setStatus("idle");
  }

  function endQuietly() {
    stopSpeaking();
    setStatus("idle");
    setHistory([]);
    setHeld(null);
    setPhase("ended");
  }

  if (phase === "intro")
    return (
      <>
        <Header step={0} />
        <main className="intro">
          <h1>Margaret doesn't want a shower</h1>
          <p className="lead-in">She's 82, with mild memory loss. How you talk with her shapes how she feels.</p>
          <div className="welcome">
            <div className="scene">
              <MargaretPortrait mood={atDoor ? "warming" : "wary"} activity={atDoor ? "listening" : "idle"} />
              {atDoor && <p className="says" aria-hidden="true">Who's there?</p>}
            </div>
            <button className="primary big" onClick={begin} onPointerEnter={() => setAtDoor(true)} onPointerLeave={() => setAtDoor(false)} onFocus={() => setAtDoor(true)} onBlur={() => setAtDoor(false)}><Icon name="door" />Knock and go in</button>
          </div>
          <ul className="tips">
            <li><Icon name="mic" />Talk out loud, or type</li>
            <li><Icon name="heart" />She's allowed to say no</li>
            <li><Icon name="shield" />Say "stop the simulation" any time</li>
          </ul>
          <p className="small">Margaret is fictional and computer-generated. Your voice goes to an AI service (Groq); this app doesn't save it. Please don't use real names or details about real residents.</p>
        </main>
      </>
    );

  if (phase === "check" || phase === "stop")
    return (
      <>
        <Header step={1} />
        <main className="pause" role="alertdialog" aria-labelledby="pause-title" aria-describedby="pause-text">
          <span className="badge"><Icon name={phase === "check" ? "heart" : "pause"} /></span>
          <h1 id="pause-title">{phase === "check" ? "Checking in with you" : "Role-play stopped"}</h1>
          <p id="pause-text">{phase === "check" ? CHECK_TEXT : STOP_TEXT}</p>
          {phase === "stop" && <p className="urgent"><Icon name="alert" /><span>If you or someone else is in danger, call your local emergency number now (000 in Australia).</span></p>}
          <div className="row">
            {phase === "check" ? (
              <>
                <button className="primary" disabled={status === "thinking"} onClick={() => { setHeld(null); setPhase("stop"); say(STOP_TEXT, "guide"); }}><Icon name="pause" />I'd like to stop</button>
                <button disabled={status === "thinking"} onClick={backToMargaret}><Icon name="next" />I'm okay, carry on</button>
              </>
            ) : (
              <>
                <button className="primary" onClick={endQuietly}><Icon name="done" />End the visit</button>
                <button onClick={backToMargaret}><Icon name="next" />I've talked to my trainer, go back</button>
              </>
            )}
          </div>
        </main>
      </>
    );

  if (phase === "ended")
    return (
      <>
        <Header step={-1} />
        <main className="pause">
          <span className="badge"><Icon name="leaf" /></span>
          <h1>The visit has ended</h1>
          <p>There's no feedback for this one, and nothing was saved. Please check in with your trainer before you try again.</p>
          <button onClick={() => setPhase("intro")}><Icon name="again" />Back to the start</button>
        </main>
      </>
    );

  if (phase === "feedback")
    return (
      <>
        <Header step={2} />
        <Review history={history} feedback={feedback} waiting={status === "thinking"} error={error} onRetry={finishVisit} onAgain={begin} />
      </>
    );

  const busy = status === "thinking";
  const full = turns >= MAX_TURNS;
  return (
    <>
      <Header step={1} />
      <main className="visit">
        <div className="journey stage">
          <section className="scene" aria-label="Margaret's room">
            <p className="mood" key={mood}><Icon name={mood} />Margaret {MOOD_LABEL[mood]}</p>
            <div className="speech" aria-live="polite">
              {busy ? <p className="says" key="thinking" aria-hidden="true"><Dots /></p> : <p className="says" key={history.length}>{lastMargaret}</p>}
            </div>
            <MargaretPortrait mood={mood} activity={status} />
          </section>
          <section className="controls" aria-label="Talk to Margaret">
            <button className={`talk ${status}`} disabled={busy || full} onClick={status === "listening" ? finishTalking : startTalking}>
              {busy ? <Dots /> : <Icon name={status === "listening" ? "done" : "mic"} />}
              {status === "listening" ? "I've finished talking" : busy ? "Margaret is thinking…" : status === "speaking" ? "Talk now (interrupts her)" : "Press to talk"}
            </button>
            {error ? (
              <p className="error" role="alert"><Icon name="alert" /><span>{error}</span></p>
            ) : status === "listening" ? (
              <MicMeter level={micLevel} />
            ) : (turns === 0 || full) && !busy && (
              <p className="help">{full ? "That's the end of this visit. Finish it to see your feedback." : status === "speaking" ? "She's talking. Let her finish, or press to cut in." : "Press once to start, and again when you've finished."}</p>
            )}
            <form onSubmit={sendTyped}>
                            <div className="row">
                <input id="typed" aria-label="Type what you'd say" placeholder="Or type what you'd say" value={typed} maxLength={MAX_CHARS} onChange={(e) => setTyped(e.target.value)} disabled={status === "listening" || busy || full} autoComplete="off" />
                <button disabled={!typed.trim() || status === "listening" || busy || full}><Icon name="send" />Send</button>
              </div>
            </form>
          </section>
          <section className="log">
            <div className="replay-top">
              <h2>Your conversation</h2>
              <button onClick={finishVisit} disabled={turns === 0 || busy || status === "listening"}><Icon name="leaf" />Finish and get feedback</button>
              {turns === 0 && <p>Help Margaret feel safe. She's allowed to say no.</p>}
            </div>
            <div className="lines" ref={lines} tabIndex={0} aria-label="Conversation so far">
              {history.map((l, i) => <p key={i} className={l.role}><b>{l.role === "margaret" ? "Margaret" : "You"}</b> {l.text}</p>)}
              {pending && <div className="line student"><b>You</b> {pending}</div>}
              {turns === 0 && !pending && <div className="tip"><Icon name="idea" /><span><b>Not sure how to start?</b> Say hello, tell her your name, and ask if you can sit with her.</span></div>}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
