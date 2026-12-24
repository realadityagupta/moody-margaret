"use client";

import { useEffect, useRef } from "react";
import type { Mood } from "@/lib/session";
import body from "./margaret/body.webp";
import head from "./margaret/wary.webp";
import upset from "./margaret/upset.webp";
import upsetBlink from "./margaret/upset-blink.webp";
import upsetTalk from "./margaret/upset-talk.webp";
import waryBlink from "./margaret/wary-blink.webp";
import waryTalk from "./margaret/wary-talk.webp";
import warming from "./margaret/warming.webp";
import warmingBlink from "./margaret/warming-blink.webp";
import warmingTalk from "./margaret/warming-talk.webp";
import willing from "./margaret/willing.webp";
import willingBlink from "./margaret/willing-blink.webp";
import willingTalk from "./margaret/willing-talk.webp";

/** The same face in each mood, plus small patches laid on top when she blinks or talks. */
const FACE: Record<Mood, { still?: string; blink: string; talk: string }> = {
  upset: { still: upset.src, blink: upsetBlink.src, talk: upsetTalk.src },
  wary: { blink: waryBlink.src, talk: waryTalk.src }, // The base picture already looks unsure.
  warming: { still: warming.src, blink: warmingBlink.src, talk: warmingTalk.src },
  willing: { still: willing.src, blink: willingBlink.src, talk: willingTalk.src },
};
export const MOOD_LABEL: Record<Mood, string> = { upset: "looks upset", wary: "looks unsure", warming: "looks a little more relaxed", willing: "is smiling" };

type Props = { mood: Mood; activity?: "idle" | "listening" | "thinking" | "speaking" };

