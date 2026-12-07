// After `auth` with action `roll` and `confirm`, the old token gets 401 and the new one gets 200.
// Also: a roll without `confirm` must be refused and must leave the token unchanged.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import { INITIALIZE, JSON_HEADERS, withLocalServer } from "./_server.mjs";

async function callAuth(base, token, args) {
  const client = new Client({ name: "accept", version: "0.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("/mcp", base), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }),
  );
  try {
    return await client.callTool({ name: "auth", arguments: args });
  } finally {
    await client.close();
  }
}

async function statusWithToken(base, token) {
  const res = await fetch(new URL("/mcp", base), {
    method: "POST",
    headers: { ...JSON_HEADERS, Authorization: `Bearer ${token}` },
    body: INITIALIZE,
  });
  await res.body?.cancel();
  return res.status;
}

export default async function check() {
  await withLocalServer(async (base, token) => {
    const refused = await callAuth(base, token, { action: "roll", domain: "endpoint" });
    if (!refused.isError) throw new Error("roll without confirm: expected a refusal, got success");
    const unchanged = await statusWithToken(base, token);
    if (unchanged !== 200) throw new Error(`roll without confirm changed the token: original token now gets ${unchanged}`);

    const rolled = await callAuth(base, token, { action: "roll", domain: "endpoint", confirm: true });
    if (rolled.isError) throw new Error(`roll with confirm failed: ${JSON.stringify(rolled.content)}`);
    const newToken = rolled.structuredContent?.newToken;
    if (typeof newToken !== "string" || newToken.length < 32) throw new Error("roll response carries no newToken");
    if (newToken === token) throw new Error("roll returned the same token");

    const oldStatus = await statusWithToken(base, token);
    if (oldStatus !== 401) throw new Error(`old token: expected 401, got ${oldStatus}`);
    const newStatus = await statusWithToken(base, newToken);
    if (newStatus !== 200) throw new Error(`new token: expected 200, got ${newStatus}`);
  });
}
