# Cover Letter Drafts: How It Works

From the Applications page, a user opens a saved job and goes to its **Cover Letter**
tab. Gemini writes a cover letter from the job and the user's profile. The user edits
it, then copies it or downloads it as a text file and applies on their own. Angkop
never sends email.

## Setup

- The ML service needs `GEMINI_API_KEY` (plus the optional `GEMINI_MODEL` and
  `GEMINI_MODEL_FALLBACK`).
- The `ApplicationDraft` table must exist. Until it does, removing an application
  fails, because `unsaveJob` also soft-deletes that job's draft.

## Request flow

```
Browser (ApplicationDraftPanel)
  -> GraphQL generateApplicationDraft(jobId)
Express (resolvers/application-drafts.ts)
  1. findSavedJobOrThrow: the job must be one of the user's saved jobs
  2. getJobMatchBreakdown: matching and missing skills
  3. withMlRetry -> POST /draft/application on the ML service
  4. upsert ApplicationDraft (one per user + job)
FastAPI (ml/app/routers/insight.py -> services/application_draft.py)
  Gemini with a JSON schema {coverLetter}
```

The prompt only allows facts from the user's profile text and name. Anything it can't
know comes back as a `[placeholder]` for the user to fill in. Concurrent presses for
the same job share one Gemini call (`inFlightDrafts`).

`saveApplicationDraft(jobId, input)` stores the user's edits. **Regenerate Draft**
replaces the text after a confirmation dialog.

## Files

| Layer | File |
|---|---|
| Gemini prompt | `ml/app/services/application_draft.py` |
| ML route | `ml/app/routers/insight.py` (`POST /draft/application`) |
| ML client | `apps/server/src/lib/ml-client.ts` (`applicationDraft`) |
| Resolvers | `apps/server/src/graphql/resolvers/application-drafts.ts` |
| Schema | `apps/server/prisma/schema.prisma`, `apps/server/src/graphql/schema.ts` |
| Shared types | `packages/shared/src/index.ts` (`ApplicationDraft*`) |
| UI | `apps/web/modules/applications-page/components/sheet/application-draft-panel.tsx` |

## Notes

- `ApplicationDraft` still has `subject`, `emailBody`, `recipient`, `status`, `sentAt`
  and `gmailMessageId` columns from the removed Gmail sending feature. Nothing reads
  them. Dropping them needs a migration the team agrees on.
- There is no daily cap on draft generation. Reuse `lib/resume-quota.ts` if usage grows.
- `ApplicationDraft` has no `id` in GraphQL, so the panel writes each mutation result
  back into `APPLICATION_DRAFT_QUERY` with `writeQuery`.
