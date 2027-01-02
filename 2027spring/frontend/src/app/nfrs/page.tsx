import { CONFIG } from "@/config/config";
import TBA from "@/components/TBA";

// 運営が提出先を確認してから設定する。
const FORM_URL: string | null = null;

export default function Page() {
  if (!FORM_URL) {
    return <TBA title={`${CONFIG.event.name} ボカナイト音源 提出フォーム`} />;
  }

  return (
    <div className="p-4 sm:p-6 flex flex-col items-center">
      {/* ヘッダー */}

      <div className="text-center mb-8 w-full max-w-[760px]">
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">ボカナイト音源 提出フォーム</h1>

        <p className="text-xs sm:text-sm text-base-content/80 mt-2">
          SOUND UP STATION -NFRS- | ネットラジオ
        </p>
        <p>　こちらのラジオで放送していただくための楽曲・コメント提出フォームはこちらです。</p>
        {/* 区切り線 */}

        <div className="mt-4 border-b border-base-300 w-full" />
      </div>
      {/* 説明 */}

      <div className="w-full max-w-[760px] mb-8 text-sm text-base-content leading-relaxed">
        <p className="mt-2">
          ラジオでの紹介を希望する場合は、このページ下部のフォーム、または
          <a
            href={FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-secondary underline mx-1"
          >
            こちらのフォーム
          </a>
          から作品情報をご提出ください。
        </p>
      </div>
      {/* フォーム */}

      <div className="w-full max-w-[760px]">
        <iframe
          title="ボカナイト音源 提出フォーム"
          src={`${FORM_URL}?embedded=true`}
          className="w-full h-[900px] border rounded-lg"
        />
      </div>
    </div>
  );
}
