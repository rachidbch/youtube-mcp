// Build plus every offline test passes.
import { npm } from "./_server.mjs";

export default async function check() {
  await npm(["test"], "npm test");
}
