# Application Email (AI Draft + Gmail Send) — How It Works

From the Applications page, a user opens a saved job and goes to its
**Application Email** tab. Gemini writes a subject, a short application email and a
cover letter from the job and the user's profile. The user reviews and edits all of
it, then presses **Approve and Send**. Only then does Google ask for permission to
send email, and the email goes out from the user's own Gmail. Nothing is ever sent
automatically. See `ARCHITECTURE.md` for how the services fit together generally;
this doc is about this one feature.

---

## Setup (one time)

You need four things: the database table, two env vars, and the Google Cloud
consent screen. Drafting works with just the table. Sending needs all four.

### 1. Database

The `ApplicationDraft` model and `ApplicationDraftStatus` enum are in
`apps/server/prisma/schema.prisma`. Apply them the same way the team applies every
schema change (agree first; never against the shared DB on your own):

```bash
cd apps/server
pnpm prisma db push      # dev database only
pnpm prisma generate
```

Until the table exists, **removing an application fails**, because `unsaveJob`
also soft-deletes that job's draft.

### 2. Environment variables

Both are the **same value**: the OAuth **Web client ID** that Supabase's Google
provider already uses (Google Cloud → APIs & Services → Credentials). No client
secret is needed, because the server never exchanges codes or stores tokens.

| File | Variable | Used for |
|---|---|---|
| `apps/server/.env` | `GOOGLE_CLIENT_ID` | Checking each Gmail token was issued to Angkop |
| `apps/web/.env.local` | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Asking Google for `gmail.send` in the browser |

The ML service needs nothing new. It reuses `GEMINI_API_KEY`, `GEMINI_MODEL` and
`GEMINI_MODEL_FALLBACK`.

Without the web variable, the tab still drafts. **Approve and Send** is disabled
and a note tells the user to use **Copy Text** instead.

### 3. Google Cloud console

On the same OAuth client and project:

1. **Enable the Gmail API**: APIs & Services → Library → Gmail API → Enable.
2. **Add the scope**: OAuth consent screen → Data access (or Scopes) → Add
   `https://www.googleapis.com/auth/gmail.send`. Google treats it as a *sensitive*
   scope.
3. **Authorized JavaScript origins**: Credentials → the Web client → add every
   origin the dashboard runs on, e.g. `http://localhost:3000` and the production URL.
   No redirect URI is needed for this flow.
4. **Test users**: while the app is unverified (publishing status *Testing*), only
   accounts listed under Test users can grant `gmail.send`. Add the team and the
   evaluation respondents. Others see "Access blocked". Going to production with a
   sensitive scope needs Google's verification review.

### 4. Check it works

1. Start everything (`pnpm dev:all`), sign in, save a job, open it on Applications.
2. **Application Email** tab → **Draft Application**. A draft appears in a few seconds.
3. Put your own address in **To**, press **Approve and Send** → **Send Application**.
4. Google's window asks to let Angkop send email (first time only). Allow it.
5. The tab shows "Application sent", the card moves to **Applied**, and the email is
   in your Gmail Sent folder.

---

## Request flow

### Drafting (Gemini)

```
Browser (ApplicationDraftPanel)
  -> GraphQL generateApplicationDraft(jobId)
       |
       v
Express (resolvers/application-drafts.ts)
  1. findSavedJobOrThrow: the job must be one of the user's saved jobs
  2. getJobMatchBreakdown: matching and missing skills, same as the match insight
  3. withMlRetry -> POST /draft/application on the ML service
  4. upsert ApplicationDraft (one per user + job, status DRAFT)
       |
       v
FastAPI (ml/app/routers/insight.py -> services/application_draft.py)
  Gemini with a JSON schema {subject, emailBody, coverLetter}
```

The prompt only allows facts from the user's profile text (`UserProfile.skillsText`)
and the user's name. Anything it can't know, such as the hiring manager's name or a
specific achievement, comes back as a `[placeholder]` for the user to fill in. The
send confirmation counts any placeholders still left. Missing skills are framed as
skills being learned, never as skills the user has.

Concurrent presses for the same job share one Gemini call (`inFlightDrafts`).

### Editing

`saveApplicationDraft(jobId, input)` stores the user's edits. It never sends anything,
and it refuses a draft that was already sent. **Regenerate Draft** and **Start New
Draft** call `generateApplicationDraft` again, which replaces the text (after a
confirmation dialog) but keeps the recipient.

### Sending (Gmail)

