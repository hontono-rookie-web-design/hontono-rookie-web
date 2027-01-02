import { CARD_TEMPLATE } from "@/config/participationCard";
import Link from "next/link";
import Image from "next/image";

export default function ParticipationCardEntry() {
  return (
    <section className="w-full px-4 py-12">
      <div className="mx-auto max-w-4xl rounded-xl bg-base-100 p-4 sm:p-8 text-center text-base-content shadow-md">
        <h2 className="mb-4 text-2xl font-bold">参加表明カードメーカー</h2>

        <p className="mb-6 text-base-content/70">
          名前やプロフィール画像などを入力して、 参加表明カードを作成できます。
          {CARD_TEMPLATE.notice}
        </p>

        <div className="flex flex-col items-center justify-center gap-8 md:flex-row md:gap-12">
          <Image
            src={CARD_TEMPLATE.src}
            alt="参加表明カードのサンプル"
            width={CARD_TEMPLATE.width}
            height={CARD_TEMPLATE.height}
            className="h-auto w-32 shrink-0 rounded-lg border border-base-300 shadow-sm sm:w-40"
          />

          <Link
            href="/participation-card"
            className="inline-block rounded-xl bg-gradient-to-r from-cta-start via-cta-middle to-cta-end px-7 py-3.5 font-bold text-cta-content shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cta-middle"
          >
            参加表明カードを作成する
          </Link>
        </div>
      </div>
    </section>
  );
}
