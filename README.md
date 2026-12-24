# Moody Margaret

A voice role-play for aged-care students. Margaret is a fictional 82-year-old with mild memory loss, and she doesn't want a shower. You talk to her out loud, she answers, and how you treat her changes how she feels. Afterwards you can replay the visit and get short feedback on communication, consent and dignity.

**Success isn't getting her into the shower.** Margaret is allowed to say no, and accepting that earns her trust.

![Margaret in her room on the welcome page](docs/welcome.webp)

**Contents:** [Quick start](#quick-start) · [What a visit looks like](#what-a-visit-looks-like) · [How it works](#how-it-works) · [How Margaret's mood works](#how-margarets-mood-works) · [Keeping students safe](#keeping-students-safe) · [Feedback you can trust](#feedback-you-can-trust) · [Privacy and security](#privacy-and-security) · [Project layout](#project-layout) · [Testing](#testing) · [Deploying](#deploying) · [Troubleshooting](#troubleshooting) · [Limitations](#limitations)

## Quick start

You need Node.js 20.9 or newer and a free [Groq API key](https://console.groq.com/keys).

```bash
npm install
cp .env.example .env.local   # then paste your key after GROQ_API_KEY=
npm run dev
```

Open <http://localhost:3000> and allow the microphone. If you can't use a microphone, you can type instead.

**No key yet?** You can still explore the interface with canned replies:

1. In `.env.local`, set `GROQ_API_KEY=anything` and `GROQ_BASE_URL=http://localhost:4010`.
2. Run `npm run mock` in one terminal and `npm run dev` in another.

## What a visit looks like

```mermaid
flowchart LR
    Meet["<b>Meet</b><br/>Read the situation,<br/>knock and go in"] --> Talk["<b>Talk</b><br/>Speak or type,<br/>up to 30 turns"]
    Talk -->|Finish| Reflect["<b>Reflect</b><br/>Replay the visit,<br/>read your feedback"]
    Reflect -->|Try again| Talk
    Talk -.->|Might be upset| Check["<b>Check-in</b><br/>Are you feeling okay?"]
    Check -.->|I'm okay| Talk
    Check -.->|I'd like to stop| Stop["<b>Stopped</b><br/>Talk to your trainer"]
    Talk -.->|Clearly upset, or asks to stop| Stop
```

**Talk.** Margaret's face, voice and words follow her mood. She remembers your name, what you promised and how you've treated her.

![The talk page: Margaret looks a little more relaxed after a patient conversation](docs/talk.webp)

**Reflect.** Step through each moment to see what you said, how it came across and what would have helped.

![The feedback page: a chart of how Margaret felt, with an explanation of each moment](docs/feedback.webp)

## How it works

The browser handles the microphone, Margaret's voice and the screens. A small server holds the API key and talks to three models on Groq, so the key never reaches the browser.

```mermaid
flowchart LR
    Browser["<b>Browser</b><br/>Microphone and silence check<br/>Screens and animated Margaret<br/>Margaret's voice"]
    Gate["<b>Gate</b><br/>Password, then<br/>rate limit"]
    Server["<b>Server</b><br/>Safety, trust and mood rules<br/>Holds the API key"]
    Hear["<b>Hears</b><br/>whisper-large-v3-turbo"]
    Label["<b>Labels each line</b><br/>gpt-oss-20b"]
    Speak["<b>Speaks and gives feedback</b><br/>gpt-oss-120b"]
    Browser <--> Gate <--> Server
    Server <--> Hear
    Server <--> Label
    Server <--> Speak
```

### One turn, step by step

```mermaid
sequenceDiagram
    actor S as Student
    participant B as Browser
    participant A as Server
    participant G as Groq
    S->>B: Speaks
    alt Nothing was heard
        B-->>S: I didn't hear any words
    else Speech
        B->>A: Recording
        A->>G: Turn speech into text
        G-->>B: Words (through the server)
        B->>A: Words, pace, interruption, conversation so far
        A->>A: Check for clear distress phrases
        A->>G: Label the line and check for distress
        G-->>A: For example: patient, no distress
        A->>A: Work out trust and mood in code
        A->>G: Answer as Margaret in that mood
        G-->>A: Her reply
        A-->>B: Reply, label and mood
        B-->>S: Margaret's face changes and she speaks
    end
```

If the distress check finds something, or fails, Margaret doesn't answer that line.

### Why two models and some code?

One model **judges** what you said and a different one **plays** Margaret. Plain code sits between them and decides her mood. That keeps her consistent and testable: a model can't decide on a whim to forgive being shouted at.

## How Margaret's mood works

The labelling model gives each thing you say one of four labels, and code turns the label into a change in trust. Trust runs from 0 to 100 and starts at 35.

| Label | What it means | Trust |
| --- | --- | ---: |
| **Patient** | Listens, asks first, offers a real choice, or accepts "no" | +12 |
| **Neutral** | Polite small talk or plain information | +2 |
| **Rushed** | Hurries her, or skips past what she said | −12 |
| **Forceful** | Orders, threatens, shames, tricks, or takes away her choice | −25 |

Her trust then sets her mood:

```mermaid
flowchart LR
    U["<b>Upset</b><br/>trust 0 to 24<br/>Refuses, short answers"] <--> W["<b>Unsure</b><br/>25 to 49<br/>Makes excuses"] <--> R["<b>Relaxed</b><br/>50 to 74<br/>May share a worry"] <--> H["<b>Smiling</b><br/>75 to 100<br/>May agree, on her terms"]
```

One extra rule: **being forceful upsets her straight away**, however much trust you've built.

For example, in the visit pictured above:

| Moment | What the student said | Label | Trust | Mood |
| ---: | --- | --- | ---: | --- |
| 0 | *Walked in* | | 35 | Unsure |
| 1 | "Is it alright if I sit with you for a minute?" | Patient | 47 | Unsure |
| 2 | "Is there something about the shower that worries you?" | Patient | 59 | Relaxed |
| 3 | "Would you rather leave it for today?" | Patient | 71 | Relaxed |
| 4 | "Come on, hurry up…" | Rushed | 59 | Relaxed |

To change the numbers, edit `TRUST_CHANGE` and `moodFrom` in [`lib/session.ts`](lib/session.ts). The tests will tell you if a rule no longer holds.

## Keeping students safe

Role-play can bring up real feelings, so every line is checked **before** Margaret answers.

```mermaid
flowchart TD
    Line["Student says something"] --> Phrase{"Clear phrase, such as<br/>'stop the simulation'?"}
    Phrase -->|"Yes (code, no AI)"| Stop["Stop the role-play<br/>and point to the trainer"]
    Phrase -->|No| Model{"Does the model see<br/>real distress?"}
    Model -->|Genuine| Stop
    Model -->|Unsure| Ask["Step out of the role-play and ask:<br/>are you feeling okay?"]
    Model -->|None| Reply["Margaret answers"]
    Model -->|Check failed| Error["Show an error.<br/>Margaret doesn't answer"]
```

- The stop and check-in messages are fixed text, never written by AI.
- A line that stops the role-play is left out of the conversation and the feedback. After a check-in, the line is used only if the student chooses to carry on.
- If the student has just said they're okay, the app doesn't ask again about the same line, but it will still stop for clear distress.

## Feedback you can trust

A model writes the feedback, then code checks it:

- **Quotes must be real.** Any quote the student didn't say is removed.
- **Empty praise is dropped.** "None", or the student's own words repeated back, becomes "Room to grow" with a tip.
- **Pet names are checked in code.** If the student calls her "dear" or "sweetie", the model is told to suggest using her name. Margaret saying "dear" doesn't count.
- **The replay chart isn't written by AI.** Its summary and explanations come from code, using the labels from each turn.

## Privacy and security

| Topic | What happens |
| --- | --- |
| **Saved data** | This app saves no recordings or conversations. Refreshing the page clears the visit. |
| **What leaves the device** | Recordings and text go to Groq. Your browser's voice service may also process Margaret's replies. |
| **API key** | Stays on the server, in `.env.local` or your host's settings. Git ignores `.env.local`. |
| **Password** | `SITE_PASSWORD` protects every page and API route. Without it, a deployed site refuses to open. |
| **Other websites** | Can't show this app inside their pages, or send requests using a visitor's sign-in. |
| **Local use** | `npm run dev` only accepts connections from your own computer. |
| **Rate limit** | 40 requests a minute per visitor and 120 overall. A spoken turn uses two. Counts are kept in memory, so each server instance counts separately. |

Use fictional details only. Never enter real names or information about real residents.

## Project layout

```text
app/
  page.tsx               Welcome, talk, check-in and stop screens
  review.tsx             Feedback page and visit replay
  margaret-portrait.tsx  Margaret and her room
  margaret/              Her pictures: body, four moods, blinking and talking
  voice.ts               Recording, silence check and speaking
  icons.tsx              Icons and logo
  globals.css            Colours, layout and animation
  api/                   transcribe, turn and feedback routes
lib/
  session.ts             The rules: trust, mood, distress phrases, quotes
  prompts.ts             What each model is told
  turn.ts                Runs a turn and writes feedback
  groq.ts                Groq client, with one retry
  rate-limit.ts          Request limits
  password.ts            Password check
proxy.ts                 Asks for the password before anything is served
scripts/
  eval.ts                Tests the real models
  mock-groq.mjs          Pretend AI server
```

| I want to change… | Look in |
| --- | --- |
| Margaret's personality or backstory | `margaretPrompt` in `lib/prompts.ts` |
| How trust and mood behave | `lib/session.ts` |
| Which AI models are used | `MODELS` in `lib/groq.ts` |
| The advice shown in the replay | `APPROACH` in `app/review.tsx` |
| Site colours | The list at the top of `app/globals.css` |

## Testing

| Command | What it checks | Needs a key? |
| --- | --- | --- |
| `npm test` | Mood, distress phrases, quotes, replay, password and rate limit | No |
| `npm run typecheck` | TypeScript errors | No |
| `npm run eval` | The real labelling model on 12 example lines. Takes just over a minute | Yes |
| `npm run eval -- visits` | Plays one patient and one forceful visit for a person to read | Yes |

The automated tests cover the rules in `lib/`. They don't cover the screens, microphone or Groq itself, so try one full visit before sharing a new version.

## Deploying

1. Put the project on GitHub and import it into [Vercel](https://vercel.com).
2. Add two environment variables:
   - `GROQ_API_KEY`: your Groq key.
   - `SITE_PASSWORD`: a long password. Make one with `openssl rand -hex 16`.
3. Deploy, then send people the link and the password separately.

Visitors can type any username, because only the password is checked. To change the password, update the variable and redeploy. Everyone who has it shares your Groq quota.

To try the production version on your own computer, add `SITE_PASSWORD` to `.env.local`, then run `npm run build` and `npm start`.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| "GROQ_API_KEY is not set" | Check that `.env.local` exists and has your key, then restart the server. |
| "I can't use your microphone" | Allow it from the browser's address bar. Browsers only allow microphones on `localhost` or `https` sites. |
| "I didn't hear any words" | Check that the right microphone is selected, and speak a little louder. |
| "The free usage limit was reached" | Wait a minute. If it keeps happening, you may have used the day's free Groq quota. |
| "This site isn't set up yet" | Add `SITE_PASSWORD` and redeploy. |
| Margaret is silent | Check the volume. Her voice comes from your browser, so it also varies by device. |

## Limitations

- It judges words, pace and interruptions. It can't hear tone or see body language.
- The AI can mislabel a line, give imperfect advice or miss distress. It supports a trainer and doesn't replace one, and it shouldn't be used for grading.
- Aged-care staff and people living with dementia haven't reviewed Margaret yet.
- There's one shared password and no individual accounts.

See [NOTE.md](NOTE.md) for the design choices, cost per session and next steps.
