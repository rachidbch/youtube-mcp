// Runs the acceptance checks (test/acceptance/AC-nn.mjs) listed in PLAN.md.
// Usage: npm run accept [-- AC-nn] [-- --gated]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { root } from "../test/acceptance/_server.mjs";

function readPlan() {
  return readFileSync(join(root, "PLAN.md"), "utf8")
    .split(/^## /m)
    .filter((section) => section.startsWith("AC-"))
    .map((section) => ({
      id: section.split(" ")[0],
      title: section.split("\n")[0].slice(section.indexOf(" ") + 1),
      kind: /^Kind: (\w+)/m.exec(section)?.[1],
    }));
}

const args = process.argv.slice(2);
const includeGated = args.includes("--gated");
const only = args.find((arg) => /^AC-\d+$/.test(arg));
const plan = readPlan();
const available = new Set(readdirSync(new URL("../test/acceptance", import.meta.url)).filter((name) => /^AC-\d+\.mjs$/.test(name)).map((name) => name.slice(0, -4)));
const ledger = plan.filter((item) => !only || item.id === only);
if (ledger.length === 0) {
  console.error(`no criterion matches ${only ?? "(empty plan)"}`);
  process.exit(2);
}

const tally = { PASS: 0, FAIL: 0, UNWRITTEN: 0, GATED: 0 };
for (const item of ledger) {
  const written = available.has(item.id);
  let status;
  let detail = "";
  if (item.kind !== "auto" && item.kind !== "gated") {
    status = "FAIL";
    detail = "\n     Kind must be auto or gated";
  } else if (item.kind === "gated" && !includeGated) {
    status = "GATED";
  } else if (!written) {
    status = "UNWRITTEN";
  } else {
    try {
      const { default: check } = await import(`../test/acceptance/${item.id}.mjs`);
      await check();
      status = "PASS";
    } catch (error) {
      status = "FAIL";
      detail = `\n     ${String(error instanceof Error ? error.message : error).replaceAll("\n", "\n     ")}`;
    }
  }
  tally[status] += 1;
  console.log(`${status.padEnd(9)} ${item.id} ${item.title}${detail}`);
}

const red = tally.FAIL + tally.UNWRITTEN;
const summary = `PASS ${tally.PASS}, FAIL ${tally.FAIL}, UNWRITTEN ${tally.UNWRITTEN}, GATED ${tally.GATED}`;
const verdict = only ? (red > 0 ? "OPEN" : "PASS") : red > 0 ? "AUTO OPEN" : tally.GATED > 0 ? "AUTO DONE" : "ALL DONE";
console.log(`${verdict} (${summary})`);
process.exit(red === 0 ? 0 : 1);
