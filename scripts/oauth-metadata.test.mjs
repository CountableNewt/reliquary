import { test } from "node:test";
import assert from "node:assert/strict";
import { oauthMetadata } from "./oauth-metadata.mjs";

test("metadata is origin-bound and grants only the private journal Space", () => {
  const metadata = oauthMetadata("https://journal.example");
  assert.equal(
    metadata.client_id,
    "https://journal.example/oauth-client-metadata.json",
  );
  assert.deepEqual(metadata.redirect_uris, ["https://journal.example/"]);
  assert.match(
    metadata.scope,
    /^atproto space:at\.reliquary\.journal\?authority=self&/,
  );
  assert.equal(metadata.scope.includes("repo:"), false);
  assert.match(metadata.scope, /&action=update&/);
  assert.match(metadata.scope, /&action=delete&/);
});
test("rejects insecure or non-origin metadata URLs", () => {
  for (const value of [
    "http://journal.example",
    "https://user:pass@journal.example",
    "https://journal.example/subpath",
    "https://journal.example?query",
    "https://journal.example#hash",
  ]) {
    assert.throws(() => oauthMetadata(value));
  }
});