```
Browser
  1. Approve and Send -> form validation (recipient required) -> ConfirmDialog
  2. Send Application -> useGmailSendToken.requestToken()
       Google Identity Services token client, scope gmail.send + userinfo.email,
       include_granted_scopes (incremental consent; prompt only the first time)
  3. GraphQL sendApplicationDraft(jobId, input, gmailAccessToken)
       |
       v
Express (application-drafts.ts -> lib/gmail.ts)
  1. the draft must exist and still be DRAFT
  2. clean and validate input (one address, no line breaks in headers, length caps)
  3. verifyGmailAccessToken: POST to Google's tokeninfo, require
       aud == GOOGLE_CLIENT_ID, scope has gmail.send, email == signed-in user's email
  4. save the reviewed text, then POST users/me/messages/send (RFC 2822, UTF-8,
       base64; the cover letter follows the message after a "---" line)
  5. mark SENT + sentAt + gmailMessageId, PENDING -> APPLIED, log an "apply"
       interaction (weight 5, which feeds NCF)
```

---

## Why it's built this way

- **No stored Gmail tokens.** The browser gets a short-lived access token at the
  moment of approval and sends it with that one request. The server uses it once
  and never writes it to the database or logs. The token check uses a POST body, so
  the token never appears in a URL. So there is no refresh token to leak, no client
  secret to manage, and no token table to migrate.
- **Incremental consent.** Sign-in (Supabase Google OAuth) asks for basic profile
  scopes only. `gmail.send` is requested separately, the first time a user sends.
- **Own account only.** The token must belong to the email the user signed in with,
  so a draft can't be sent from someone else's mailbox.
- **Approval is always two steps.** The button opens a confirmation that names the
  recipient, the sender and any unfilled placeholders. Only **Send Application** in
  that dialog asks Google for the token and sends.
- **Recipient.** Most ATS postings have no email address and expect you to apply
  through the listing. If the description contains an address, it's offered as a
  one-click suggestion (`suggestedRecipient`) but never sent to on its own. When
  there's none, the user types one or uses **Copy Text** and applies on the listing.

---

## Files

| Layer | File |
|---|---|
| Gemini prompt | `ml/app/services/application_draft.py` |
| ML route | `ml/app/routers/insight.py` (`POST /draft/application`) |
| ML client | `apps/server/src/lib/ml-client.ts` (`applicationDraft`) |
| Resolvers | `apps/server/src/graphql/resolvers/application-drafts.ts` |
| Gmail token check + send | `apps/server/src/lib/gmail.ts` (tests: `gmail.test.ts`) |
| Schema | `apps/server/prisma/schema.prisma` (`ApplicationDraft`), `apps/server/src/graphql/schema.ts` |
| Shared types | `packages/shared/src/index.ts` (`ApplicationDraft*`) |
| Draft UI | `apps/web/modules/applications-page/components/sheet/application-draft-panel.tsx` |
| Google consent hook | `apps/web/modules/applications-page/hooks/use-gmail-send-token.ts` |
| Form schema | `apps/web/modules/applications-page/lib/draft-schema.ts` |

---

## Troubleshooting

| What the user sees | Cause | Fix |
|---|---|---|
| "Sending through Gmail isn't set up on this site yet" | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` missing | Set it and restart the web app |
| "Sending through Gmail is not set up on this server yet." | `GOOGLE_CLIENT_ID` missing on the server | Set it and restart the API |
| "This Gmail access was not granted to Angkop." | The two client IDs differ | Use the same Web client ID in both |
| Google window: "Access blocked" | Account isn't a test user, or the scope isn't on the consent screen | Add the test user / add `gmail.send` |
| Google window: "redirect_uri_mismatch" or origin error | Site origin not in Authorized JavaScript origins | Add the exact origin, including the port |
| "Could not open the Google window" | Pop-up blocked | Allow pop-ups for the site |
| "Choose the Google account you signed in with" | Picked a different Google account in the popup | Pick the signed-in account |
| "Gmail did not accept the request" | Gmail API not enabled, or the grant was revoked | Enable the Gmail API; send again to re-consent |
| "Could not write a draft" | ML service down or `GEMINI_API_KEY` missing (503) | Check the ML service logs |
| Removing an application fails | `ApplicationDraft` table not created yet | Apply the schema change (Setup step 1) |

---

## Notes for whoever touches this next

- There is **no daily cap** on draft generation yet, unlike the resume parser's
  Redis quota (`lib/resume-quota.ts`). Every Regenerate is a Gemini call. Reuse that
  quota pattern if usage grows.
- `ApplicationDraft` has no `id` in GraphQL, so Apollo can't normalize it. The panel
  writes each mutation result back into `APPLICATION_DRAFT_QUERY` with `writeQuery`.
- The browser must already have Google's script loaded when Send is clicked, or the
  pop-up gets blocked. `preload()` runs when the tab opens for that reason.
- Never add a path that sends without the confirmation dialog, and never request
  `gmail.send` at sign-in (see `CLAUDE.md`, Application Drafts & Sending).
