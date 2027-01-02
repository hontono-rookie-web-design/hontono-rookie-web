import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async redirects() {
    // 旧URL（?group=N）を /N のパス形式へ転送する
    return ["preliminaries", "finals", "special"].map((stage) => ({
      source: `/submissions/vote/${stage}`,
      has: [{ type: "query" as const, key: "group", value: "(?<group>\\d+)" }],
      destination: `/submissions/vote/${stage}/:group`,
      permanent: false,
    }));
  },
  async headers() {
    return [
      // 後勝ちのため、汎用ルールは先に、個別ルールは後に置く。
      // SSG で生成した HTML ページ: ブラウザには再検証させ、CDN ではキャッシュする
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      // フェーズ・締切・配信予定に関わるページは古い応答を再利用しない。
      // 静的ページの内容やグループ変更には再ビルド・再デプロイが必要。
      ...["/", "/submissions/:path*", "/derivative/Postingform", "/derivative/streams", "/nfrs"].map(
        (source) => ({ source, headers: [{ key: "Cache-Control", value: "no-store" }] }),
      ),
      // ビルド済み静的アセット（ハッシュ付き）: 長期キャッシュ
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // next/image の処理対象や手動配置した images ディレクトリ
      {
        source: "/_next/image/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // 静的画像ファイル拡張子マッチ（public 配下など）
      {
        source: "/:path*.(png|jpg|jpeg|gif|webp|avif|svg)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // API はキャッシュしない
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
