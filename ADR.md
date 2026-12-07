# ADR — youtube-mcp fork

## ADR-001: Fork mission — playlist chain + download URL + account data

Status: accepted (2026-10-14)

Context: upstream exposes 5 video-scoped tools; the owner wants an agent to
walk channel -> playlists -> videos -> per-video details and downloads, plus
the owner's own playlists.

Decision: add list_channel_playlists, get_playlist_videos,
get_video_download_url, get_video_info.url on the anonymous surface; account
surfaces added later (ADR-004).

Consequences: 8 anonymous data tools; LockupView read structurally with
nullable fields; download URLs restricted to muxed (360p typical) because
YouTube gates adaptive URLs behind PO tokens.

## ADR-002: Merge upstream 1.0.1; keep session fix; land trust proxy

Status: accepted (2026-10-14)

Context: upstream shipped error taxonomy, abort infra, tests, CI. Local fix
890dad3 (onsessioninitialized) fixed a registration race; its message claimed
a trust-proxy fix that was never committed (live ERR_ERL 500s through
Tailscale Funnel).

Decision: merge upstream (clean); our session hunk survives because upstream
never touched it — upstream still ships the broken pattern, so every future
merge must re-verify it. Land app.set("trust proxy", 1) as b408952.

Consequences: SDK 1.32.1, youtubei.js 18.1.0, 91 inherited tests; deploy must
run npm install to pick dependency updates (pending pkg review).

## ADR-003: Stay on youtubei.js; unpin; never-crash rule; yt-dlp deferred

Status: accepted (2026-10-14)

Context: LockupView reads and ANDROID-client download URLs are fragile. yt-dlp
is the most robust extractor (community-maintained client rotation, PO-token
plugin ecosystem); youtubei.js tracks the same research (same author as
BgUtils) but was exact-pinned so fixes never reached us.

Decision: robust-first — official surfaces where they exist; fragile surfaces
allowed only when no robust option exists, wrapped in defensive parsing that
degrades to nulls/empty + notes, never crashes. Unpin youtubei.js to ^18.1.0.
yt-dlp subprocess for download URLs deferred until the current ANDROID path
actually breaks (flip to it then).

Consequences: android_vr/web/ios URLs verified unusable (403/absent) —
ANDROID muxed is the only working direct-link path today.

## ADR-004: Auth architecture — official API + agent-driven state machine

Status: accepted (2026-10-14)

Context: owner wants their playlists (private included), liked list;
optionally home feed and notifications. Google's Data API covers playlists
but has NO home feed (deprecated) and NO notifications.

Decision: two separate one-time consents, both agent-drivable:
1. Account auth: Data API v3, scope youtube.readonly, refresh token in a
   0600 state file (YT_AUTH_STATE_FILE); get_auth_status/start_auth/
   complete_auth/reset_auth state machine (not_configured ->
   not_authenticated -> consent_pending -> authenticated / expired).
2. feedAuth: InnerTube device-code login (start_feed_auth) for
   get_my_feed/get_my_notifications — ADR-003's fragile-by-necessity case.

Watch Later is unobtainable: Google's API never serves WL; documented, not
worked around. Install-time env decides install shape (anonymous vs
client-configured); invalid combos fail fast at startup.

Consequences: anonymous = 15 tools, client-configured = 17; tokens never in
the repo; reset_auth clears both sessions.

## ADR-005: Version policy — sync package.json + lockfile + server.json

Status: accepted (2026-10-14)

Context: fork leaned toward bumping package.json only; upstream's
release-contract test enforces version equality across package.json,
package-lock.json, and server.json.

Decision: bump all (server.json both fields) via npm version + npm install.
CHANGELOG.md stays untouched (upstream's; only required per release tag).

Consequences: small merge friction in three files; CI stays green.

## ADR-006: Server-owned endpoint token + single auth tool

Status: accepted (2026-10-14)

Context: API_TOKEN env was invisible to installing agents and unchangeable
without a unit edit; auth had sprawled to five tools.

Decision: the server generates, owns, and rolls its HTTP token (file mode 600,
YT_TOKEN_FILE; logged as [ENDPOINT TOKEN] at first start; API_TOKEN env
ignored). One `auth` tool (action x domain) replaces the five auth tools;
every response returns full state + next actions. Completing google auth
rolls the endpoint token instantly (asymmetry: feed completion is async and
cannot hand a new token to anyone, so it does not roll). Roll/reset require
confirm=true; 401 bodies hint that a roll may have happened.

Consequences: anonymous = 11 tools, client-configured = 13. cloudify pkg
must surface the token line/file post-install (parked).

## ADR-007: Plan-driven development with runnable acceptance checks

Status: accepted (2026-12-07); criteria in PLAN.md approved by the owner (2026-12-07)

Context: work was tracked by handoffs and memory; "finished" was ambiguous (code pushed vs proven on a host). The owner wants a one-command goal loop with clear verifiables, and AGENTS.md kept structural (loaded every session), not task-specific.

Decision: the task plan lives in PLAN.md: the goal, the goal command, and numbered criteria (AC-nn), each an observable outcome, Kind auto or gated. Each check is one file, test/acceptance/AC-nn.mjs. `npm run accept` (scripts/accept.mjs) runs the checks and prints AUTO OPEN, AUTO DONE or ALL DONE (PASS or OPEN for a single criterion). AGENTS.md holds the loop and the standing rules only, and points at PLAN.md. The goal loop runs until no auto criterion is red. Gated criteria (prod, real Google account) need the owner's go. Criterion statements are owner decisions; checks are agent work.

Consequences: a criterion without a written check counts red (UNWRITTEN), so red-first is enforced. The plan, not handoffs, is the source of truth for what is done. PLAN.md is task-specific: replace or remove it with the task, and AGENTS.md stays valid because it never names a task.

## ADR-008: Merge upstream 1.1.1; free route stays the default

Status: accepted (2026-12-07); direction set by the owner (merge upstream by default unless it forces paid-only routes)

Context: upstream added an optional official YouTube Data API route (video info, comments, search) that needs an API key and has a daily quota, plus a `get_server_info` tool. The fork's rule is to ride free as long as possible.

Decision: merge all of upstream 1.1.1. The keyed route merges but stays off: it turns on only through configuration (`YT_PROVIDER=api` plus `YOUTUBE_API_KEY`), and the server refuses to start if the provider is `api` without a key. Without those two settings nothing changes for users. On conflict, the fork's session fix (`onsessioninitialized`) and its features win; where the fork and upstream differed only in shape (no `url` on video info), upstream wins.

Consequences: anonymous installs list 12 tools, client-configured 14. The README documents the keyed route and its quota. Upstream still ships its broken post-connect session check, so every later merge must re-check `src/index.ts`.

## ADR-009: Never cache an empty search page

Status: accepted (2026-12-08); approved by the owner

Context: search results are cached for 15 minutes per exact set of arguments. On the first prod start after a deploy, one search returned rows whose fields were all empty, and the cache then served those blank rows to every identical search for the full 15 minutes. The cause of the empty rows is not proven; the likely one is a weak first YouTube session that the library falls back to silently.

Decision: a search page is stored in the cache only when it holds at least one result. An empty page is still returned to the caller, but the next identical search asks YouTube again.

Consequences: a real "no results" answer costs one YouTube request per call instead of being cached, which is acceptable because such answers are rare. The check for this is the criterion "an empty search page is never cached" (AC-06). The two deliberate empty pages for a channel without playlists are unaffected: they are a true answer, not a failure.
