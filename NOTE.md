# Moody Margaret: design note

**Aditya Gupta · AI Agent Development Internship assignment**

## Design choices

- **Judging and acting are separate.** One model labels how the student is treating Margaret. Plain code turns that into trust and a mood. A second model speaks as Margaret in that mood. This makes her reactions consistent and testable: force always upsets her, and one kind line doesn't undo it.
- **Getting her into the shower isn't the goal.** Margaret can say no, and accepting that earns trust. Feedback treats "leave it and try later" as a good outcome.
- **Her memory loss is mild and respectful.** She muddles the day, but remembers the student's name, promises and behaviour. The whole conversation is sent with every turn.
- **Student safety comes first.** Every line is checked for distress before Margaret answers. Clear phrases stop the role-play in code, without relying on AI. If it's unclear, the app steps out and asks. The message to see a trainer is fixed text, and the distressed line is left out of the feedback.
- **Feedback must be grounded.** Any quote the student didn't actually say is removed by code.

## Limitations

- It judges words, pace and interruptions. It can't hear tone or see body language.
- The AI can mislabel a line or miss distress, so it supports a trainer and doesn't replace one. It shouldn't be used for grading.
- Margaret's voice comes from the browser, so it varies by device and can sound robotic.
- Whisper may mishear some accents. The student can see what it heard, but can't correct it.
- Margaret hasn't been reviewed by aged-care staff or people living with dementia.
- There's one shared password and a basic rate limit, but no individual accounts. The app stores nothing, but voice and text are sent to Groq. Only fictional data should be used.

## Cost per session

About **US$0.01** for a 12-turn visit. This is an estimate from Groq's listed prices in December 2026: speech-to-text about $0.001, labelling about $0.002, and Margaret plus feedback about $0.006. The browser voice is free. Groq's free tier covers roughly 7 visits a day.

## Next steps

1. Have aged-care trainers review Margaret and the feedback, and label real practice lines to measure accuracy.
2. Test distress detection with many more examples, aiming to miss as few as possible.
3. Use a more natural voice, and let students correct what was misheard.
4. Add individual trainer sign-in and more scenarios, such as refusing medication.

**AI use:** built with Claude Code.
