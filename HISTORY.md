# youtube-mcp — project timeline (rachidbch fork)

## 2026-12-08 - Empty search pages are no longer cached (ADR-009)

- Criterion "an empty search page is never cached" (AC-06) green. Its check
  reproduces the prod incident offline and was red before the fix.
- Owner also approved correcting the harness deployment entry: prod is
  instance `local:youtube-mcp` on this machine, not cloudai.

## 2026-12-07 - Deployed 1.1.1 to prod; verified end to end on the public address

- Prod is instance `local:youtube-mcp` (this machine, systemd unit
  `youtube-mcp`, port 8443, published by Tailscale Funnel). It is NOT on
  cloudai: the earlier note was wrong.
- Was: 1.0.0 from 2026-07-05, 5 tools, token in plain text in the unit file,
  no proxy fix. Now: 1.1.1 (merge commit 2c64302), 12 tools, server-owned
  token in `/var/lib/youtube-mcp/token`.
- PR #1 merged into `main` first, so prod runs exactly the tested tree.
- Proven on the public address: no token 401, wrong token 401, good token
  plus `X-Forwarded-For` 200 (the old 500), 12 tools, and real data through
  channel -> playlists -> playlist videos, video info, transcript (61
  segments), comments, search, download URL. Gated prod criterion (AC-10)
  PASS via `npm run accept -- --gated` run inside the instance.
- The proxy 500 was real but rare: 9 occurrences ever (3 per service start
  on 2026-09-30, 10-13, 11-18), none from steady traffic.
- Finding, open: the first search after one start returned rows with every
  field empty, and the 15-minute search cache kept serving them. A restart
  cleared it and it did not recur in later starts. Likely a poor first
  YouTube session handshake that the library falls back from silently; not
  proven. An empty page should never be cached.
- Rollback kept: instance snapshot `pre-deploy-20261207`, plus
  `/root/backup-pre-deploy-20261207` inside the instance.
- Security note: the old token was printed into a session transcript when
  the unit file was read. It is retired: the new build ignores it and
  generates its own.

## 2026-12-07 - Upstream 1.1.1 merged; all automatic criteria green (ADR-008)

- Merged upstream/main ba4dbf7 (3 commits): optional Data API provider,
  `get_server_info`, version 1.1.1. Nine files conflicted, resolved by hand.
- Kept from the fork: session fix (`onsessioninitialized`), playlist and
  channel features, language ranking, single `auth` tool, no `url` on video
  info (owner: do as upstream).
- Result: anonymous 12 tools, client-configured 14; offline suite 124/124;
  `npm run accept` prints AUTO DONE (PASS 5, FAIL 0, GATED 3).
- Open defect, not in the plan: about 25 sign-in messages and the
  `nextAction` field still name four removed tools (`get_auth_status`,
  `start_auth`, `complete_auth`, `reset_auth`). An agent that obeys them
  asks for a tool that does not exist. Needs an owner decision.
- `.gitignore` now covers the server's default token file
  (`.youtube-mcp-token`) and its temp writes. A local test run left one in
  the repo root with no ignore rule; it was never committed and was trashed.

## 2026-12-07 - Plan-driven workflow adopted (ADR-007)

- PLAN.md (goal + 8 criteria, approved by the owner the same day), one
  check per criterion in test/acceptance/, `npm run accept` runner.
  AGENTS.md stays structural: loop and standing rules only.
- Baseline: AC-01..03 green; upstream-merge (AC-04) red; token-roll (AC-05)
  unwritten; prod/Google criteria (AC-10..12) gated.
- Owner decisions 2026-12-07: no Stop hook (too invasive; the loop text
  carries the command). Work lands on a `codex/` branch with a draft PR,
  never pushed straight to `main`.
- Token-roll criterion (AC-05) green: check drives `auth` roll over HTTP
  (refused without confirm, old token 401, new token 200); proven red on a
  copy with the roll disabled.

## 2026-12-06 - Twin-dispatch attempt blocked at controller init

- cloudify on cloudai was never initialized (zero credentials; `cloudify
  hosts` dies with a raw find error). 2 UX gaps reported to owner
  (fresh-machine error message; interactive-only setup lane).
- Twin validation of pkg 2.0.0 (instance `youtube`) awaits the owner's
  init choice; prod untouched.

## 2026-10-14 - Server-owned endpoint token + single auth tool

- API_TOKEN env ignored; token generated, file-stored (mode 600, YT_TOKEN_FILE),
  logged as [ENDPOINT TOKEN] at first start; auth(action=roll, confirm)
  rotates instantly; google-auth completion auto-rolls (response carries
  the new token; feed completion async so no roll there). 401 body hints.
- Five auth tools folded into one semantic auth tool (action x domain);
  anonymous 11 tools, client-configured 13. ADR-006.

## 2026-10-14 - Docs pass: AGENTS.md + ADR.md created, README fork section current

- AGENTS.md: project identity, ubiquitous language, agent loop, territory
  map, gates. ADR.md: ADR-001..005 (mission, merge+session-fix, robustness
  rule/youtubei.js, auth architecture, version policy). README fork section
  now lists all tools + both install shapes. Spec marked implemented.

## 2026-10-14 - Home feed + notifications on InnerTube (never-crash rule)

