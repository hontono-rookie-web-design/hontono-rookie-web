import { defineConfig } from "vite";
import vinext from "vinext";
import { staticAssetsAdapter } from "@vinext/cloudflare/cache/static-assets-adapter";
import { cloudflare } from "@cloudflare/vite-plugin";
import { createHash } from "node:crypto";
import { patchCssModules } from "vite-css-modules";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    patchCssModules({ exportMode: "default" }),
    // Discover all routes and prerender eligible ones at build time.
    // 全ルートを探索し、静的生成できるものをビルド時に生成する。
    vinext({
      prerender: {
        routes: "*",
        concurrency: 1,
      },
      // Serve pregenerated responses from Static Assets with the default page cache as fallback.
      // 事前生成した応答は Static Assets から配信し、それ以外は標準ページキャッシュを使う。
      cache: {
        // Reuse the official output finalizer and replace only the runtime adapter.
        // 公式の出力処理を再利用し、実行時のアダプターだけを差し替える。
        cdn: {
          ...staticAssetsAdapter(),
          adapter: path.resolve(__dirname, "src/cache/hybrid.ts").replaceAll("\\", "/"),
        },
      },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  css: {
    modules: {
      generateScopedName(name: string, filename: string) {
        const relativePath = path
          .relative(__dirname, filename.replace(/\?.*$/, ""))
          .replaceAll("\\", "/");

        return `_${name}_${createHash("sha256").update(relativePath).digest("hex").slice(0, 7)}`;
      },
    },
  },
});
