import { bindings, defineConfig, defineWorker } from "cf/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Workerで使用する環境変数のみを読み込む。
  const env = loadEnv(mode ?? "production", process.cwd(), [
    "EVENT_PHASE",
    "EVENT_PHASE_SP",
    "SPREADSHEET_ID_VIDEOS",
    "SPREADSHEET_ID_VOTEFORM",
    "SPREADSHEET_ID_VOTECOUNTS",
    "SPREADSHEET_ID_DERIVATIVE",
    "SPREADSHEET_ID_NOTES",
  ]);

  return {
    worker: defineWorker({
      name: "2027spring",

      entrypoint: "vinext/server/fetch-handler",

      compatibilityDate: "2026-12-02",
      compatibilityFlags: ["global_fetch_strictly_public"],

      // プレビューURLを有効化
      previewUrls: true,

      // 静的アセットの配信設定
      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
      },

      // サーバー側で使用する環境変数をWorkerに渡す。
      env: {
        ASSETS: bindings.assets(),
        EVENT_PHASE: bindings.text(env.EVENT_PHASE || "before"),
        EVENT_PHASE_SP: bindings.text(env.EVENT_PHASE_SP || "before"),
        SPREADSHEET_ID_VIDEOS: bindings.text(env.SPREADSHEET_ID_VIDEOS || ""),
        SPREADSHEET_ID_VOTEFORM: bindings.text(env.SPREADSHEET_ID_VOTEFORM || ""),
        SPREADSHEET_ID_VOTECOUNTS: bindings.text(env.SPREADSHEET_ID_VOTECOUNTS || ""),
        SPREADSHEET_ID_DERIVATIVE: bindings.text(env.SPREADSHEET_ID_DERIVATIVE || ""),
        SPREADSHEET_ID_NOTES: bindings.text(env.SPREADSHEET_ID_NOTES || ""),
      },

      // Workerのログおよびトレースを有効化
      observability: {
        logs: {
          enabled: true,
          headSamplingRate: 1,
          invocationLogs: true,
          persist: true,
        },
        traces: {
          enabled: true,
          headSamplingRate: 1,
          persist: true,
        },
      },
    }),
  };
});