- No official API exists -> fragile surface accepted, wrapped robust:
  start_feed_auth (device-code login), get_my_feed, get_my_notifications;
  state in get_auth_status.feedAuth; reset_auth clears it too.
- Defensive parsing: shape surprises degrade to empty + note; auth gaps
  return actionable guidance; server never crashes. 15 tools anonymous.

## 2026-10-14 - Auth as an agent-driven state machine

- Replaced the env-all-or-nothing auth with a runtime state machine exposed
  as 4 always-registered tools: get_auth_status (authoritative: always
  re-verifies the refresh token), start_auth (consent URL + nonce, 15min
  TTL), complete_auth (accepts the pasted localhost redirect URL or bare
  code; exchanges server-side; stores token in YT_AUTH_STATE_FILE, mode 600,
  atomic), reset_auth (confirm-gated; revokes at Google best-effort).
- States: not_configured / not_authenticated / consent_pending /
  authenticated / expired, each with nextAction + agent-executable
  instructions. Covers first auth, expiry (revoked token), and rolls
  (complete_auth overwrites the stored token without restart).
- Install shapes verified by spawn: anonymous = 12 tools (8 public + 4 auth),
  client-configured = 14 (+2 account tools). Invalid env combos still
  fail fast at startup.
- 112 tests offline; lifecycle test walks the full machine including the
  cached-access-token-masks-revocation gap (status now forces a probe).

## 2026-10-14 - Authenticated mode: "my playlists" via Google OAuth (1.1.0)

- Install-time modes: anonymous (default, 8 tools) vs authenticated
  (YT_GOOGLE_CLIENT_ID/SECRET/REFRESH_TOKEN all set -> +2 account tools;
  partial config refuses startup). Documented in README + .env.example.
- list_my_playlists: created playlists (any privacy, with counts + privacy
  status) + Liked + Uploads via official YouTube Data API v3 (youtube.readonly).
  get_my_playlist_videos: ordered items with position/addedAt; dead entries
  filtered. Watch Later: absent by design - Google's API never serves WL.
- Token manager: refresh-token -> access-token, cached ~1h, single-flight,
  one retry on stale-token 401; invalid_grant -> ACCESS_BLOCKED with re-login
  guidance. scripts/google-oauth-login.mjs: one-time consent helper
  (loopback flow, verifies the token before printing it).
- Verified: 108 tests offline (incl. mocked Google endpoints); anonymous
  spawn = 8 tools, auth'd spawn = 10, partial = refuses to start.
  Live E2E pending the owner's Google consent (deploy is pkg-gated).

## 2026-10-14 - Playlist affordances + download URL (1.1.0)

- 3 new tools: list_channel_playlists, get_playlist_videos,
  get_video_download_url; get_video_info gained `url`. Chain:
  channel -> playlists -> videos -> info/transcript/comments/download.
- New error codes: CHANNEL_UNAVAILABLE, PLAYLIST_UNAVAILABLE,
  DOWNLOAD_UNAVAILABLE. New utils: parse-channel-id, parse-playlist-id.
- youtubei 18 reality (probed live): channel playlists and playlist videos
  render as LockupView nodes read structurally; muxed direct download URLs
  only come from the ANDROID client (WEB/IOS are PO-token-gated, 403 on
  fetch); 'best' muxed is typically 360p (itag 18). Signed URLs ~6h.
- Verified locally E2E over raw MCP/HTTP (8 tools, pagination no-repeat,
  curl -I on download URL -> 200 video/mp4). Not deployed (owner-gated).

## 2026-10-14 - Merged upstream 1.0.1 + landed missing trust proxy fix

- Merged upstream/main (d3414b2): SDK 1.32.1, youtubei.js 18.1.0, error
  codes layer (errors.ts), abort/cancellation, TTL cache extraction,
  transcript pagination, test suite (91 tests), CI + release infra.
- 890dad3's message claimed `app.set("trust proxy", 1)` but never
  committed it; live journal showed ERR_ERL_UNEXPECTED_X_FORWARDED_FOR
  500s through Tailscale Funnel. Landed in b408952.
- Session fix (onsessioninitialized) survived the merge; upstream still
  ships the broken post-connect `sessionId` check.

## 2026-07-05 - Streamable HTTP session registration bug fixed

**Problem:** mcpc clients (and PA's manage_mcp_server) could not connect.
`tools/list` and `tools/call` returned "Server not initialized" after a
successful `initialize`.

**Root cause:** `src/index.ts` ~line 142 checked `transport.sessionId`
immediately after `mcpServer.connect(transport)` and stored the transport
in the `transports` Map. But `sessionId` is set DURING `handleRequest()`,
not during `connect()`. So the check always failed — the transport was
never registered. The next request (the `initialized` notification) found
no existing transport and failed.

**Fix:** Replaced the broken pattern with the SDK's `onsessioninitialized`
callback (see SDK example at
`sseAndStreamableHttpCompatibleServer.js`). The transport is now stored
when the session initialization COMPLETES, not before.

**Also fixed:** `app.set("trust proxy", 1)` after `createMcpExpressApp`.
Without this, `express-rate-limit` throws `ValidationError` on
`X-Forwarded-For` headers (added by Tailscale Funnel).
