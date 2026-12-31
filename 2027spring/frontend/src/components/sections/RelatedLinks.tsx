import { CONFIG } from "@/config/config";
import { Link as LinkIcon } from "lucide-react";

export default function RelatedLinks() {
  const archiveLinks = [
    {
      title: "本当のルーキー祭り2026秋投稿者募集要項",
      desc: "2026秋の投稿者向け募集要項です。",
      url: "https://note.com/syn523/n/n15ed59e49077?sub_rt=share_pw",
    },
    {
      title: "本当のルーキー祭り2026秋TwiPla",
      desc: "2026秋の開催概要です。",
      url: "https://twipla.jp/events/731912",
    },
  ];

  const resourceLinks = [
    {
      title: "本当のルーキー祭り公式X",
      desc: "最新情報やQ&Aを発信しています。",
      url: "https://x.com/SynNightPsub?s=20",
    },
    {
      title: "本当のルーキー祭り公式Discord",
      desc: "質問や交流はこちらでどうぞ。",
      url: "https://discord.gg/XfM6KqZbPT",
    },
    {
      title: "認定活動者",
      desc: "認定活動者についての案内です。",
      url: "https://note.com/syn523/n/n9150f6246aef?sub_rt=share_pw",
    },
  ];

  return (
    <section id="links" className="w-full py-12 bg-base-200">
      <div className="max-w-4xl mx-auto px-6">
        <div className="flex items-center gap-3 mb-8">
          <LinkIcon className="text-primary w-8 h-8" />
          <h3 className="text-2xl md:text-3xl font-bold text-base-content">関連リンク</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-semibold text-base-content border-b border-base-300 pb-2">
              募集要項
            </h4>

            <p className="text-sm text-base-content/80">
              {CONFIG.event.name}の募集要項は準備中です。
            </p>
            <h5 className="text-sm font-bold">過去の資料（2026秋）</h5>
            {archiveLinks.map((link, idx) => (
              <a
                key={idx}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 bg-base-100 rounded-xl shadow-sm border border-base-300 hover:border-primary/50 hover:shadow-md transition-all"
              >
                <div className="font-bold text-secondary text-sm mb-1">{link.title}</div>

                <div className="text-xs text-base-content/70">{link.desc}</div>
              </a>
            ))}
          </div>

          <div className="space-y-4">
            <h4 className="font-semibold text-base-content border-b border-base-300 pb-2">
              参加者向けリソース
            </h4>

            {resourceLinks.map((link, idx) => (
              <a
                key={idx}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-4 bg-base-100 rounded-xl shadow-sm border border-base-300 hover:border-secondary/50 hover:shadow-md transition-all"
              >
                <div className="font-bold text-secondary text-sm mb-1">{link.title}</div>

                <div className="text-xs text-base-content/70">{link.desc}</div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
