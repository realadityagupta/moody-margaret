import { useEffect, useState } from "react";
import { journeySummary, moments, type Approach, type Feedback, type Line, type Mood } from "@/lib/session";
import { Dots, Icon, type IconName } from "./icons";
import { MargaretPortrait, MOOD_LABEL } from "./margaret-portrait";

const AREAS = [
  { key: "communication", label: "Communication", icon: "chat", about: "Did you listen and explain things simply?" },
  { key: "consent", label: "Consent", icon: "hand", about: "Did you ask first and respect her answer?" },
  { key: "dignity", label: "Dignity", icon: "heart", about: "Did you treat her as an adult and protect her privacy?" },
] as const;
/** What each label means, in the student's terms. These follow the same definitions the observer uses. */
const APPROACH: Record<Approach, { icon: IconName; label: string; why: string; tip?: string }> = {
  patient: { icon: "heart", label: "Patient", why: "You listened, asked first or gave her a choice. That's what builds trust." },
  neutral: { icon: "chat", label: "Neutral", why: "Polite and friendly, but it didn't invite her to decide anything.", tip: "Ask how she feels about it, or offer her a real choice." },
  rushed: { icon: "clock", label: "Rushed", why: "It hurried her, or moved on from what she'd said.", tip: "Answer what she said first, then take one thing at a time." },
  forceful: { icon: "alert", label: "Forceful", why: "It pushed her, or took the choice away from her.", tip: "Say sorry, and tell her it's her decision." },
};
const BANDS: { mood: Mood; label: string }[] = [{ mood: "willing", label: "Smiling" }, { mood: "warming", label: "Relaxed" }, { mood: "wary", label: "Unsure" }, { mood: "upset", label: "Upset" }];

function effect({ approach, change }: { approach: Approach; change: number }): { icon: IconName; text: string } {
  if (approach === "rushed" || approach === "forceful") return change < 0 ? { icon: "down", text: approach === "forceful" ? "She felt much less safe" : "She felt less safe" } : { icon: "same", text: "She stayed on edge" };
  if (approach === "patient") return change > 0 ? { icon: "up", text: "She felt safer" } : { icon: "same", text: "She still felt safe" };
  return change > 5 ? { icon: "up", text: "She settled again" } : { icon: "same", text: "Her trust hardly moved" };
}

