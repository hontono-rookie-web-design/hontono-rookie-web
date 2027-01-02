import createStaticAssetsCacheAdapter from "@vinext/cloudflare/cache/static-assets-adapter.runtime";
import { DefaultCdnCacheAdapter, type CdnCacheAdapter } from "vinext/shims/cdn-cache";

export default function createHybridCache(
  args: Parameters<typeof createStaticAssetsCacheAdapter>[0],
): CdnCacheAdapter {
  const assets = createStaticAssetsCacheAdapter(args);
  // During prerendering the official factory already returns the default adapter.
  // 事前生成中は公式ファクトリーが返す標準アダプターをそのまま使う。
  if (!assets.hasPrerenderedPages) return assets;

  const runtime = new DefaultCdnCacheAdapter();
  return {
    hasPrerenderedPages: true,
    ownsBackgroundRevalidation: runtime.ownsBackgroundRevalidation,
    // Packaged responses take precedence and require a rebuild to change.
    // 同梱した応答を優先するため、内容の変更には再ビルドが必要。
    async get(key, ctx) {
      return (await assets.get(key, ctx)) ?? runtime.get(key, ctx);
    },
    set: (key, value, ctx) => runtime.set(key, value, ctx),
    revalidateTag: (tags, durations) => runtime.revalidateTag(tags, durations),
    buildResponseHeaders: (input) => runtime.buildResponseHeaders(input),
    buildResponseIdentityHeaders: () => assets.buildResponseIdentityHeaders?.() ?? {},
  };
}