export function MargaretPortrait({ mood, activity = "idle" }: Props) {
  const svg = useRef<SVGSVGElement>(null);

  // Her head follows the pointer a little.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let e: PointerEvent;
    const look = () => {
      frame = 0;
      const el = svg.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height * 0.4);
      const far = Math.max(Math.hypot(dx, dy), 160);
      el.style.setProperty("--look-x", `${((dx / far) * 3).toFixed(2)}px`);
      el.style.setProperty("--look-y", `${((dy / far) * 2).toFixed(2)}px`);
    };
    // At most once per frame, however fast the pointer moves.
    const moved = (event: PointerEvent) => {
      e = event;
      frame ||= requestAnimationFrame(look);
    };
    addEventListener("pointermove", moved, { passive: true });
    return () => {
      removeEventListener("pointermove", moved);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="portrait">
      <svg ref={svg} viewBox="0 0 480 360" preserveAspectRatio="xMidYMax meet" role="img" aria-label={`Margaret ${MOOD_LABEL[mood]}`} className={`${mood} ${activity}`}>
        <defs>
          <radialGradient id="wall" gradientUnits="userSpaceOnUse" cx="90" cy="110" r="620"><stop offset="0" stopColor="#dcc4c4" /><stop offset=".45" stopColor="#cfb1b3" /><stop offset="1" stopColor="#bd9da1" /></radialGradient>
          <linearGradient id="panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c2a2a6" /><stop offset="1" stopColor="#a8878d" /></linearGradient>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c3c6de" /><stop offset="1" stopColor="#f0e4e2" /></linearGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff6ec" stopOpacity=".5" /><stop offset="1" stopColor="#fff6ec" stopOpacity="0" /></linearGradient>
          <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#34345a" /><stop offset="1" stopColor="#15163a" /></linearGradient>
          <linearGradient id="china" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fffdfa" /><stop offset="1" stopColor="#d3c5c0" /></linearGradient>
          <radialGradient id="shade"><stop offset="0" stopColor="#5b3a4a" stopOpacity=".5" /><stop offset=".6" stopColor="#5b3a4a" stopOpacity=".26" /><stop offset="1" stopColor="#5b3a4a" stopOpacity="0" /></radialGradient>
          <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1c33" stopOpacity="0" /><stop offset="1" stopColor="#2a1c33" stopOpacity=".34" /></linearGradient>
        </defs>
        {/* The wall runs past the edges so the room fills any shape of frame. */}
        <rect x="-600" y="-400" width="1680" height="800" fill="url(#wall)" />
        <rect x="-600" y="272" width="1680" height="130" fill="url(#panel)" />
        <path d="M-600 270H1080" stroke="#e7d9d7" strokeWidth="5" /><path d="M-600 274H1080" stroke="#7d5c66" strokeOpacity=".35" strokeWidth="3" />

        <rect x="38" y="40" width="104" height="136" fill="#5b3a4a" opacity=".22" />
        <rect x="32" y="32" width="104" height="136" fill="#f3efea" />
        <rect x="40" y="40" width="88" height="120" fill="url(#sky)" />
        <circle cx="106" cy="66" r="11" fill="#fffaf2" />
        <path d="M40 130Q64 106 88 124T128 118V160H40Z" fill="#8f90ad" /><path d="M40 146Q78 128 128 146V160H40Z" fill="#6a6a8c" />
        <path d="M84 40V160M40 98H128" stroke="#f3efea" strokeWidth="5" /><path d="M41.5 160V41.5H128" stroke="#5b3a4a" strokeOpacity=".3" strokeWidth="3" fill="none" />
        <rect x="24" y="164" width="120" height="9" fill="#fffdfa" /><rect x="24" y="173" width="120" height="5" fill="#5b3a4a" opacity=".25" />

        <rect x="386" y="66" width="64" height="78" fill="#5b3a4a" opacity=".25" />
        <rect x="380" y="58" width="64" height="78" fill="#3c3c5a" /><path d="M380 58H444" stroke="#5d5d80" strokeWidth="3" />
        <rect x="387" y="65" width="50" height="64" fill="#f3efea" />
        <path d="M412 118V94M412 110Q401 108 400 99Q411 99 412 110M412 106Q423 104 424 95Q413 95 412 106" stroke="#626284" strokeWidth="2.5" fill="#8a8aa8" />
        <g fill="#c99fa3"><circle cx="412" cy="80" r="5" /><circle cx="405" cy="86" r="5" /><circle cx="419" cy="86" r="5" /><circle cx="412" cy="91" r="5" /></g><circle cx="412" cy="86" r="4" fill="#fcfaf8" />

        <path d="M136 40L430 360H170L40 168Z" fill="url(#beam)" />
        {/* Her shadow falls away from the window. */}
        <ellipse cx="282" cy="168" rx="150" ry="160" fill="url(#shade)" /><ellipse cx="270" cy="350" rx="215" ry="130" fill="url(#shade)" />

        {/* Positions are in the pixels of the original picture; the outer group places her in the room. */}
        <g transform="translate(-146 -30)">
          <g className="gaze">
            <g className="head">
              <image href={head.src} x="255" y="45" width="250" height="330" />
              {(Object.keys(FACE) as Mood[]).map((name) => {
                const face = FACE[name];
                return (
                  <g key={name} className={name === mood ? "face on" : "face"}>
                    {face.still && <image href={face.still} x="298" y="78" width="180" height="230" />}
                    <image className="blink" href={face.blink} x="318" y="146" width="142" height="52" />
                    <image className="talking" href={face.talk} x="340" y="228" width="98" height="66" />
                  </g>
                );
              })}
            </g>
          </g>
          <image className="body" href={body.src} x="215" y="280" width="275" height="360" />
        </g>

        <path d="M384 328H476V400H384Z" fill="url(#wood)" /><rect x="374" y="317" width="112" height="11" fill="#4a4a70" /><path d="M374 318H486" stroke="#77779a" strokeWidth="2" /><path d="M384 330H476" stroke="#0d0e28" strokeOpacity=".5" strokeWidth="4" />
        <ellipse cx="428" cy="317" rx="36" ry="3.5" fill="#0d0e28" opacity=".45" />
        <g className="steam" stroke="#fffaf5" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M416 279q-6-8 0-15t0-14" /><path d="M430 279q-6-8 0-15t0-14" /></g>
        <path d="M444 293h5a7 7 0 0 1 0 14h-7" fill="none" stroke="#dccfca" strokeWidth="4" />
        <path d="M400 288H446V298Q446 315 430 315H416Q400 315 400 298Z" fill="url(#china)" /><path d="M400 296H446" stroke="#c99fa3" strokeWidth="3" /><ellipse cx="423" cy="288" rx="23" ry="3" fill="#7b4a3a" stroke="#fffdfa" strokeWidth="1.5" /><rect x="394" y="314" width="58" height="4" fill="url(#china)" />
        <rect x="-600" y="250" width="1680" height="150" fill="url(#floor)" />
      </svg>
    </div>
  );
}