/** Lets the student move through the visit and see how Margaret felt, and why, at each point. */
function Journey({ history }: { history: Line[] }) {
  const list = moments(history);
  const last = list.length - 1;
  const [at, setAt] = useState(last);
  const [playing, setPlaying] = useState(false);
  const m = list[at];

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => (at < last ? setAt(at + 1) : setPlaying(false)), 3000);
    return () => clearTimeout(id);
  }, [playing, at, last]);

  const go = (to: number) => { setPlaying(false); setAt(to); };
  const x = (i: number) => (i / Math.max(last, 1)) * 100;
  const where = at === 0 ? "You walked in" : `Moment ${at} of ${last}`;
  const how = m.said && APPROACH[m.said.approach];
  const felt = m.said && effect(m.said);
  return (
    <section className="journey" aria-label="Replay of your visit">
      <div className="scene">
        <p className="mood" key={m.mood}><Icon name={m.mood} />Margaret {MOOD_LABEL[m.mood]}</p>
        {m.reply && <p className="says" key={at}>{m.reply}</p>}
        <MargaretPortrait mood={m.mood} activity={playing ? "speaking" : "idle"} />
      </div>
      <div className="replay">
        <div className="replay-top">
          <h2>How Margaret felt</h2>
          <button onClick={() => { if (!playing && at === last) setAt(0); setPlaying(!playing); }}><Icon name={playing ? "pause" : "play"} />{playing ? "Pause" : "Replay visit"}</button>
          <p>{journeySummary(list)}</p>
        </div>
        <div className="chart">
          <div className="bands" aria-hidden="true">{BANDS.map((b) => <span key={b.mood} className={b.mood === m.mood ? "on" : ""}><Icon name={b.mood} />{b.label}</span>)}</div>
          <div className={last > 10 ? "plot many" : "plot"}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={list.map((p, i) => `${x(i)},${100 - p.comfort}`).join(" ")} />
              <polyline className="done" points={list.slice(0, at + 1).map((p, i) => `${x(i)},${100 - p.comfort}`).join(" ")} />
            </svg>
            {list.map((p, i) => <i key={i} aria-hidden="true" className={`${p.said?.approach ?? "start"}${i === at ? " now" : ""}`} style={{ left: `${x(i)}%`, bottom: `${p.comfort}%` }}>{i === 0 ? <Icon name="door" /> : i}</i>)}
            <input id="moment" type="range" min={0} max={last} value={at} aria-label="Moment in the visit" aria-valuetext={`${where}. Margaret ${MOOD_LABEL[m.mood]}.`} onChange={(e) => go(Number(e.target.value))} />
          </div>
          <p className="axis" aria-hidden="true"><span>You walked in</span><span>End of visit</span></p>
        </div>
        <div className="moment">
          <div className="moment-top">
            <button aria-label="Previous moment" disabled={at === 0} onClick={() => go(at - 1)}><Icon name="back" /></button>
            <b>{where}</b>
            <button aria-label="Next moment" disabled={at === last} onClick={() => go(at + 1)}><Icon name="next" /></button>
          </div>
          {m.said && how && felt ? (
            <div className="why" key={at}>
              <div className="line student"><b>You said</b> {m.said.text}</div>
              <p className={`tag ${m.said.approach}`}><Icon name={how.icon} />{how.label}<span className="felt"><Icon name={felt.icon} />{felt.text}</span></p>
              <p>{how.why}</p>
              {how.tip && <p className="tip"><Icon name="idea" /><span><b>What helps:</b> {how.tip}</span></p>}
            </div>
          ) : (
            <div className="why" key={at}><p>She wasn't expecting anyone, so she starts out unsure. What you say next shapes how safe she feels.</p></div>
          )}
        </div>
      </div>
    </section>
  );
}

type Props = { history: Line[]; feedback: Feedback | null; waiting: boolean; error: string; onRetry: () => void; onAgain: () => void };

export function Review({ history, feedback, waiting, error, onRetry, onAgain }: Props) {
  return (
    <main className="review">
      <div>
        <h1>How your visit went</h1>
        {waiting && <p role="status" className="waiting"><Dots />Writing your feedback. You can replay the visit while you wait.</p>}
        {error && <div className="error" role="alert"><Icon name="alert" /><span>{error}</span><button onClick={onRetry}><Icon name="again" />Try again</button></div>}
        {feedback && <p className="lead">{feedback.summary}</p>}
      </div>
      <Journey history={history} />
      {(feedback || waiting) && (
        <div className="areas">
          {AREAS.map(({ key, label, icon, about }) => {
            const area = feedback?.[key];
            return (
              <section className="area" key={key}>
                <div className="area-top"><Icon name={icon} /><div><h3>{label}</h3><p>{about}</p></div></div>
                {area ? (
                  <>
                    <div className={area.well ? "point" : "point none"}>
                      <b><Icon name={area.well ? "done" : "leaf"} />{area.well ? "What worked" : "Room to grow"}</b>
                      {area.well || "Nothing to point to this time. The tip below is a good place to start."}
                      {area.quote && <blockquote>You said: “{area.quote}”</blockquote>}
                    </div>
                    <div className="point try"><b><Icon name="idea" />Try this</b>{area.improve}</div>
                  </>
                ) : (
                  <div className="blank" aria-hidden="true"><i /><i /><i /></div>
                )}
              </section>
            );
          })}
        </div>
      )}
      <section className="next">
        <div>
          <h2><Icon name="next" />{feedback ? "Next time, try one thing" : "Want another go?"}</h2>
          {feedback && <p>{feedback.nextTime}</p>}
        </div>
        <button onClick={onAgain}><Icon name="door" />Visit Margaret again</button>
      </section>
      <p className="small">An AI wrote this feedback and judged how each line came across. It only read your words. It can't hear your tone or see your body language, and it can be wrong. Talk it over with your trainer.</p>
    </main>
  );
}
