// A request carrying X-Forwarded-For gets 200, not 500 (the bug live on prod today).
import { behindProxy, withLocalServer } from "./_server.mjs";

export default function check() {
  return withLocalServer(behindProxy);
}
