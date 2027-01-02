import { canPublishCounts, countSheets } from "@/config/voteCounts";
import type { VoteStage } from "@/components/vote/voteConfig";
import { parsePositiveInteger } from "./parsePositiveInteger";
import { parseVoteCounts, type VoteCountsSheet } from "./parseVoteCounts";
import { CONFIG } from "@/config/config";
import { unstable_rethrow } from "next/navigation";

type SheetRow = Record<string, unknown>;

const SHEET_INDEX = 1;

function asString(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function isExcluded(value: unknown): boolean {
  return value === true || asString(value).toUpperCase() === "TRUE";
}

function isDeleted(value: unknown): boolean {
  return value === true || asString(value).toUpperCase() === "TRUE";
}

async function fetchSheetRows(
  spreadsheetId: string,
  label: string,
  sheet: string | number = SHEET_INDEX,
): Promise<SheetRow[]> {
  if (!spreadsheetId || /^<.*>$/.test(spreadsheetId)) {
    throw new Error(`${label}: spreadsheet ID is not configured`);
  }

  try {
    // sheet はタブ番号（1始まり）またはタブ名
    const url = `https://opensheet.elk.sh/${spreadsheetId}/${encodeURIComponent(String(sheet))}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${label}: request failed with status ${response.status}`);
    }

    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(
      (row): row is SheetRow => typeof row === "object" && row !== null && !Array.isArray(row),
    )) {
      throw new Error(`${label}: unexpected sheet response`);
    }
    return data;
  } catch (error) {
    unstable_rethrow(error);
    throw error;
  }
}

export type DerivativeSheetItem = {
  creator: string;
  service: string;
  workUrl: string;
  title: string;
  imageUrl: string;
  originalUrl: string;
  publishedAt: string;
};

export async function fetchDerivativeSheet(category: string): Promise<DerivativeSheetItem[]> {
  const data = await fetchSheetRows(CONFIG.derivativesheets.spreadsheetId, "fetchDerivativeSheet");

  return data
    .filter((row) => row.check === 1 || row.check === "1")
    .filter((row) => asString(row.category) === category)
    .filter((row) => !isDeleted(row.deleted))
    .map((row) => ({
      creator: asString(row.creator_name),
      service: asString(row.posted_service),
      workUrl: asString(row.derivative_url),
      title: asString(row.derivative_title),
      imageUrl: asString(row.derivative_img_url),
      originalUrl: asString(row.original_id),
      publishedAt: asString(row.stream_at),
    }));
}

export type NoteSheetItem = {
  title: string;
  author: string;
  publishedAt: string;
  noteUrl: string;
  userUrl: string;
  eyecatchUrl: string;
  userProfileImageUrl: string;
};

export async function fetchNoteSheet(): Promise<NoteSheetItem[]> {
  const data = await fetchSheetRows(CONFIG.notesheets.spreadsheetId, "fetchNoteSheet");

  return data
    .filter((row) => !isDeleted(row.deleted))
    .map((row) => ({
      title: asString(row.article_title),
      author: asString(row.article_author),
      publishedAt: asString(row.posted_at),
      noteUrl: asString(row.article_url),
      userUrl: asString(row.author_url),
      eyecatchUrl: asString(row.eyecatch_url),
      userProfileImageUrl: asString(row.user_profile_img_url),
    }));
}

export type VideoStage = {
  group_id: string;
  rank: string;
};

export type VideoSheetItem = {
  videoId: string;
  title: string;
  creatorId: string;
  creator: string;
  publishedAt: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  group?: number;
  rank?: number;
};

export async function fetchVideosSheet(
  status: string,
  stage?: VideoStage,
): Promise<VideoSheetItem[]> {
  const data = await fetchSheetRows(CONFIG.videosheets.spreadsheetId, "fetchVideosSheet");

  return data
    .filter((row) => asString(row.status) === status)
    .filter((row) => !isExcluded(row.excluded))
    .filter((row) => !isDeleted(row.deleted))
    .map((row) => ({
      videoId: asString(row.video_id),
      title: asString(row.title),
      creatorId: asString(row.user_id),
      creator: asString(row.user_name),
      publishedAt: asString(row.posted_at).replace(/^'/, ""),
      description: asString(row.description),
      videoUrl: asString(row.video_url),
      thumbnailUrl: asString(row.thumbnail_url),
      group: stage ? parsePositiveInteger(row[stage.group_id]) : undefined,
      rank: stage ? parsePositiveInteger(row[stage.rank]) : undefined,
    }));
}

export type VoteSheetItem = {
  group: number;
  formUrl: string;
  mylistUrl: string;
  voteStartsAt?: string;
  voteEndsAt?: string;
};

// 集計側で公開 ID を照合できる Google フォームの回答用 URL だけを掲載する。
function publicFormUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const text = value.trim();
  const responder = /^https:\/\/docs\.google\.com\/forms\/(?:u\/\d+\/)?d\/e\/[\w-]+\/viewform\/?(?:[?#][^\s\\]*)?$/;
  return responder.test(text) && URL.canParse(text) ? text : "";
}

export async function fetchVotesSheet(stage: string): Promise<VoteSheetItem[]> {
  const data = await fetchSheetRows(CONFIG.voteformssheets.spreadsheetId, "fetchVotesSheet");
  const forms = data
    .filter((row) => asString(row.stage) === stage)
    .filter((row) => !isDeleted(row.deleted))
    .map((row) => ({
      group: parsePositiveInteger(row.group_id) ?? 0,
      formUrl: publicFormUrl(row.form_url),
      mylistUrl: asString(row.mylist_url),
      voteStartsAt: asString(row.vote_starts_at).replace(/^'/, "") || undefined,
      voteEndsAt: asString(row.vote_ends_at).replace(/^'/, "") || undefined,
    }))
    .filter((item) => item.group > 0);

  // 同じ部門・組に複数の行がある場合、シートの行順で投票先を決めない。
  if (new Set(forms.map((item) => item.group)).size !== forms.length) {
    throw new Error("Duplicate voting form group");
  }
  return forms;
}

/**
 * 人気投票のグループ別投票数を取得する。
 * OpenSheetから指定されたタブを取得し、最新の集計結果を返す。
 */
export async function fetchVoteCountsSheet(
  stage: VoteStage,
): Promise<VoteCountsSheet> {
  if (!canPublishCounts(stage)) throw new Error("Vote counts are not public");
  const sheet = countSheets[stage];
  const data = await fetchSheetRows(
    CONFIG.votecountssheets.spreadsheetId,
    "fetchVoteCountsSheet",
    sheet,
  );

  const result = parseVoteCounts(data);

  if (data.length && !result.voteCounts.length) {
    throw new Error(
      `fetchVoteCountsSheet: no vote counts found for ${sheet}`,
    );
  }

  return result;
}
