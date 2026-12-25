import assert from "node:assert/strict";
import { parseKey, refererAllowed, handleRequest } from "../src/index.js";

assert.equal(parseKey("/assets/images/a/b.webp"), "assets/images/a/b.webp");
assert.equal(parseKey("/other/x.webp"), null);
assert.equal(parseKey("/assets/images/../secret"), null);
assert.equal(parseKey("/assets/images/"), null);

assert.equal(refererAllowed(null, ["cuupham.github.io"]), true);
assert.equal(
  refererAllowed("https://cuupham.github.io/truyen/x", ["cuupham.github.io"]),
  true,
);
assert.equal(
  refererAllowed("https://evil.example/page", ["cuupham.github.io"]),
  false,
);

const env = {
  ALLOWED_REFERER_HOSTS: "cuupham.github.io",
  BUCKET: {
    async get(key) {
      if (key !== "assets/images/a.webp") return null;
      return {
        body: new Blob(["fake-webp"]).stream(),
        size: 9,
        httpEtag: '"abc"',
        httpMetadata: {},
      };
    },
    async head(key) {
      return key === "assets/images/a.webp"
        ? { size: 9, httpEtag: '"abc"', httpMetadata: {} }
        : null;
    },
  },
};

const ok = await handleRequest(
  new Request("https://x.workers.dev/assets/images/a.webp"),
  env,
  null,
);
assert.equal(ok.status, 200);
assert.equal(ok.headers.get("Content-Type"), "image/webp");
assert.equal(await ok.text(), "fake-webp");

const missing = await handleRequest(
  new Request("https://x.workers.dev/assets/images/nope.webp"),
  env,
  null,
);
assert.equal(missing.status, 404);

const hotlink = await handleRequest(
  new Request("https://x.workers.dev/assets/images/a.webp", {
    headers: { Referer: "https://evil.example/" },
  }),
  env,
  null,
);
assert.equal(hotlink.status, 403);

const post = await handleRequest(
  new Request("https://x.workers.dev/assets/images/a.webp", { method: "POST" }),
  env,
  null,
);
assert.equal(post.status, 405);

console.log("all worker tests passed");
