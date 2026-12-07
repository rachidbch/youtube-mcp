// Without a token the server answers 401.
// With the server-made token it connects and lists exactly the anonymous tools, including `auth`.
import { lockedAndComplete, withLocalServer } from "./_server.mjs";

export default function check() {
  return withLocalServer((base, token) => lockedAndComplete(base, token));
}
