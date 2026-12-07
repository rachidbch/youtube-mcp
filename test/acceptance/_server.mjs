// Shared pieces for the acceptance checks. Not named *.test.mjs on purpose:
// the offline suite runs that pattern, and these checks must stay separate
// because some criteria are red until the work is done.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { npmCommand } from "../../scripts/npm-command.mjs";

export const root = fileURLToPath(new URL("../..", import.meta.url));

// The tools an anonymous install must list (no YT_GOOGLE_* env, no provider key).
export const ANONYMOUS_TOOLS = [
  "auth",
  "get_my_feed",
  "get_my_notifications",
  "get_playlist_videos",
  "get_server_info",
  "get_transcript_languages",
  "get_video_comments",
  "get_video_download_url",
  "get_video_info",
  "get_video_transcript",
  "list_channel_playlists",
  "search_youtube",
];

export const JSON_HEADERS = {
  "Content-Type": "application/json",
  Accept: "application/json, text/event-stream",
};

export const INITIALIZE = JSON.stringify({
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "accept", version: "0.0.0" },
  },
});

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitReady(base) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(new URL("/mcp", base), { method: "POST", headers: JSON_HEADERS, body: INITIALIZE });
      await res.body?.cancel();
      return;
    } catch {
      await pause(200);
    }
  }
  throw new Error("server did not start within 20s");
}

/** Start a fresh local server in anonymous mode and run `check(base, token)` against it. */
export async function withLocalServer(check) {
  if (!existsSync(join(root, "dist/index.js"))) throw new Error("dist/ missing: run npm run build");
  const tmpRoot = join(homedir(), "tmp");
  mkdirSync(tmpRoot, { recursive: true });
  const tmpDir = mkdtempSync(join(tmpRoot, "accept-"));
  const tokenFile = join(tmpDir, "token");
  const port = await freePort();
  const env = { ...process.env, PORT: String(port), HOST: "127.0.0.1", YT_TOKEN_FILE: tokenFile };
  for (const key of Object.keys(env)) if (key.startsWith("YT_GOOGLE_")) delete env[key];
  const child = spawn(process.execPath, ["dist/index.js", "--http"], { cwd: root, env, stdio: "ignore" });
  try {
    const base = `http://127.0.0.1:${port}`;
    await waitReady(base);
    await check(base, readFileSync(tokenFile, "utf8").trim());
  } finally {
    child.kill("SIGTERM");
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

/** The server must answer 401 without a token, and list exactly the anonymous tools with one. */
export async function lockedAndComplete(base, token, { exact = true } = {}) {
  const url = new URL("/mcp", base);
  const anonymous = await fetch(url, { method: "POST", headers: JSON_HEADERS, body: INITIALIZE });
  await anonymous.body?.cancel();
  if (anonymous.status !== 401) throw new Error(`no token: expected 401, got ${anonymous.status}`);
  const client = new Client({ name: "accept", version: "0.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${token}` } } }),
  );
  try {
    const names = (await client.listTools()).tools.map((tool) => tool.name).sort();
    const missing = ANONYMOUS_TOOLS.filter((name) => !names.includes(name));
    if (missing.length) throw new Error(`missing tools: ${missing.join(", ")}`);
    if (exact && names.length !== ANONYMOUS_TOOLS.length) {
      throw new Error(`expected ${ANONYMOUS_TOOLS.length} tools, got ${names.length}: ${names.join(", ")}`);
    }
  } finally {
    await client.close();
  }
}

/** A request carrying X-Forwarded-For (as a proxy adds) must get 200, not 500. */
export async function behindProxy(base, token) {
  const res = await fetch(new URL("/mcp", base), {
    method: "POST",
    headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}`, "X-Forwarded-For": "203.0.113.9" },
    body: INITIALIZE,
  });
  await res.body?.cancel();
  if (res.status !== 200) throw new Error(`X-Forwarded-For request got ${res.status}, expected 200`);
}

/** Run `npm <args>` in the project and return the result; fails the check when npm fails. */
export function npm(args, what) {
  const invocation = npmCommand(args);
  const result = spawnSync(invocation.command, invocation.args, { cwd: root, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`${what} failed\n${(result.stdout + result.stderr).split("\n").slice(-40).join("\n")}`);
  }
}
