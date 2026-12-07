# PLAN - merge upstream 1.1.1 and get the fork live

Status: ACTIVE since 2026-12-07.
Approved by the owner on 2026-12-07.
Changing a criterion's statement or Kind needs a new owner approval.

## Goal

Make every automatic criterion below pass.
The loop is the agent loop in AGENTS.md.
Done when `npm run accept` exits 0 and prints AUTO DONE (the gated criteria remain the owner's call) or ALL DONE.

Goal command: `/goal Make every automatic criterion in PLAN.md pass (loop in AGENTS.md)`.

## How it works

Each criterion is an observable outcome, in this file.
Its check is a file in `test/acceptance/` named after it (`AC-04.mjs`).
`npm run accept` runs the checks and prints one line per criterion.
Kind `auto`: the agent runs it freely.
Kind `gated`: touches prod or a real Google account.
It needs the owner's go, then `npm run accept -- --gated`.
A criterion with no check file yet reports UNWRITTEN and counts as red.

## Scope note

Upstream's keyed path (official YouTube Data API) merges in but stays off by default.
Turning it on is configuration only: `YT_PROVIDER=api` plus `YOUTUBE_API_KEY`.

## AC-01 Offline suite is green
Kind: auto
Build plus every offline test passes (`npm test`).

## AC-02 The HTTP server is locked and complete
Kind: auto
Without a token the server answers 401.
With the server-made token it connects and lists exactly the 12 anonymous tools, including `auth` and `get_server_info`.

## AC-03 It works behind a proxy
Kind: auto
A request carrying `X-Forwarded-For` gets 200, not 500 (the bug live on prod today).

## AC-04 Upstream is merged and the session fix survives
Kind: auto
`upstream/main` is an ancestor of HEAD, and `src/index.ts` still registers sessions with `onsessioninitialized`.

## AC-05 Token roll works
Kind: auto
After `auth` with action `roll` and `confirm`, the old token gets 401 and the new one gets 200.

## AC-06 An empty search page is never cached
Kind: auto
When YouTube answers a search with no usable result, the next identical search asks YouTube again instead of serving the empty page again.

## AC-10 Prod runs the new build
Kind: gated
Against the prod public address, AC-02 and AC-03 pass.
Needs: owner go to deploy, `YT_PROD_URL`, `YT_PROD_TOKEN` (securevault grant).

## AC-11 My own playlists come back from a real Google account
Kind: gated
After the Google Console setup and first consent, the account playlists tool lists the owner's playlists.

## AC-12 Home feed and notifications answer
Kind: gated
With a signed-in account, each returns items or an actionable note, never a crash.
