import type { VoteCount } from "@/lib/parseVoteCounts";

type VoteCountsLayout = "horizontal" | "vertical";

type Props = {
  voteCounts: VoteCount[];
  summary: string;
  layout?: VoteCountsLayout;
};

const CHUNK_SIZE = 10;

// Disc番号の範囲ごとにグループ化
function chunkByGroupRange(voteCounts: VoteCount[]) {
  const chunks = new Map<number, VoteCount[]>();

  for (const item of [...voteCounts].sort((a, b) => a.group - b.group)) {
    const key = Math.floor((item.group - 1) / CHUNK_SIZE);
    const chunk = chunks.get(key);

    if (chunk) {
      chunk.push(item);
    } else {
      chunks.set(key, [item]);
    }
  }

  return [...chunks.values()];
}

// 横向き表示
function HorizontalTable({ voteCounts }: { voteCounts: VoteCount[] }) {
  const chunks = chunkByGroupRange(voteCounts);

  return (
    <div className="space-y-3 p-3">
      {chunks.map((chunk) => (
        <div key={chunk[0].group} className="overflow-x-auto overscroll-x-contain">
          <table className="w-full table-auto border-collapse text-xs sm:text-sm">
            <tbody>
              <tr className="bg-base-300">
                <th
                  scope="row"
                  className="w-20 border border-base-100 px-2 py-2 text-left whitespace-nowrap"
                >
                  グループ No.
                </th>
                {chunk.map((item) => (
                  <th
                    key={item.group}
                    scope="col"
                    className="border border-base-100 px-2 py-2 text-center font-semibold"
                  >
                    {item.group}
                  </th>
                ))}
              </tr>
              <tr className="bg-base-200">
                <th scope="row" className="border border-base-100 px-2 py-2 text-left">
                  投票数
                </th>
                {chunk.map((item) => (
                  <td
                    key={item.group}
                    className="border border-base-100 px-2 py-2 text-center tabular-nums"
                  >
                    {item.count === null ? "—" : item.count.toLocaleString("ja-JP")}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

// 縦向き表示（次回以降のイベントでも利用可能）
function VerticalTable({ voteCounts }: { voteCounts: VoteCount[] }) {
  const chunks = chunkByGroupRange(voteCounts);

  return (
    <div className="flex flex-wrap items-start justify-center gap-2 p-2">
      {chunks.map((chunk) => (
        <table key={chunk[0].group} className="w-20 border-collapse text-xs md:w-24">
          <caption className="mb-1 text-center font-semibold">
            グループ {chunk[0].group}~{chunk[chunk.length - 1].group}
          </caption>
          <thead>
            <tr className="bg-base-300">
              <th className="border-r border-base-100 py-0.5 text-center font-medium">
                グループ No.
              </th>
              <th className="py-0.5 text-center font-medium">投票数</th>
            </tr>
          </thead>
          <tbody>
            {chunk.map((item) => (
              <tr key={item.group} className="border-b border-base-100 bg-base-200">
                <td className="border-r border-base-100 py-0.5 text-center tabular-nums">
                  {item.group}
                </td>
                <td className="py-0.5 text-center tabular-nums">
                  {item.count === null ? "—" : item.count.toLocaleString("ja-JP")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

export default function VoteCountsTable({ voteCounts, summary, layout = "horizontal" }: Props) {
  if (voteCounts.length === 0) return null;

  return (
    <div className="min-w-0 rounded-md border border-base-300 bg-base-100 text-base-content">
      <p className="px-3 py-2 text-sm font-semibold">{summary}</p>

      {layout === "horizontal" ? (
        <HorizontalTable voteCounts={voteCounts} />
      ) : (
        <VerticalTable voteCounts={voteCounts} />
      )}
    </div>
  );
}
