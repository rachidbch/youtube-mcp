// `upstream/main` is an ancestor of HEAD, and `src/index.ts` still registers
// sessions with `onsessioninitialized`.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { root } from "./_server.mjs";

export default function check() {
  const ancestor = spawnSync("git", ["merge-base", "--is-ancestor", "upstream/main", "HEAD"], { cwd: root });
  if (ancestor.status !== 0) throw new Error("upstream/main is not merged into HEAD (git fetch upstream first)");
  if (!readFileSync(join(root, "src/index.ts"), "utf8").includes("onsessioninitialized")) {
    throw new Error("session fix (onsessioninitialized) missing from src/index.ts");
  }
}
