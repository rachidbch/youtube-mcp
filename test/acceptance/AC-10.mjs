// Against the prod public address: locked, complete, and fine behind a proxy.
import { behindProxy, lockedAndComplete } from "./_server.mjs";

export default async function check() {
  const base = process.env.YT_PROD_URL;
  const token = process.env.YT_PROD_TOKEN;
  if (!base || !token) throw new Error("set YT_PROD_URL and YT_PROD_TOKEN (securevault grant)");
  await lockedAndComplete(base, token, { exact: false });
  await behindProxy(base, token);
}
