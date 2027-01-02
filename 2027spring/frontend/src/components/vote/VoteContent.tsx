import Counting from "@/components/Counting";
import RandomGroupButton from "@/components/RandomGroupButton";
import TBA from "@/components/TBA";
import { CONFIG } from "@/config/config";
import { notFound } from "next/navigation";
import { fetchVideosSheet, fetchVotesSheet, type VideoSheetItem } from "@/lib/fetchSheet";
import { formatDate } from "@/lib/formatDate";
import Image from "next/image";
import Link from "next/link";
import { VIEW_PHASE, VOTE_CONFIG, type VoteStage } from "./voteConfig";

/* =========================
   型
========================= */
type Video = VideoSheetItem & { group: number };

/* =========================
   データ取得（サーバー側のみ）
========================= */
async function fetchVoteData(stage: VoteStage) {
  const config = VOTE_CONFIG[stage];

  const [songs, forms] = await Promise.all([
    fetchVideosSheet(config.videoStatus, config.videoStage),
    fetchVotesSheet(config.voteSheet),
  ]);

  const videos = songs.filter(
    (video): video is Video =>
      video.group !== undefined && Number.isSafeInteger(video.group) && video.group > 0,
  );
  const groups = [...new Set(videos.map((v) => v.group))].sort((a, b) => a - b);

  return { videos, forms, groups };
}

export async function getGroups(stage: VoteStage) {
  // 投票開始前はグループを公開しない。集計中は既存のグループURLを維持する。
  if (VOTE_CONFIG[stage].getViewPhase() === VIEW_PHASE.BEFORE) return [];
  const { groups } = await fetchVoteData(stage);
  return groups;
}

/* =========================
   util
========================= */
function cleanDescription(text?: string) {
  if (!text) return "";
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\n/g, " ")
    .trim();
}

function medalClass(rank: number) {
  if (rank === 1) return "bg-rank-gold text-rank-content";
  if (rank === 2) return "bg-rank-silver text-rank-content";
  if (rank === 3) return "bg-rank-bronze text-rank-content";
  return "bg-base-200 text-base-content";
}

