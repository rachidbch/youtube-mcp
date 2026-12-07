# youtube-mcp (rachidbch fork) — agent harness

Fork of granitebps/youtube-mcp, pushed to github.com/rachidbch/youtube-mcp.
A YouTube MCP server: metadata, transcripts, comments, search, playlists,
download URLs, and account-scoped data (playlists, home feed, notifications).

## Objectives

- Give agent consumers a coherent chain: channel -> playlists -> videos ->
  info/transcript/comments/download URL.
- Account data through the most robust surface available: Google's official
  Data API when one exists; InnerTube only where nothing official does.
- Never crash on YouTube's shape changes: degrade to nulls/empty + notes.

## Ubiquitous language

- InnerTube: YouTube's private API; the surface youtubei.js speaks.
- PO token: Google's proof-of-origin attestation; missing tokens gate
  streaming URLs (why download links use the ANDROID client identity).
- LockupView: modern InnerTube page-rendering block; read structurally,
  never assume fields (duration lives in thumbnail badges, may be absent).
- Auth: ONE auth tool with domains endpoint (server-owned bearer token,
  file-managed, rolls instantly) / google (Data API consent) / feed
  (InnerTube device-code). Completing google auth rolls the endpoint token
  (response carries the new one).
- Install shapes: anonymous (no YT_GOOGLE_* env) vs client-configured
  (YT_GOOGLE_CLIENT_ID/SECRET set; token optional, runtime-rolled).
- Data API key path: upstream's optional official route for video info,
  comments and search (`YT_PROVIDER=api` + `YOUTUBE_API_KEY`). Off by
  default; the free path always works without it.

## Agent loop

The plan is the truth, not memory (ADR-007).

1. `npm run accept`. Take the first red auto criterion in PLAN.md (FAIL or UNWRITTEN).
2. Red first: if UNWRITTEN, write its check (test/acceptance/AC-nn.mjs) and
   watch it fail for the right reason.
3. Smallest change in src/ to turn it green; house conventions: one file per
   tool in src/tools/, fetchers in src/utils/, errors via YouTubeError
   taxonomy, runWithDeadline + extra.signal on every network path.
4. `npm run accept -- AC-nn`, then full `npm run accept`: no regression.
5. HISTORY.md one-liner per criterion turned green; ADR.md when a decision
   concludes.
6. Commit on a `codex/` branch and open a draft PR; never push `main`
   directly. CI and Release workflows must go green (`gh run list`).
7. Repeat. When no auto criterion is red, stop with Goal/Done/Next/Needs you.

A commit is done only when `npm run accept` is green on every auto criterion.
Commit plain messages, no agent co-author. CI and Release workflows must go
green (`gh run list`).

## Standing rules

- The plan is the owner's: never edit a criterion's statement or Kind in
  PLAN.md without approval. Writing or fixing its check is the agent's, and
  a check must test the outcome, never be weakened to pass.
- Never run `--gated`, deploy, force-push or touch prod without the owner's go.
- A criterion still red after 3 attempts: stop and report the observation,
  two candidate causes, what distinguishes them, and what you need.
- This file is structure only: identity, vocabulary, loop, map. Task goals
  and criteria live in PLAN.md, never here.

## Territory map

- src/index.ts: tool registration; install shape decides tool count
  (anonymous 12, client-configured 14). Do not break the count tests
  (test/stdio.test.mjs, scripts/check-install.mjs expected lists).
- src/utils/youtube-api.ts: anonymous fetchers + caches. google-account.ts:
  Data API + auth state machine. youtube-feed.ts: InnerTube session,
  feed/notifications (defensive parsing by mandate).
- scripts/check-*.mjs: upstream's release verification; fork edits allowed
  (expected tool list already diverges).
- Upstream merge: upstream/main still ships the broken post-connect
  sessionId check; our onsessioninitialized fix must survive every merge
  (see HISTORY 2026-07-05). Check upstream changes to src/index.ts twice.
- Deployment: instance `local:youtube-mcp` on this machine (ivps; NOT
  cloudai). systemd unit `youtube-mcp`, port 8443, published by Tailscale
  Funnel at https://youtube-mcp.komodo-everest.ts.net. Code is a git clone
  of `main` at /opt/youtube-mcp; the server-owned token and account state
  live in /var/lib/youtube-mcp. Deploy is owner-gated and merges to `main`
  first. Inspect with `ivps exec local:youtube-mcp -- <cmd>`; never run
  `tailscale serve` or `funnel` inside it (exposure is managed by ivps).
- scratchpad/: throwaway specs; not shipped.
- PLAN.md: the current plan (goal + acceptance criteria, one `## AC-nn`
  section each). test/acceptance/AC-nn.mjs: one check per criterion.
  scripts/accept.mjs: the runner (`npm run accept [-- AC-nn] [-- --gated]`).

## Gates

- HISTORY.md: timeline, one-liners per event.
- ADR.md: concluded decisions only; never edit past ADRs.
- PLAN.md: owner-approved criteria; `npm run accept` green on every auto
  criterion before any commit is called done.
- CHANGELOG.md is upstream's release artifact: never edit.
