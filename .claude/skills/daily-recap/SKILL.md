---
name: daily-recap
description: Recap what was done in this project's Claude Code sessions on a given day (today by default) as a dated PDF work log, from the session transcripts and that day's git commits. Use when asked "what did we do today", "for my sessions today, what did we do", for a daily summary, recap, work log or standup notes of past sessions, or for a PDF of the day's work. Accepts a date ("yesterday", "Dec 25", 2026-12-25).
---

# Daily recap

Builds a PDF of everything done on one day across all Claude Code sessions in this repo, and saves it to `~/Desktop/Angkop-Work-Log-<YYYY-MM-DD>.pdf`.

## 1. Pick the date

Today unless the user names a day. Turn "yesterday" or "Dec 25" into `YYYY-MM-DD`. Take the weekday from the script's `Date:` line. Never work it out yourself.

## 2. Gather

Run both from the repo root:

```bash
python3 -I .claude/skills/daily-recap/scripts/sessions.py <YYYY-MM-DD>
git log --since="<YYYY-MM-DD> 00:00" --until="<YYYY-MM-DD> 23:59:59" --reverse \
  --format='### %h %ad %an | %s%n%b' --date=format:'%I:%M %p' --shortstat
```

- `sessions.py` prints each session's time span, every prompt typed and Claude's last few long replies. Skip the session you are running in (the one whose only prompt is this request).
- If a session's outcome is unclear (still running, interrupted, a number you need), read more of its transcript: `~/.claude/projects/<repo path with / as ->/<session id>.jsonl`.
- Use `git status -sb` to say whether the commits are pushed.
- The log lists every author. Report commits by the current `git config user.name`. Mention teammates' commits only as a short note.

## 3. Write

Copy `templates/report.html` to the scratchpad and fill it in.

- **Group by topic, not by prompt.** Merge sessions that worked on the same feature. For each topic, say what was built or decided and why, and give its commits.
- **Keep changes of direction** (tried X, dropped it for Y), the decisions the user made, and results with numbers (ingest counts, test results).
- **Open items:** schema changes the user still has to apply, setup steps left to them, unanswered or interrupted questions, and work that isn't committed or pushed.
- **Leave out secrets and personal data:** API keys, client IDs, tokens, emails, file paths from screenshots.
- Plain, factual sentences. No exclamation points. Use they/them for anyone whose pronouns aren't stated.
- Check that the counts in the header match the commit table.

## 4. Render and check

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu \
  --no-pdf-header-footer --print-to-pdf="$HOME/Desktop/Angkop-Work-Log-<YYYY-MM-DD>.pdf" "file://<scratchpad>/report.html"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu \
  --window-size=900,2400 --screenshot="<scratchpad>/shot.png" "file://<scratchpad>/report.html"
```

Open the screenshot with Read and fix anything broken. Get the page count with `mdls -name kMDItemNumberOfPages <pdf>`. If Chrome isn't installed, use the `anthropic-skills:pdf` skill to make the PDF.

## 5. Report

Give the PDF's full path, one line per section, and the open items. Say if anything was left out on purpose.