/* =========================
   Page
========================= */
export default async function VoteContent({ stage, group }: { stage: VoteStage; group?: number }) {
  const config = VOTE_CONFIG[stage];
  const DISC_LABEL = config.discLabel;
  const PHASE_LABEL = config.phaseLabel;
  const BASE_PATH = config.basePath;
  const viewPhase = config.getViewPhase();

  /* =========================
     Counting
  ========================= */
  if (viewPhase === VIEW_PHASE.COUNTING) {
    return <Counting title={`人気投票 ${PHASE_LABEL}`} />;
  }

  /* =========================
     BEFORE
  ========================= */
  if (viewPhase === VIEW_PHASE.BEFORE) {
    return <TBA title={`人気投票 ${PHASE_LABEL}`} />;
  }

  const { videos, forms, groups } = await fetchVoteData(stage);

  /* =========================
     group
  ========================= */
  if (group !== undefined && !groups.includes(group)) notFound();
  const activeGroup = group ?? groups[0] ?? null;

  const displayVideos = activeGroup === null ? [] : videos.filter((v) => v.group === activeGroup);

  const voteInfo = forms.find((v) => v.group === activeGroup);

  // 結果発表後のみ、cutoff 以内の順位だけを扱う
  const rankedVideos =
    viewPhase === VIEW_PHASE.AFTER
      ? displayVideos
          .filter(
            (v): v is Video & { rank: number } =>
              v.rank !== undefined && (config.cutoff === null || v.rank <= config.cutoff),
          )
          .sort((a, b) => a.rank - b.rank)
      : [];

  return (
    <div className="p-4 sm:p-6 flex flex-col items-center">
      {/* TITLE */}

      <div className="text-center mb-6 w-full max-w-[900px]">
        <h1 className="text-3xl md:text-4xl font-bold">人気投票 {PHASE_LABEL}</h1>

        <p className="text-sm text-base-content/80 mt-2">
          「{CONFIG.event.name}」
          {stage === "preliminaries" ? "参加楽曲を" : `${PHASE_LABEL}の楽曲を`}
          {DISC_LABEL}
          {stage === "special" ? "グループ" : ""}ごとに掲載しています。
        </p>

        {viewPhase === VIEW_PHASE.DURING && voteInfo?.voteEndsAt && (
          <p className="mt-2 text-sm font-semibold text-error">
            投票締切：
            {formatDate(voteInfo.voteEndsAt)}
          </p>
        )}

        {viewPhase === VIEW_PHASE.AFTER && (
          <p className="mt-2 text-sm font-semibold text-base-content/90">人気投票は終了しました</p>
        )}

        <div className="mt-4 border-b border-base-300 w-full" />
      </div>
      {/* DISC SELECT */}

      <div className="w-full max-w-[900px]">
        {/* Discボタン群 */}

        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 mb-2">
          {groups.map((g) => (
            <Link
              key={g}
              href={`${BASE_PATH}/${g}`}
              prefetch={false}
              scroll={false}
              className={`text-xs py-1 rounded-md border border-base-content/30 text-center
                ${activeGroup === g ? "bg-neutral text-neutral-content" : "bg-base-100 text-base-content/90"}
              `}
            >
              <span className="font-medium">{DISC_LABEL} </span>

              <span className="font-extrabold text-sm">{g}</span>
            </Link>
          ))}
        </div>
        {/* ランダムボタン（下中央） */}

        <div className="flex justify-center mb-4">
          <RandomGroupButton basePath={BASE_PATH} groups={groups} label={DISC_LABEL} />
        </div>
      </div>
      <div className="w-full max-w-[900px] border-b border-base-300 mb-6" />
      {/* RANK */}

      {rankedVideos.length > 0 && (
        <div className="w-full max-w-[900px] mb-6">
          <h2 className="font-bold mb-2">
            {DISC_LABEL}
            {activeGroup}
            人気投票結果
          </h2>
          {/* ヘッダー */}

          <div
            className="
              grid
              grid-cols-[40px_56px_1fr_90px]
              sm:grid-cols-[60px_60px_1fr_160px]
              gap-2
              text-sm mb-1 font-semibold text-base-content/80
            "
          >
            <div>順位</div>
            <div></div>
            <div>タイトル</div>
            <div>投稿者</div>
          </div>

          <div className="flex flex-col gap-1">
            {rankedVideos.map((video) => (
              <a
                key={video.videoId}
                href={video.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`
                  group grid
                  grid-cols-[40px_56px_1fr_90px]
                  sm:grid-cols-[60px_60px_1fr_160px]
                  items-center gap-2 px-2 py-1 rounded
                  transition-all duration-200
                  hover:shadow-md hover:-translate-y-[1px]
                  ${medalClass(video.rank)}
                `}
              >
                {/* 順位 */}

                <div
                  className={`
                    text-center font-bold
                    text-base sm:text-lg
                    ${video.rank <= 3 ? "text-lg sm:text-xl" : ""}
                  `}
                >
                  {video.rank}
                </div>
                {/* サムネ */}

                <div className="overflow-hidden rounded relative w-14 h-10 sm:w-12 sm:h-8">
                  {video.thumbnailUrl && (
                    <Image
                      src={video.thumbnailUrl}
                      alt={video.title}
                      fill
                      sizes="56px"
                      className="object-cover transition-transform duration-200 group-hover:scale-105"
                      unoptimized
                    />
                  )}
                </div>
                {/* タイトル */}

                <div
                  className="
                    text-sm sm:text-base
                    leading-tight
                    line-clamp-2 sm:line-clamp-1
                    break-words
                    group-hover:underline
                  "
                >
                  {video.title}
                </div>
                {/* 投稿者 */}
                <div className="truncate text-xs sm:text-base">{video.creator}</div>
              </a>
            ))}
          </div>
        </div>
      )}
      {/* BUTTONS */}

      <div className="flex flex-wrap gap-3 mb-6 justify-center">
        {viewPhase === VIEW_PHASE.DURING && voteInfo?.formUrl && voteInfo.formUrl !== "NaN" && (
          <a
            href={voteInfo.formUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="
              px-6 py-2 rounded
              bg-primary text-primary-content text-sm
              min-w-[260px]
              text-center
            "
          >
            {DISC_LABEL}
            {activeGroup}
            の人気投票はこちら
          </a>
        )}

        {voteInfo?.mylistUrl && voteInfo.mylistUrl !== "NaN" && (
          <a
            href={voteInfo.mylistUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="
              px-6 py-2 rounded
              bg-secondary text-secondary-content text-sm
              min-w-[260px]
              text-center
            "
          >
            {DISC_LABEL}
            {activeGroup}
            楽曲マイリストはこちら
          </a>
        )}
      </div>
      {/* LIST */}

      <div className="flex flex-col gap-6 items-center w-full">
        {displayVideos.map((item) => (
          <a
            key={item.videoId}
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="
              group w-full max-w-[900px]
              rounded-xl bg-base-100 p-4 shadow-sm
              transition-all duration-200
              hover:shadow-md hover:-translate-y-[1px]
              block
            "
          >
            <div className="flex gap-4">
              <div className="overflow-hidden rounded relative w-40 h-24">
                {item.thumbnailUrl && (
                  <Image
                    src={item.thumbnailUrl}
                    alt={item.title}
                    fill
                    sizes="160px"
                    className="object-cover group-hover:scale-105"
                    unoptimized
                  />
                )}
              </div>

              <div className="flex flex-col flex-1 min-w-0">
                <h2 className="font-bold line-clamp-2 group-hover:underline">{item.title}</h2>
                <p className="text-sm text-base-content/90 truncate">{item.creator}</p>

                <p className="text-xs text-base-content/70">{formatDate(item.publishedAt)}</p>

                <p className="text-sm text-base-content/80 mt-2 line-clamp-2 break-words">
                  {cleanDescription(item.description)}
                </p>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
