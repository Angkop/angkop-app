# Plan: numbers from the algorithm, AI explanation on request

## Goal

- Every number and skill list on screen comes from our own computation.
- Gemini only writes sentences about those results.
- Gemini is called only when the user presses a button.

## Current behavior

- Opening a match page, or the insight dialog on an application, runs `jobMatchInsight`. It calls
  Gemini if no stored explanation exists.
- The score card, scores and counts wait for that call.
- "You matched", "Worth growing" and the skill chips come from Gemini.
- Scores are stored with the explanation and reused, so they can differ from the matches list.
- Every profile save re-embeds the profile and discards all scores and explanations.

## Phase 1: show numbers without Gemini

- Add a `jobMatchBreakdown(jobId)` query: overall, skills and similar-seeker scores, interaction
  count, weight, required skill count, matching skills and missing skills. It never calls Gemini.
- Compute scores through the same path as the matches list (`scoreJobs` in
  `graphql/resolvers/helpers.ts`), with the live interaction count.
- Compute matching and missing skills in the ML service by reusing the comparison in
  `ml/app/routers/skill_gap.py`. Cache the result and clear it when the user's skills change.
- Point the score card, match page and application dialog at this query.

**Test:** with Gemini turned off, both screens show all numbers and skill lists. Scores equal the
ones in the matches list.

## Phase 2: explanation behind a button

- Add a `jobMatchExplanation(jobId)` query that returns the stored explanation or nothing. It never
  calls Gemini.
- Add an `explainJobMatch(jobId)` mutation. This becomes the only path to Gemini for explanations.
- Pass the Phase 1 scores and skill lists into the prompt. Gemini returns only `explanation`,
  `skillsReason` and `activityReason`.
- Show an "Explain Match" button on the match page and in the application dialog. It is disabled
  while loading and shows a retry message on failure.
- A stored explanation shows straight away, with no button and no new cost.
- If the score has changed since it was written, say which score it was written for and offer
  "Update Explanation". Nothing regenerates by itself.
- Remove `jobMatchInsight` once nothing uses it.

**Test:** opening pages makes no Gemini call. One press makes one request. Reopening makes none.

## Phase 3: stop discarding work on unchanged saves

- In `completeOnboarding`, compare the new `skillsText` with the stored one.
- If it is the same and an embedding exists, skip the embedding call and keep cached scores, skill
  gaps and explanations.

**Test:** saving with no changes keeps everything. Editing a skill still refreshes it.

## Phase 4: one definition of "you have this skill"

- Use the Phase 1 comparison for the missing skill count in the matches list
  (`hydrateJobMatches`), which compares exact names today. Send one batched request per page.
- Check that the skill gap page agrees.

**Test:** one job shows the same missing count in the list, on its page and in the dialog.

## Decision for you

How to decide that a user has a skill:

- **By meaning (recommended).** Uses Sentence-BERT, as the skill gap page does now, so "React" and
  "React.js" can match. It can also match skills that are only related, such as "Java" and
  "JavaScript", so test pairs like these against the current threshold of 0.5.
- **By exact name.** Predictable and cheap, but a typo or a different spelling counts as missing.

This plan assumes matching by meaning.

## Not changing

- No database migration. The existing `MatchInsight` columns keep a snapshot of the numbers and
  lists used to write each explanation.
- No auth or permission changes. The new operations are scoped to the signed-in user.
- Resume import already calls Gemini only when the user asks for it.
- The ranking formula and the NCF model.
