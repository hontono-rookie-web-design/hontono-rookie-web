import { CONFIG } from "@/config/config";
import { HeartHandshake } from "lucide-react";

export default function Sponsors() {
  return (
    <section className="w-full py-12 bg-base-200">
      <div className="max-w-4xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-8">
          <HeartHandshake className="text-base-content/70 w-8 h-8" />
          <h3 className="text-2xl md:text-3xl font-bold text-base-content">後援</h3>
        </div>

        <p className="mb-4">{CONFIG.event.name}の後援については未定です。</p>
        <details>
          <summary className="mb-4 cursor-pointer font-semibold text-secondary">
            2026秋の後援団体を見る
          </summary>
          <div className="p-5 sm:p-8 bg-gradient-to-br from-base-100 to-base-200 rounded-3xl shadow-sm border border-base-300 mb-6">
            <h4 className="text-xl font-bold text-base-content mb-2">NFRSラジオ</h4>

            <p className="text-base-content/80 text-sm mb-6">
              2026秋は「NFRSラジオ」に後援いただきました。
            </p>

            <a
              href="https://x.com/nfrs_radio"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-secondary hover:underline"
            >
              公式X
            </a>
          </div>

          <div className="p-5 sm:p-8 bg-gradient-to-br from-base-100 to-base-200 rounded-3xl shadow-sm border border-base-300 mb-6">
            <h4 className="text-xl font-bold text-base-content mb-2">
              山梨大学DTM(作曲)サークルWineRed
            </h4>

            <p className="text-base-content/80 text-sm mb-6">
              2026秋は「山梨大学DTM(作曲)サークルWineRed」に後援いただきました。
            </p>

            <a
              href="https://x.com/YU_WineRed"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-secondary hover:underline"
            >
              公式X
            </a>
          </div>

          <div className="p-5 sm:p-8 bg-gradient-to-br from-base-100 to-base-200 rounded-3xl shadow-sm border border-base-300 mb-6">
            <h4 className="text-xl font-bold text-base-content mb-2">楽曲収益化サービス</h4>

            <p className="text-base-content/80 text-sm mb-6">
              2026秋は「楽曲収益化サービス」に後援いただきました。
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <a
                href="https://site.nrc-form.jp/?transit_from=userfes"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-secondary hover:underline"
              >
                公式サイト
              </a>

              <a
                href="https://x.com/dwango_nrc"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-secondary hover:underline"
              >
                公式X
              </a>

              <a
                href="https://discord.gg/WtWVvVzwpj"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-secondary hover:underline"
              >
                公式Discord
              </a>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
