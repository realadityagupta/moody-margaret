import logo from "./margaret/logo.webp";

/** One icon set for the whole app: 24px grid, 2px rounded strokes, coloured by the text around it. */
const PATHS = {
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7",
  done: "M5 12.5l4.5 4.5L19 7.5",
  send: "M4 12L20 4.5L15.5 20L11.5 13.5ZM11.5 13.5L20 4.5",
  door: "M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3.5 21h17M14.5 12v.5",
  chat: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 9h8M8 12.5h5",
  heart: "M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2C20.5 15 12 20 12 20Z",
  hand: "M8 12V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.5a1.5 1.5 0 0 1 3 0v6M14 11V6a1.5 1.5 0 0 1 3 0v8.5a6.5 6.5 0 0 1-12 3.5L3.5 14.5a1.5 1.5 0 0 1 2.5-1.5L8 15",
  leaf: "M5 19C4 10 9 4.5 20 4C20.5 14 15 20 7 17.5M4 21C6 16 9 12.5 14 10",
  idea: "M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.5.5-.5 1-.5 3h-6c0-2 0-2.5-.5-3Z",
  pause: "M9 5v14M15 5v14",
  play: "M7.5 4.5L19 12L7.5 19.5Z",
  again: "M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5",
  shield: "M12 3l7.5 3v5.5c0 4.5-3 7.5-7.5 9.5c-4.5-2-7.5-5-7.5-9.5V6Z",
  next: "M5 12h14M13 6l6 6l-6 6",
  back: "M19 12H5M11 6l-6 6l6 6",
  up: "M12 19V5M6 11l6-6l6 6",
  down: "M12 5v14M6 13l6 6l6-6",
  same: "M5 9h14M5 15h14",
  clock: "M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2",
  alert: "M12 4L21.5 20h-19ZM12 10v4.5M12 17.3v.1",
  upset: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM8 8.5l2 1M16 8.5l-2 1M8.5 16.5q3.5-3.5 7 0",
  wary: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM9 9.5v.5M15 9.5v.5M8.5 15.5h7",
  warming: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM9 9.5v.5M15 9.5v.5M8.5 14.5q3.5 2 7 0",
  willing: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18ZM8 10q1.2-1.5 2.4 0M13.6 10q1.2-1.5 2.4 0M8 14q4 5 8 0",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

/** Margaret's face, the same picture as the browser tab icon. */
export function Logo() {
  return <img className="logo" src={logo.src} alt="" width={40} height={40} />;
}

export function Dots() {
  return <span className="dots" aria-hidden="true"><i /><i /><i /></span>;
}
