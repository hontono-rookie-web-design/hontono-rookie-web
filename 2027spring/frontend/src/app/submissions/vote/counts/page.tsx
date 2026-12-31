import { CONFIG } from "@/config/config";
import VoteCountsTable from "@/components/vote/VoteCountsTable";
import { fetchVoteCountsSheet } from "@/lib/fetchSheet";
import { formatDate } from "@/lib/formatDate";

import { publishedCountStages } from "@/config/voteCounts";
import { VOTE_CONFIG } from "@/components/vote/voteConfig";

export const metadata = { title: "人気投票 投票数 | " + CONFIG.event.name };

// 公開フェーズ・集計の更新時には再ビルドする。
export const dynamic = "force-static";

export default async function VoteCountsPage() {
  const stages = publishedCountStages();
  const results = await Promise.all(stages.map(fetchVoteCountsSheet));

  return (
    <div className="mx-auto w-full max-w-[1000px] p-4 sm:p-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">人気投票 投票数</h1>

        <p className="mt-3 text-sm text-base-content/70">
          {stages.length
            ? "投票期間中のグループ別の合計票数です。個別の楽曲の得点や順位ではありません。"
            : "現在、公開中の投票数はありません。"}
        </p>
      </div>

      <div className="space-y-8">
        {stages.map((stage, index) => {
          const data = results[index];
          const { phaseLabel, discLabel } = VOTE_CONFIG[stage];

          const summary = data.updatedAt
            ? `投票数 途中経過（${formatDate(data.updatedAt)}時点）`
            : "投票数 途中経過";

          return (
            <section key={stage} aria-label={`${phaseLabel}の投票数`}>
              <h2 className="mb-3 text-xl font-bold">
                {phaseLabel}（{discLabel}）
              </h2>

              {!data.voteCounts.length && <p>集計データはまだありません。</p>}
              <VoteCountsTable voteCounts={data.voteCounts} summary={summary} layout="horizontal" />
            </section>
          );
        })}
      </div>
    </div>
  );
}
