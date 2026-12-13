import assert from "node:assert/strict";
import test from "node:test";
import { matchesPage } from "../scripts/matches-page.js";

test("allow Cloudflare additions without ignoring changed body attributes or content", () => {
  const local = '<body class="setup"><main>Timer</main></body>';
  const live = local
    .replace("<main>", '<a href="https://neobrew.tmcowork.com/cdn-cgi/content?id=1"></a><main>')
    .replace("</body>", "<script>window.__CF$cv$params={}</script></body>");
  assert.ok(matchesPage(local, local));
  assert.ok(matchesPage(local, live));
  assert.ok(!matchesPage(local, live.replace('class="setup"', "hidden")));
  assert.ok(!matchesPage(local, live.replace("Timer", "Old")));
});
