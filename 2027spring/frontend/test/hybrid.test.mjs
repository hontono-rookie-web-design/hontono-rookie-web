import assert from "node:assert/strict";
import test from "node:test";
import { StaticAssetsCacheAdapter } from "@vinext/cloudflare/cache/static-assets-adapter.runtime";
import { DefaultCdnCacheAdapter } from "vinext/shims/cdn-cache";
import createHybridCache from "../src/cache/hybrid.ts";

// Stub adapter methods only. No Worker, network or private build variables are required.
// アダプターのメソッドだけを置き換え、Worker・通信・非公開のビルド変数に依存しない。
function setEnv(t, key, value) {
  const previous = process.env[key];
  process.env[key] = value;
  t.after(() => {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  });
}

function setup(t, staticValue = null, runtimeValue = null) {
  setEnv(t, "VINEXT_PRERENDER", "0");
  const assets = t.mock.method(StaticAssetsCacheAdapter.prototype, "get", async () => staticValue);
  const runtime = t.mock.method(DefaultCdnCacheAdapter.prototype, "get", async () => runtimeValue);
  const cache = createHybridCache({ env: { ASSETS: { fetch: assert.fail } } });
  return { cache, assets, runtime };
}

const value = { kind: "APP_PAGE", html: "runtime" };
const ctx = { tags: ["list"], cacheControl: { revalidate: 60, expire: 90 } };

test("packaged results take precedence without a runtime read", async (t) => {
  const hit = { value: { ...value, html: "static" }, lastModified: 1 };
  const { cache, assets, runtime } = setup(t, hit, { value, lastModified: 2 });
  assert.equal(await cache.get("page", ctx), hit);
  assert.deepEqual(assets.mock.calls[0].arguments, ["page", ctx]);
  assert.equal(runtime.mock.callCount(), 0);
});

for (const state of ["fresh", "stale", "expired", "missing"]) {
  test(`static miss preserves runtime result: ${state}`, async (t) => {
    const result = state === "missing" ? null : {
      value, lastModified: 2, cacheControl: ctx.cacheControl,
      ...(state === "fresh" ? {} : { cacheState: state }),
    };
    const { cache, runtime } = setup(t, null, result);
    assert.equal(await cache.get("page", ctx), result);
    assert.deepEqual(runtime.mock.calls[0].arguments, ["page", ctx]);
    assert.equal(cache.ownsBackgroundRevalidation, true);
  });
}

test("writes and tag invalidation preserve all arguments", async (t) => {
  const { cache } = setup(t);
  const set = t.mock.method(DefaultCdnCacheAdapter.prototype, "set", async () => {});
  const invalidate = t.mock.method(DefaultCdnCacheAdapter.prototype, "revalidateTag", async () => {});
  await cache.set("page", value, ctx);
  await cache.revalidateTag(ctx.tags, { expire: 3 });
  assert.deepEqual(set.mock.calls[0].arguments, ["page", value, ctx]);
  assert.deepEqual(invalidate.mock.calls[0].arguments, [ctx.tags, { expire: 3 }]);
});

test("prerendering needs no ASSETS binding", (t) => {
  setEnv(t, "VINEXT_PRERENDER", "1");
  assert.ok(createHybridCache() instanceof DefaultCdnCacheAdapter);
});

test("static lookup exceptions propagate", async (t) => {
  const { cache, assets, runtime } = setup(t);
  assets.mock.mockImplementation(async () => { throw new Error("offline"); });
  await assert.rejects(cache.get("page"), /offline/);
  assert.equal(runtime.mock.callCount(), 0);
});

test("use default browser policy and official static build identity", (t) => {
  const { cache } = setup(t);
  setEnv(t, "__VINEXT_RSC_BUILD_IDENTITY", "fixture");
  const input = { cacheControl: "public", browserCacheControl: "no-store" };
  assert.deepEqual(cache.buildResponseHeaders(input), { "Cache-Control": "no-store" });
  assert.deepEqual(cache.buildResponseIdentityHeaders(), { "X-Vinext-Build-Id": "fixture" });
});
